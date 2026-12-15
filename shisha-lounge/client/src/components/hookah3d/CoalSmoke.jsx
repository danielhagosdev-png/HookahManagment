import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const COUNT = 46;

const vertexShader = /* glsl */ `
  attribute vec3 aSeed;
  uniform float uTime;
  uniform float uPuff;
  uniform float uScale;
  varying float vAlpha;
  varying float vSeed;

  void main() {
    float life = fract(uTime * (0.085 + aSeed.x * 0.05) + aSeed.y);
    float sway = uTime * 0.5 + aSeed.z * 6.2831;
    float spread = 0.07 + life * 0.3;

    vec3 p = vec3(
      sin(sway + life * 4.0) * spread + (aSeed.x - 0.5) * 0.25,
      4.12 + life * 1.05,
      cos(sway * 0.8 + life * 3.0) * spread * 0.7 + (aSeed.z - 0.5) * 0.25
    );

    vAlpha = smoothstep(0.0, 0.12, life) * pow(1.0 - life, 1.4) * (0.17 + uPuff * 0.24);
    vSeed = aSeed.z;

    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = uScale * (0.24 + life * 0.5 + uPuff * 0.08) / -view.z;
    gl_Position = projectionMatrix * view;
  }
`;

const fragmentShader = /* glsl */ `
  varying float vAlpha;
  varying float vSeed;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float angle = atan(uv.y, uv.x);
    float edge = 0.43 + sin(angle * 3.0 + vSeed * 20.0) * 0.04;
    float body = smoothstep(edge, 0.0, length(uv));
    gl_FragColor = vec4(vec3(0.90, 0.87, 0.82), body * body * vAlpha);
  }
`;

export default function CoalSmoke({ puff }) {
  const material = useRef();
  const height = useThree((state) => state.size.height);
  const camera = useThree((state) => state.camera);

  const { positions, seeds } = useMemo(() => ({
    positions: new Float32Array(COUNT * 3),
    seeds: Float32Array.from({ length: COUNT * 3 }, () => Math.random()),
  }), []);

  const uniforms = useMemo(() => ({
    uTime: { value: 0 },
    uPuff: { value: 0 },
    uScale: { value: 1 },
  }), []);

  useFrame(({ clock, gl }) => {
    if (!material.current) return;
    const u = material.current.uniforms;
    u.uTime.value = clock.elapsedTime;
    u.uPuff.value = puff.current;
    // Converts world units to device pixels for the current field of view.
    u.uScale.value = (height * gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  });

  return (
    <points frustumCulled={false} renderOrder={6}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={COUNT} array={positions} itemSize={3} />
        <bufferAttribute attach="attributes-aSeed" count={COUNT} array={seeds} itemSize={3} />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        depthWrite={false}
      />
    </points>
  );
}
