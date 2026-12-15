import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Every model fits roughly in a -1..1 box. `slot.hover` is true while its card is hovered.

const Gold = (props) => <meshStandardMaterial color="#d4aa35" metalness={1} roughness={0.26} {...props} />;
const Teal = (props) => <meshStandardMaterial color="#2a7a77" metalness={0.15} roughness={0.35} {...props} />;
const Clay = (props) => <meshStandardMaterial color="#9c3d26" roughness={0.45} {...props} />;
const Ivory = (props) => <meshStandardMaterial color="#f3ead7" roughness={0.35} {...props} />;
const Ink = (props) => <meshStandardMaterial color="#1b1715" roughness={0.4} {...props} />;

const lathe = (points) => points.map(([x, y]) => new THREE.Vector2(x, y));
const boost = (slot) => (slot.hover ? 2.2 : 1);

/* ── Amenities ─────────────────────────────────────────────────────────── */

function Parking() {
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.92, 0.92, 0.2, 48]} /><Teal /></mesh>
      <mesh><torusGeometry args={[0.92, 0.08, 14, 56]} /><Gold /></mesh>
      {[1, -1].map((side) => (
        <group key={side} position={[0, 0, side * 0.14]} rotation={[0, side < 0 ? Math.PI : 0, 0]}>
          <mesh position={[-0.22, 0, 0]}><boxGeometry args={[0.18, 1.06, 0.14]} /><Gold /></mesh>
          <mesh position={[0.02, 0.26, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <torusGeometry args={[0.2, 0.085, 12, 28, Math.PI]} /><Gold />
          </mesh>
          {[0.46, 0.06].map((y) => (
            <mesh key={y} position={[-0.08, y, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.085, 0.085, 0.22, 14]} /><Gold />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function Wifi({ slot }) {
  const waves = useRef([]);
  useFrame(({ clock }) => {
    waves.current.forEach((material, i) => {
      const pulse = Math.max(0, Math.sin(clock.elapsedTime * 2.4 * boost(slot) - i * 0.9));
      material.emissiveIntensity = 0.12 + pulse * 1.5;
    });
  });
  return (
    <group position={[0, -0.62, 0]}>
      <mesh><sphereGeometry args={[0.19, 24, 24]} /><Gold emissive="#d99a1a" emissiveIntensity={0.4} /></mesh>
      {[0.56, 0.94, 1.32].map((radius, i) => (
        <mesh key={radius} rotation={[0, 0, Math.PI / 4]}>
          <torusGeometry args={[radius, 0.1, 16, 40, Math.PI / 2]} />
          <meshStandardMaterial
            ref={(material) => { if (material) waves.current[i] = material; }}
            color="#3a9c97" emissive="#35c9bf" roughness={0.3}
          />
        </mesh>
      ))}
    </group>
  );
}

const GLASS = lathe([[0.001, -0.62], [0.32, -0.62], [0.32, -0.57], [0.05, -0.52], [0.045, -0.08], [0.2, 0.04], [0.36, 0.28], [0.34, 0.62]]);

function AlcoholFree() {
  return (
    <group>
      <mesh>
        <latheGeometry args={[GLASS, 40]} />
        <meshStandardMaterial color="#d7ece8" transparent opacity={0.6} roughness={0.08} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.31, 0.16, 0.24, 32]} /><Gold metalness={0.2} /></mesh>
      <mesh><torusGeometry args={[0.88, 0.1, 16, 56]} /><Clay color="#c8402a" /></mesh>
      <mesh rotation={[0, 0, Math.PI / 4]} position={[0, 0, 0.36]}>
        <cylinderGeometry args={[0.09, 0.09, 1.72, 16]} /><Clay color="#c8402a" />
      </mesh>
    </group>
  );
}

function Turntable({ slot }) {
  const record = useRef();
  useFrame((_, delta) => { record.current.rotation.y -= delta * 2 * boost(slot); });
  return (
    <group rotation={[0.85, 0, 0]}>
      <mesh position={[0, -0.14, 0]}><boxGeometry args={[1.9, 0.2, 1.6]} /><Teal /></mesh>
      <group ref={record} position={[-0.14, 0.02, 0]}>
        <mesh><cylinderGeometry args={[0.72, 0.72, 0.06, 56]} /><Ink roughness={0.25} /></mesh>
        {[0.4, 0.54, 0.66].map((radius) => (
          <mesh key={radius} position={[0, 0.035, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[radius, 0.008, 6, 56]} /><Ink color="#5a504a" />
          </mesh>
        ))}
        <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.26, 0.26, 0.03, 32]} /><Clay /></mesh>
        <mesh position={[0.12, 0.06, 0]}><boxGeometry args={[0.16, 0.02, 0.07]} /><Ivory /></mesh>
        <mesh position={[0, 0.08, 0]}><cylinderGeometry args={[0.035, 0.035, 0.1, 12]} /><Gold /></mesh>
      </group>
      <mesh position={[0.76, 0.06, -0.58]}><cylinderGeometry args={[0.11, 0.11, 0.2, 20]} /><Gold /></mesh>
      <mesh position={[0.56, 0.14, -0.12]} rotation={[Math.PI / 2, 0, 0.42]}>
        <cylinderGeometry args={[0.03, 0.03, 1, 10]} /><Gold />
      </mesh>
    </group>
  );
}

const BOOKS = [
  { y: -0.5, turn: 0.12, size: [1.5, 0.3, 1.05], Cover: Teal },
  { y: -0.18, turn: -0.22, size: [1.35, 0.26, 0.98], Cover: Clay },
  { y: 0.12, turn: 0.3, size: [1.18, 0.24, 0.9], Cover: Gold },
];

function Books({ slot }) {
  const stack = useRef([]);
  useFrame((_, delta) => {
    BOOKS.forEach((book, i) => {
      const y = book.y + (slot.hover ? i * 0.17 : 0);
      stack.current[i].position.y = THREE.MathUtils.damp(stack.current[i].position.y, y, 8, delta);
    });
  });
  return (
    <group rotation={[0.25, -0.5, 0]}>
      {BOOKS.map(({ y, turn, size: [w, h, d], Cover }, i) => (
        <group key={y} ref={(el) => { if (el) stack.current[i] = el; }} position={[0, y, 0]} rotation={[0, turn, 0]}>
          <mesh position={[0.03, 0, 0.03]}><boxGeometry args={[w - 0.08, h - 0.09, d - 0.04]} /><Ivory /></mesh>
          {[1, -1].map((side) => (
            <mesh key={side} position={[0, side * (h / 2 - 0.02), 0]}><boxGeometry args={[w, 0.05, d]} /><Cover /></mesh>
          ))}
          <mesh position={[-w / 2 + 0.02, 0, 0]}><boxGeometry args={[0.05, h, d]} /><Cover /></mesh>
        </group>
      ))}
    </group>
  );
}

const FLAME = lathe([[0.001, 0], [0.2, 0.08], [0.27, 0.26], [0.2, 0.52], [0.08, 0.8], [0.001, 1]]);
const FLAMES = [
  { at: [0, 0, 0], scale: 1.25, color: '#ff8a1f' },
  { at: [0.25, 0, 0.12], scale: 0.85, color: '#ff5a1a' },
  { at: [-0.25, 0, 0.08], scale: 0.95, color: '#ff5a1a' },
  { at: [0, 0, 0.2], scale: 0.65, color: '#ffd257' },
];

function FirePit({ slot }) {
  const flames = useRef([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 6;
    flames.current.forEach((flame, i) => {
      const { scale } = FLAMES[i];
      const height = scale * (1 + Math.sin(t + i * 1.9) * 0.13 + Math.sin(t * 2.3 + i) * 0.06);
      flame.scale.set(scale, height * (slot.hover ? 1.25 : 1), scale);
      flame.rotation.z = Math.sin(t * 0.7 + i) * 0.09;
    });
  });
  return (
    <group position={[0, -0.6, 0]} rotation={[0.15, 0, 0]}>
      {Array.from({ length: 9 }, (_, i) => {
        const angle = (i / 9) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(angle) * 0.72, 0, Math.sin(angle) * 0.72]} rotation={[i, i * 2, 0]}>
            <dodecahedronGeometry args={[0.24, 0]} />
            <meshStandardMaterial color={i % 2 ? '#8d8378' : '#6f665d'} roughness={0.9} flatShading />
          </mesh>
        );
      })}
      {[0.5, -0.5].map((turn) => (
        <mesh key={turn} position={[0, 0.06, 0]} rotation={[0, turn, Math.PI / 2]}>
          <cylinderGeometry args={[0.09, 0.09, 1, 12]} /><Clay color="#5a3420" />
        </mesh>
      ))}
      {FLAMES.map(({ at, scale, color }, i) => (
        <mesh key={at.join()} ref={(el) => { if (el) flames.current[i] = el; }} position={at} scale={scale}>
          <latheGeometry args={[FLAME, 20]} />
          <meshBasicMaterial color={color} transparent opacity={0.9} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

const PIN = lathe([[0.001, -0.85], [0.12, -0.55], [0.36, -0.06], [0.52, 0.28], [0.5, 0.56], [0.34, 0.78], [0.001, 0.88]]);

function MapPin({ slot }) {
  const pin = useRef();
  const ring = useRef();
  useFrame(({ clock }) => {
    const beat = clock.elapsedTime * 2.2 * (slot.hover ? 1.6 : 1);
    pin.current.position.y = 0.08 + Math.abs(Math.sin(beat)) * 0.2;
    ring.current.scale.setScalar(1.25 - Math.abs(Math.sin(beat)) * 0.6);
  });
  return (
    <group>
      <group ref={pin}>
        <mesh><latheGeometry args={[PIN, 40]} /><Clay color="#c8402a" /></mesh>
        {[1, -1].map((side) => (
          <mesh key={side} position={[0, 0.36, side * 0.4]} scale={[1, 1, 0.65]}>
            <sphereGeometry args={[0.24, 24, 24]} /><Ivory />
          </mesh>
        ))}
      </group>
      <mesh ref={ring} position={[0, -0.82, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.46, 0.045, 10, 40]} /><Gold />
      </mesh>
    </group>
  );
}

/* ── Games ─────────────────────────────────────────────────────────────── */

const PIPS = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};
// Opposite faces add up to seven.
const FACES = [
  { value: 1, rotation: [0, 0, 0] },
  { value: 6, rotation: [0, Math.PI, 0] },
  { value: 2, rotation: [0, Math.PI / 2, 0] },
  { value: 5, rotation: [0, -Math.PI / 2, 0] },
  { value: 3, rotation: [-Math.PI / 2, 0, 0] },
  { value: 4, rotation: [Math.PI / 2, 0, 0] },
];

function createPips() {
  const parts = FACES.flatMap(({ value, rotation }) => {
    const face = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation));
    return PIPS[value].map(([x, y]) => (
      new THREE.SphereGeometry(0.075, 12, 8)
        .scale(1, 1, 0.3)
        .translate(x * 0.21, y * 0.21, 0.41)
        .applyMatrix4(face)
    ));
  });
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return merged;
}

function Dice({ slot }) {
  const dice = useRef([]);
  const body = useMemo(() => new RoundedBoxGeometry(0.82, 0.82, 0.82, 4, 0.12), []);
  const pips = useMemo(createPips, []);
  useEffect(() => () => { body.dispose(); pips.dispose(); }, [body, pips]);

  useFrame((_, delta) => {
    dice.current.forEach((die, i) => {
      die.rotation.x += delta * 0.5 * boost(slot) * boost(slot);
      die.rotation.y += delta * (i ? -0.7 : 0.6) * boost(slot);
    });
  });
  return [
    { at: [-0.42, -0.26, 0.1], turn: [0.5, 0.6, 0] },
    { at: [0.44, 0.34, -0.1], turn: [2.2, 0.3, 0.4] },
  ].map(({ at, turn }, i) => (
    <group key={at.join()} ref={(el) => { if (el) dice.current[i] = el; }} position={at} rotation={turn}>
      <mesh geometry={body}>{i ? <Clay color="#b5392a" /> : <Ivory />}</mesh>
      <mesh geometry={pips}>{i ? <Ivory /> : <Ink />}</mesh>
    </group>
  ));
}

const SUITS = [
  { symbol: '♥', color: '#b5281e' },
  { symbol: '♠', color: '#1b1715' },
  { symbol: '♦', color: '#b5281e' },
];

function createCardTexture({ symbol, color }) {
  const canvas = document.createElement('canvas');
  canvas.width = 180;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fbf6ea';
  ctx.fillRect(0, 0, 180, 256);
  ctx.strokeStyle = '#d4aa35';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 164, 240);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '120px serif';
  ctx.fillText(symbol, 90, 138);
  ctx.font = 'bold 40px serif';
  ctx.fillText('A', 36, 42);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function PlayingCards({ slot }) {
  const hand = useRef([]);
  const textures = useMemo(() => SUITS.map(createCardTexture), []);
  useEffect(() => () => textures.forEach((texture) => texture.dispose()), [textures]);

  useFrame((_, delta) => {
    const spread = slot.hover ? 0.5 : 0.27;
    hand.current.forEach((card, i) => {
      card.rotation.z = THREE.MathUtils.damp(card.rotation.z, (1 - i) * spread, 7, delta);
    });
  });
  return (
    <group position={[0, -0.95, 0]}>
      {textures.map((texture, i) => (
        <group key={SUITS[i].symbol} ref={(el) => { if (el) hand.current[i] = el; }} position={[0, 0, i * 0.07]}>
          <mesh position={[0, 1, 0]}>
            <boxGeometry args={[0.92, 1.32, 0.035]} />
            {[0, 1, 2, 3, 4, 5].map((side) => (
              <meshStandardMaterial
                key={side} attach={`material-${side}`} roughness={0.5}
                map={side > 3 ? texture : null} color={side > 3 ? '#ffffff' : '#e8dcc0'}
              />
            ))}
          </mesh>
        </group>
      ))}
    </group>
  );
}

const KING = lathe([
  [0.001, -0.9], [0.42, -0.9], [0.44, -0.78], [0.34, -0.7], [0.24, -0.58], [0.15, -0.2], [0.14, 0.16],
  [0.28, 0.22], [0.28, 0.28], [0.16, 0.34], [0.26, 0.66], [0.2, 0.74], [0.001, 0.78],
]);
const PAWN = lathe([
  [0.001, -0.9], [0.34, -0.9], [0.36, -0.8], [0.26, -0.72], [0.12, -0.44], [0.1, -0.26], [0.22, -0.21], [0.22, -0.16], [0.001, -0.14],
]);

function Chess({ slot }) {
  const pawn = useRef();
  useFrame(({ clock }, delta) => {
    const hop = slot.hover ? Math.abs(Math.sin(clock.elapsedTime * 5)) * 0.3 : 0;
    pawn.current.position.y = THREE.MathUtils.damp(pawn.current.position.y, hop, 12, delta);
  });
  return (
    <group>
      <group position={[-0.32, 0, -0.1]}>
        <mesh><latheGeometry args={[KING, 40]} /><Gold /></mesh>
        <mesh position={[0, 0.92, 0]}><boxGeometry args={[0.07, 0.3, 0.07]} /><Gold /></mesh>
        <mesh position={[0, 0.94, 0]}><boxGeometry args={[0.22, 0.07, 0.07]} /><Gold /></mesh>
      </group>
      <group ref={pawn} position={[0.48, 0, 0.22]}>
        <mesh><latheGeometry args={[PAWN, 36]} /><Teal /></mesh>
        <mesh position={[0, 0.04, 0]}><sphereGeometry args={[0.21, 28, 28]} /><Teal /></mesh>
      </group>
    </group>
  );
}

const PHI = (1 + Math.sqrt(5)) / 2;
const BALL_PATCHES = [
  [0, 1, PHI], [0, -1, PHI], [0, 1, -PHI], [0, -1, -PHI],
  [1, PHI, 0], [-1, PHI, 0], [1, -PHI, 0], [-1, -PHI, 0],
  [PHI, 0, 1], [-PHI, 0, 1], [PHI, 0, -1], [-PHI, 0, -1],
].map((corner) => new THREE.Quaternion().setFromUnitVectors(
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(...corner).normalize(),
));

function Football({ slot }) {
  const ball = useRef();
  useFrame(({ clock }, delta) => {
    ball.current.rotation.x += delta * 0.9 * boost(slot);
    ball.current.rotation.z += delta * 0.4;
    ball.current.position.y = slot.hover ? Math.abs(Math.sin(clock.elapsedTime * 4)) * 0.28 : 0;
  });
  return (
    <group ref={ball} scale={0.86}>
      <mesh><sphereGeometry args={[1, 40, 40]} /><Ivory /></mesh>
      {BALL_PATCHES.map((quaternion, i) => (
        <mesh key={i} quaternion={quaternion}>
          <sphereGeometry args={[1.04, 5, 4, 0, Math.PI * 2, 0, 0.36]} /><Ink flatShading />
        </mesh>
      ))}
    </group>
  );
}

/* ── Lounge ────────────────────────────────────────────────────────────── */

function Headphones({ slot }) {
  const cups = useRef([]);
  useFrame(({ clock }) => {
    const beat = 1 + Math.max(0, Math.sin(clock.elapsedTime * 7)) * (slot.hover ? 0.2 : 0.08);
    cups.current.forEach((cup) => cup.scale.setScalar(beat));
  });
  return (
    <group position={[0, -0.12, 0]}>
      <mesh><torusGeometry args={[0.76, 0.085, 16, 48, Math.PI]} /><Gold /></mesh>
      {[-1, 1].map((side, i) => (
        <group key={side} ref={(el) => { if (el) cups.current[i] = el; }} position={[side * 0.76, -0.2, 0]} rotation={[0, 0, Math.PI / 2]}>
          <mesh><cylinderGeometry args={[0.38, 0.38, 0.24, 36]} /><Teal /></mesh>
          <mesh position={[0, side * 0.16, 0]}><cylinderGeometry args={[0.32, 0.36, 0.14, 36]} /><Ink /></mesh>
          <mesh position={[0, -side * 0.13, 0]}><cylinderGeometry args={[0.2, 0.2, 0.04, 28]} /><Gold /></mesh>
        </group>
      ))}
    </group>
  );
}

function Parasol({ slot }) {
  const canopy = useRef();
  useFrame((_, delta) => { canopy.current.rotation.y += delta * 0.5 * boost(slot); });
  return (
    <group rotation={[0.12, 0, 0.08]}>
      <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.04, 0.04, 1.7, 14]} /><Gold /></mesh>
      <group ref={canopy} position={[0, 0.58, 0]}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i}>
            <coneGeometry args={[0.98, 0.52, 2, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4]} />
            <meshStandardMaterial color={i % 2 ? '#f3ead7' : '#2a7a77'} roughness={0.7} side={THREE.DoubleSide} />
          </mesh>
        ))}
        <mesh position={[0, 0.3, 0]}><sphereGeometry args={[0.07, 16, 16]} /><Gold /></mesh>
      </group>
      <mesh position={[0, -0.42, 0]}><cylinderGeometry args={[0.52, 0.52, 0.07, 36]} /><Clay /></mesh>
      <mesh position={[0, -0.93, 0]}><cylinderGeometry args={[0.28, 0.32, 0.09, 30]} /><Gold /></mesh>
    </group>
  );
}

