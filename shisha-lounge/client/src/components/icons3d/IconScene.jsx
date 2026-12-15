import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import StudioReflections from '../three/StudioReflections.jsx';
import { MODELS } from './models.jsx';

const { damp } = THREE.MathUtils;

// Layout position inside the container, ignoring CSS transforms on the cards.
function centerOf(el, container) {
  let x = el.offsetWidth / 2;
  let y = el.offsetHeight / 2;
  for (let node = el; node && node !== container; node = node.offsetParent) {
    x += node.offsetLeft;
    y += node.offsetTop;
  }
  return { x, y };
}

function Icon({ slot, index, position }) {
  const group = useRef();
  const Model = MODELS[slot.name];

  useFrame(({ clock }, delta) => {
    const { rotation, position: offset, scale } = group.current;
    const t = clock.elapsedTime + index * 1.3;
    const turn = Math.sin(t * 0.8) * 0.45 + slot.x * 0.7 + slot.spins * Math.PI * 2;
    rotation.y = damp(rotation.y, turn, 4, delta);
    rotation.x = damp(rotation.x, 0.18 + slot.y * 0.35, 4, delta);
    offset.y = position[1] + Math.sin(t * 1.4) * slot.size * 0.035;
    scale.setScalar(damp(scale.x, slot.size * (slot.hover ? 0.52 : 0.42), 7, delta));
  });

  return (
    <group ref={group} position={position} scale={slot.size * 0.42}>
      <Model slot={slot} />
    </group>
  );
}

export default function IconScene({ container, slots, active, onReady }) {
  const [layout, setLayout] = useState(null);

  useEffect(() => {
    const measure = () => {
      const box = container.current;
      if (!box) return;
      setLayout(slots.map((slot) => {
        const { x, y } = centerOf(slot.el, box);
        return [x - box.offsetWidth / 2, box.offsetHeight / 2 - y, 0];
      }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container.current);
    return () => observer.disconnect();
  }, [container, slots]);

  return (
    <Canvas
      orthographic
      camera={{ position: [0, 0, 500], zoom: 1, near: 1, far: 1000 }}
      dpr={[1, 1.75]}
      frameloop={active ? 'always' : 'never'}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
      style={{ pointerEvents: 'none' }}
      onCreated={onReady}
    >
      <StudioReflections intensity={0.55} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[200, 300, 400]} intensity={2} color="#ffe9c4" />
      <directionalLight position={[-300, 80, -100]} intensity={1.6} color="#5fb8b2" />
      {layout && layout.length === slots.length && slots.map((slot, i) => (
        <Icon key={`${slot.name}-${i}`} slot={slot} index={i} position={layout[i]} />
      ))}
    </Canvas>
  );
}
