import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useRef, useState } from 'react';
import SceneBoundary from '../three/SceneBoundary.jsx';
import { canShow3D } from '../../utils/canShow3D.js';

const IconScene = lazy(() => import('./IconScene.jsx'));
const StageContext = createContext(null);

/**
 * Container that draws every <Icon3D> inside it on one shared canvas,
 * so a whole section of cards uses a single WebGL context.
 */
export function IconStage({ className = '', children }) {
  const container = useRef(null);
  const [slots, setSlots] = useState([]);
  const [visible, setVisible] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);

  const register = useCallback((slot) => {
    setSlots((current) => [...current, slot]);
    return () => setSlots((current) => current.filter((item) => item !== slot));
  }, []);

  useEffect(() => {
    if (!canShow3D()) return undefined;
    // Load the scene shortly before it scrolls into view, but only animate it while on screen.
    const loader = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setMounted(true);
    }, { rootMargin: '250px' });
    const watcher = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    loader.observe(container.current);
    watcher.observe(container.current);
    return () => {
      loader.disconnect();
      watcher.disconnect();
    };
  }, []);

  return (
    <StageContext.Provider value={{ register, ready }}>
      <div ref={container} className={`relative isolate ${className}`}>
        {children}
        {mounted && (
          <SceneBoundary fallback={null}>
            <Suspense fallback={null}>
              <div aria-hidden className="absolute inset-0 z-20 pointer-events-none">
                <IconScene container={container} slots={slots} active={visible} onReady={() => setReady(true)} />
              </div>
            </Suspense>
          </SceneBoundary>
        )}
      </div>
    </StageContext.Provider>
  );
}

/** Reserves the space for a 3D icon. The emoji stays visible until 3D is ready. */
export function Icon3D({ name, emoji, size = 72, className = '' }) {
  const { register, ready } = useContext(StageContext);
  const element = useRef(null);

  useEffect(() => {
    const el = element.current;
    const card = el.closest('[data-tilt]') || el;
    const slot = { el, name, size, hover: false, spins: 0, x: 0, y: 0 };

    const onMove = (event) => {
      const box = card.getBoundingClientRect();
      slot.x = ((event.clientX - box.left) / box.width) * 2 - 1;
      slot.y = ((event.clientY - box.top) / box.height) * 2 - 1;
    };
    const onEnter = (event) => { slot.hover = event.pointerType !== 'touch'; };
    const onLeave = () => { slot.hover = false; slot.x = 0; slot.y = 0; };
    const onClick = () => { slot.spins += 1; };

    card.addEventListener('pointermove', onMove);
    card.addEventListener('pointerenter', onEnter);
    card.addEventListener('pointerleave', onLeave);
    card.addEventListener('click', onClick);
    const unregister = register(slot);
    return () => {
      card.removeEventListener('pointermove', onMove);
      card.removeEventListener('pointerenter', onEnter);
      card.removeEventListener('pointerleave', onLeave);
      card.removeEventListener('click', onClick);
      unregister();
    };
  }, [name, size, register]);

  return (
    <span
      ref={element}
      aria-hidden
      className={`inline-flex items-center justify-center ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.45 }}
    >
      <span className={`transition-opacity duration-300 ${ready ? 'opacity-0' : ''}`}>{emoji}</span>
    </span>
  );
}