const BOWL = lathe([[0.001, -0.85], [0.3, -0.85], [0.26, -0.5], [0.42, -0.22], [0.76, 0.04], [0.8, 0.26], [0.7, 0.28], [0.001, 0.2]]);

function Coals({ slot }) {
  const coals = useRef([]);
  useFrame(({ clock }) => {
    coals.current.forEach((material, i) => {
      material.emissiveIntensity = (1.3 + Math.sin(clock.elapsedTime * 2.6 + i * 2) * 0.6) * (slot.hover ? 1.8 : 1);
    });
  });
  return (
    <group rotation={[0.3, 0, 0]}>
      <mesh><latheGeometry args={[BOWL, 44]} /><Clay side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.27, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.76, 0.05, 12, 48]} /><Gold /></mesh>
      {[[0.28, 0.42, 0.16], [-0.28, 0.42, 0.2], [0.02, 0.42, -0.28], [0, 0.72, 0.04]].map((at, i) => (
        <mesh key={at.join()} position={at} rotation={[0.1 * i, i * 1.1, 0.08]}>
          <boxGeometry args={[0.36, 0.28, 0.36]} />
          <meshStandardMaterial
            ref={(material) => { if (material) coals.current[i] = material; }}
            color="#2b1a14" emissive="#ff4d12" roughness={0.9}
          />
        </mesh>
      ))}
    </group>
  );
}

