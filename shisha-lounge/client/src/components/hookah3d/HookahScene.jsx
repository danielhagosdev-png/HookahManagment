import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import StudioReflections from '../three/StudioReflections.jsx';
import HookahModel from './HookahModel.jsx';
import CoalSmoke from './CoalSmoke.jsx';

const CENTER_Y = 2.6;

function Turntable({ puff, children }) {
  const group = useRef();
  const pointer = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (event) => {
      pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (event.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  useFrame(({ clock }, delta) => {
    puff.current = THREE.MathUtils.damp(puff.current, 0, 1.1, delta);
    if (!group.current) return;
    const { rotation } = group.current;
    const scroll = (window.scrollY / window.innerHeight) * 1.6;
    const turn = Math.sin(clock.elapsedTime * 0.22) * 0.6 + scroll;
    rotation.y = THREE.MathUtils.damp(rotation.y, turn + pointer.current.x * 0.5, 2.5, delta);
    rotation.x = THREE.MathUtils.damp(rotation.x, pointer.current.y * 0.09, 2.5, delta);
  });

  return (
    <group ref={group}>
      <group position={[0, -CENTER_Y, 0]}>{children}</group>
    </group>
  );
}

export default function HookahScene() {
  const wrapper = useRef(null);
  const puff = useRef(0);
  const [visible, setVisible] = useState(true);

  // Stop rendering while the hero is scrolled out of view.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(wrapper.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={wrapper} className="w-full h-full animate-fade-in" onPointerDown={() => { puff.current = 1; }}>
      <Canvas
        camera={{ position: [0, 0.55, 11.6], fov: 28 }}
        dpr={[1, 1.75]}
        frameloop={visible ? 'always' : 'never'}
        gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
        style={{ touchAction: 'pan-y' }}
        onCreated={({ camera }) => camera.lookAt(0, 0, 0)}
      >
        <StudioReflections />
        <ambientLight intensity={0.25} />
        <directionalLight position={[4, 6, 5]} intensity={1.7} color="#ffe2b0" />
        <directionalLight position={[-5, 3, -4]} intensity={2.2} color="#5fb8b2" />
        <Turntable puff={puff}>
          <HookahModel puff={puff} />
          <CoalSmoke puff={puff} />
        </Turntable>
      </Canvas>
    </div>
  );
}
