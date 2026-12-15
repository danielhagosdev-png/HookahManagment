import { useRef } from 'react';

const MAX_TILT = 11;

/** Card that sways gently on its own and tilts toward the mouse. */
export default function TiltCard({ className = '', swayDelay = 0, children }) {
  const card = useRef(null);

  const onPointerMove = (event) => {
    if (event.pointerType === 'touch') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = card.current;
    const box = el.getBoundingClientRect();
    const x = Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1);
    const y = Math.min(Math.max((event.clientY - box.top) / box.height, 0), 1);
    el.style.setProperty('--tilt-x', `${(0.5 - y) * MAX_TILT}deg`);
    el.style.setProperty('--tilt-y', `${(x - 0.5) * MAX_TILT}deg`);
    el.style.setProperty('--glare-x', `${x * 100}%`);
    el.style.setProperty('--glare-y', `${y * 100}%`);
  };

  const onPointerLeave = () => {
    card.current?.style.setProperty('--tilt-x', '0deg');
    card.current?.style.setProperty('--tilt-y', '0deg');
  };

  return (
    <div
      data-tilt
      className="tilt-sway h-full"
      style={{ animationDelay: `${-swayDelay}s` }}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <div ref={card} className={`tilt-card relative h-full ${className}`}>
        {children}
        <div aria-hidden className="tilt-glare" />
      </div>
    </div>
  );
}