const TEAPOT = lathe([[0.001, -0.62], [0.34, -0.62], [0.38, -0.54], [0.6, -0.3], [0.62, 0], [0.44, 0.28], [0.26, 0.42], [0.24, 0.5], [0.001, 0.5]]);
const TEAPOT_LID = lathe([[0.28, 0.5], [0.27, 0.56], [0.16, 0.68], [0.07, 0.74], [0.05, 0.8], [0.09, 0.87], [0.05, 0.94], [0.001, 0.96]]);
const SPOUT = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.48, -0.24, 0), new THREE.Vector3(0.78, -0.12, 0), new THREE.Vector3(0.82, 0.22, 0), new THREE.Vector3(1.04, 0.46, 0),
]);

function Teapot({ slot }) {
  const pot = useRef();
  useFrame((_, delta) => {
    pot.current.rotation.z = THREE.MathUtils.damp(pot.current.rotation.z, slot.hover ? -0.5 : 0, 5, delta);
  });
  return (
    <group ref={pot} scale={0.95}>
      {[TEAPOT, TEAPOT_LID].map((profile) => (
        <mesh key={profile.length}><latheGeometry args={[profile, 48]} /><Gold side={THREE.DoubleSide} /></mesh>
      ))}
      <mesh><tubeGeometry args={[SPOUT, 32, 0.085, 14, false]} /><Gold side={THREE.DoubleSide} /></mesh>
      <mesh position={[-0.56, 0, 0]} rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.34, 0.06, 14, 36, Math.PI]} /><Teal /></mesh>
      <mesh position={[0, -0.16, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.62, 0.035, 10, 56]} /><Teal /></mesh>
    </group>
  );
}

