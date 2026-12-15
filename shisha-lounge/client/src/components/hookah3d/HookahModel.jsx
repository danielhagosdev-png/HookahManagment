import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const BRASS = { color: '#c9a227', metalness: 1, roughness: 0.24 };
const GLASS = '#2f7f7c';
const CLAY = '#6d2c1c';

const v2 = (points) => points.map(([x, y]) => new THREE.Vector2(x, y));
const smooth = (points, divisions) => new THREE.SplineCurve(v2(points)).getPoints(divisions);

// Lathe profiles as [radius, height], drawn from the bottom up.
const VASE_PROFILE = smooth(
  [[0.5, 0.06], [0.72, 0.16], [0.86, 0.45], [0.8, 0.8], [0.52, 1.14], [0.3, 1.36], [0.25, 1.56], [0.31, 1.7]],
  64,
);
const WATER_PROFILE = [
  ...smooth([[0.01, 0.1], [0.46, 0.1], [0.67, 0.19], [0.8, 0.45], [0.765, 0.72]], 32),
  new THREE.Vector2(0.001, 0.72),
];
const BAND_PROFILE = VASE_PROFILE
  .filter((p) => p.y > 0.3 && p.y < 0.66)
  .map((p) => new THREE.Vector2(p.x + 0.008, p.y));

const FOOT_PROFILE = v2([[0.001, 0], [0.64, 0], [0.66, 0.03], [0.6, 0.07], [0.52, 0.1], [0.001, 0.1]]);
const STEM_PROFILE = v2([
  [0.001, 1.6], [0.33, 1.6], [0.35, 1.66], [0.33, 1.73], [0.2, 1.8], [0.15, 1.86],
  [0.2, 1.93], [0.23, 2.0], [0.2, 2.07], [0.11, 2.14], [0.09, 2.3], [0.12, 2.36],
  [0.17, 2.46], [0.185, 2.56], [0.17, 2.66], [0.12, 2.76], [0.09, 2.82], [0.08, 3.05],
  [0.12, 3.09], [0.12, 3.14], [0.08, 3.18], [0.075, 3.4], [0.13, 3.46], [0.13, 3.52], [0.001, 3.52],
]);
const TRAY_PROFILE = v2([[0.001, 3.36], [0.5, 3.37], [0.68, 3.42], [0.74, 3.48], [0.72, 3.49], [0.5, 3.41], [0.001, 3.4]]);
const BOWL_PROFILE = v2([
  [0.001, 3.5], [0.13, 3.5], [0.14, 3.6], [0.2, 3.72], [0.33, 3.85], [0.38, 3.98], [0.36, 4.02], [0.3, 3.98], [0.001, 3.97],
]);

const HOSE_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.2, 2.0, 0),
  new THREE.Vector3(0.55, 2.1, 0.04),
  new THREE.Vector3(1.0, 1.75, 0.22),
  new THREE.Vector3(1.22, 1.0, 0.5),
  new THREE.Vector3(1.12, 0.28, 0.82),
  new THREE.Vector3(0.62, 0.09, 1.1),
  new THREE.Vector3(-0.1, 0.09, 1.16),
  new THREE.Vector3(-0.72, 0.16, 0.98),
  new THREE.Vector3(-1.08, 0.55, 0.72),
  new THREE.Vector3(-1.2, 1.12, 0.5),
]);

const MOUTHPIECE = (() => {
  const direction = HOSE_CURVE.getTangent(1);
  return {
    position: HOSE_CURVE.getPoint(1).addScaledVector(direction, 0.25),
    quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction),
  };
})();

const COALS = [
  { position: [0.13, 4.07, 0.07], rotation: [0.1, 0.4, 0.05] },
  { position: [-0.12, 4.07, 0.1], rotation: [-0.05, 1.1, 0.1] },
  { position: [0.0, 4.08, -0.13], rotation: [0.08, 0.1, -0.08] },
];

function useCanvasTexture(width, height, draw) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    result.wrapS = THREE.RepeatWrapping;
    result.wrapT = THREE.RepeatWrapping;
    result.anisotropy = 8;
    return result;
  }, [width, height, draw]);

  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

