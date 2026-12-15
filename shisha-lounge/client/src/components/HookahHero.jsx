import { lazy, Suspense } from 'react';
import SceneBoundary from './three/SceneBoundary.jsx';
import { canShow3D } from '../utils/canShow3D.js';

// Three.js is only downloaded when the scene is actually shown.
const HookahScene = lazy(() => import('./hookah3d/HookahScene.jsx'));

/** 3D hookah for the landing hero. Shows `fallback` when 3D is unavailable or motion is reduced. */
export default function HookahHero({ fallback, label }) {
  if (!canShow3D()) return fallback;

  return (
    <SceneBoundary fallback={fallback}>
      <div role="img" aria-label={label} className="w-full h-[360px] sm:h-[440px] lg:h-[660px]">
        <Suspense fallback={null}>
          <HookahScene />
        </Suspense>
      </div>
    </SceneBoundary>
  );
}