const CUP = lathe([[0.001, -0.5], [0.24, -0.5], [0.28, -0.44], [0.42, -0.16], [0.5, 0.24], [0.54, 0.34], [0.49, 0.34], [0.44, 0.2]]);
const SAUCER = lathe([[0.001, -0.6], [0.34, -0.6], [0.74, -0.5], [0.88, -0.42], [0.86, -0.4], [0.36, -0.52], [0.001, -0.53]]);

function CoffeeCup({ slot }) {
  const steam = useRef([]);
  useFrame(({ clock }) => {
    steam.current.forEach((puff, i) => {
      const life = (clock.elapsedTime * 0.35 * (slot.hover ? 1.7 : 1) + i / 5) % 1;
      puff.position.set(Math.sin(life * 6 + i) * 0.12, 0.3 + life * 0.75, 0);
      puff.scale.setScalar(0.05 + life * 0.11);
      puff.material.opacity = Math.sin(life * Math.PI) * 0.4;
    });
  });
  return (
    <group rotation={[0.28, 0, 0]} position={[0, -0.12, 0]}>
      <mesh><latheGeometry args={[CUP, 44]} /><Ivory side={THREE.DoubleSide} /></mesh>
      <mesh><latheGeometry args={[SAUCER, 48]} /><Teal side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.52, 0.03, 10, 48]} /><Gold /></mesh>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.45, 0.45, 0.02, 40]} /><Ink color="#3a1d10" roughness={0.2} /></mesh>
      <mesh position={[0.5, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><torusGeometry args={[0.19, 0.05, 12, 28, Math.PI]} /><Ivory /></mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} ref={(el) => { if (el) steam.current[i] = el; }}>
          <sphereGeometry args={[1, 14, 14]} /><meshBasicMaterial color="#e9e2d6" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function Lantern({ slot }) {
  const lantern = useRef();
  const glass = useRef();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    lantern.current.rotation.z = Math.sin(t * 1.1) * (slot.hover ? 0.22 : 0.1);
    glass.current.emissiveIntensity = 0.95 + Math.sin(t * 5) * 0.1 + Math.sin(t * 11.3) * 0.06;
  });
  return (
    <group ref={lantern} position={[0, 0.98, 0]}>
      <group position={[0, -0.98, 0]}>
        <mesh position={[0, 0.9, 0]}><torusGeometry args={[0.1, 0.025, 10, 24]} /><Gold /></mesh>
        <mesh position={[0, 0.6, 0]}><coneGeometry args={[0.5, 0.46, 6]} /><Gold flatShading /></mesh>
        <mesh position={[0, -0.06, 0]}>
          <cylinderGeometry args={[0.42, 0.3, 0.86, 6]} />
          <meshStandardMaterial ref={glass} color="#c8661c" emissive="#ff9a2e" roughness={0.3} flatShading />
        </mesh>
        {Array.from({ length: 6 }, (_, i) => {
          const angle = (i / 6) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.sin(angle) * 0.365, -0.06, Math.cos(angle) * 0.365]} rotation={[Math.cos(angle) * 0.14, 0, -Math.sin(angle) * 0.14]}>
              <cylinderGeometry args={[0.03, 0.03, 0.9, 8]} /><Gold />
            </mesh>
          );
        })}
        <mesh position={[0, 0.38, 0]}><cylinderGeometry args={[0.48, 0.48, 0.07, 6]} /><Gold /></mesh>
        <mesh position={[0, -0.52, 0]}><cylinderGeometry args={[0.36, 0.24, 0.12, 6]} /><Gold flatShading /></mesh>
        <mesh position={[0, -0.68, 0]}><sphereGeometry args={[0.09, 18, 18]} /><Gold /></mesh>
      </group>
    </group>
  );
}

export const MODELS = {
  parking: Parking,
  wifi: Wifi,
  alcoholFree: AlcoholFree,
  turntable: Turntable,
  books: Books,
  firePit: FirePit,
  mapPin: MapPin,
  dice: Dice,
  playingCards: PlayingCards,
  chess: Chess,
  football: Football,
  headphones: Headphones,
  parasol: Parasol,
  coals: Coals,
  teapot: Teapot,
  coffeeCup: CoffeeCup,
  lantern: Lantern,
};