// Band of eight-pointed stars, painted around the glass.
function drawStarBand(ctx, width, height) {
  const count = 14;
  const step = width / count;
  const half = height * 0.26;

  ctx.strokeStyle = '#f0cf6a';
  ctx.lineWidth = 7;
  ctx.strokeRect(-10, 8, width + 20, height - 16);

  for (let i = 0; i < count; i += 1) {
    for (const angle of [0, Math.PI / 4]) {
      ctx.save();
      ctx.translate((i + 0.5) * step, height / 2);
      ctx.rotate(angle);
      ctx.strokeRect(-half, -half, half * 2, half * 2);
      ctx.restore();
    }
    ctx.fillStyle = '#f0cf6a';
    ctx.beginPath();
    ctx.arc((i + 0.5) * step, height / 2, 11, 0, Math.PI * 2);
    ctx.arc(i * step, height / 2, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHoseWeave(ctx, width, height) {
  ctx.fillStyle = '#5c1a1a';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(0, 0, width * 0.16, height);
  ctx.fillStyle = '#2a0c0c';
  ctx.fillRect(width * 0.5, 0, width * 0.1, height);
}

function Coals({ puff }) {
  const materials = useRef([]);
  const light = useRef();

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const flicker = 1 + Math.sin(t * 2.3) * 0.12 + Math.sin(t * 7.1) * 0.06;
    const heat = flicker + puff.current * 1.6;
    materials.current.forEach((material, i) => {
      if (material) material.emissiveIntensity = heat * (1.5 + Math.sin(t * 1.7 + i * 2) * 0.25);
    });
    if (light.current) light.current.intensity = heat * 5;
  });

  return (
    <group>
      {COALS.map((coal, i) => (
        <mesh key={coal.position.join()} position={coal.position} rotation={coal.rotation}>
          <boxGeometry args={[0.17, 0.11, 0.17]} />
          <meshStandardMaterial
            ref={(material) => { materials.current[i] = material; }}
            color="#2b1a14"
            emissive="#ff4d12"
            roughness={0.9}
          />
        </mesh>
      ))}
      <pointLight ref={light} position={[0, 4.4, 0.2]} color="#ff7a33" distance={4} decay={2} />
    </group>
  );
}

const BUBBLES = Array.from({ length: 16 }, (_, i) => ({
  angle: i * 2.4,
  radius: 0.08 + (i % 5) * 0.045,
  speed: 0.5 + (i % 4) * 0.14,
  offset: (i * 0.37) % 1,
  size: 0.016 + (i % 3) * 0.008,
}));

function Bubbles({ puff }) {
  const mesh = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock }) => {
    if (!mesh.current) return;
    BUBBLES.forEach((bubble, i) => {
      const progress = (clock.elapsedTime * bubble.speed + bubble.offset) % 1;
      dummy.position.set(
        Math.cos(bubble.angle + progress) * bubble.radius,
        0.24 + progress * 0.46,
        Math.sin(bubble.angle + progress) * bubble.radius,
      );
      dummy.scale.setScalar(bubble.size * (0.35 + puff.current * 1.4));
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, BUBBLES.length]} frustumCulled={false}>
      <sphereGeometry args={[1, 10, 10]} />
      <meshStandardMaterial color="#d8f3ee" emissive="#8fd0c8" emissiveIntensity={0.5} />
    </instancedMesh>
  );
}

export default function HookahModel({ puff }) {
  const starBand = useCanvasTexture(2048, 180, drawStarBand);
  const hoseWeave = useCanvasTexture(64, 8, drawHoseWeave);

  useEffect(() => { hoseWeave.repeat.set(58, 1); }, [hoseWeave]);

  return (
    <group>
      {/* Brass foot, stem and tray */}
      {[FOOT_PROFILE, STEM_PROFILE, TRAY_PROFILE].map((profile) => (
        <mesh key={profile[1].y}>
          <latheGeometry args={[profile, 72]} />
          <meshStandardMaterial {...BRASS} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <mesh position={[0, 0.93, 0]}>
        <cylinderGeometry args={[0.045, 0.045, 1.36, 20]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>

      {/* Water and bubbles */}
      <Bubbles puff={puff} />
      <mesh renderOrder={1}>
        <latheGeometry args={[WATER_PROFILE, 64]} />
        <meshStandardMaterial color="#12504f" transparent opacity={0.55} roughness={0.1} depthWrite={false} />
      </mesh>

      {/* Glass, back faces first so the far wall shows through */}
      {[THREE.BackSide, THREE.FrontSide].map((side, i) => (
        <mesh key={side} renderOrder={i * 2 + 1}>
          <latheGeometry args={[VASE_PROFILE, 96]} />
          <meshPhysicalMaterial
            color={GLASS}
            transparent
            opacity={i === 0 ? 0.5 : 0.36}
            roughness={0.06}
            metalness={0.1}
            clearcoat={1}
            clearcoatRoughness={0.04}
            envMapIntensity={2.4}
            side={side}
            depthWrite={false}
          />
        </mesh>
      ))}
      <mesh renderOrder={4}>
        <latheGeometry args={[BAND_PROFILE, 96]} />
        <meshStandardMaterial
          map={starBand}
          transparent
          metalness={0.55}
          roughness={0.35}
          emissive="#c9a227"
          emissiveMap={starBand}
          emissiveIntensity={0.25}
          depthWrite={false}
        />
      </mesh>

      {/* Clay bowl and coals */}
      <mesh>
        <latheGeometry args={[BOWL_PROFILE, 56]} />
        <meshPhysicalMaterial color={CLAY} roughness={0.42} clearcoat={0.6} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 4.005, 0]}>
        <cylinderGeometry args={[0.35, 0.36, 0.025, 48]} />
        <meshStandardMaterial color="#b9b4aa" metalness={0.9} roughness={0.5} />
      </mesh>
      <Coals puff={puff} />

      {/* Hose and mouthpiece */}
      <mesh>
        <tubeGeometry args={[HOSE_CURVE, 220, 0.062, 14, false]} />
        <meshStandardMaterial map={hoseWeave} roughness={0.7} />
      </mesh>
      <mesh position={[0.24, 2.0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.075, 0.085, 0.2, 24]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>
      <mesh position={MOUTHPIECE.position} quaternion={MOUTHPIECE.quaternion}>
        <cylinderGeometry args={[0.035, 0.075, 0.56, 24]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>
    </group>
  );
}
