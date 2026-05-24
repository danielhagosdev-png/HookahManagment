// Full-page smoke effect — pure white/grey wisps drifting upward.
// CSS keyframes only, zero dependencies, works everywhere.

import { useMemo } from 'react';

const CSS = `
  @keyframes smokeRise {
    0%   { transform: translateY(0)       translateX(0px)          scale(0.5) rotate(0deg);   opacity: 0; }
    8%   { opacity: var(--peak); }
    70%  { opacity: calc(var(--peak) * 0.35); transform: translateY(-60vh) translateX(var(--dx)) scale(1.6) rotate(var(--rot)); }
    100% { transform: translateY(-110vh)  translateX(var(--dx2))   scale(2.4) rotate(var(--rot2)); opacity: 0; }
  }
  .sp {
    position: fixed;
    bottom: -100px;
    border-radius: 50%;
    pointer-events: none;
    will-change: transform, opacity;
    animation: smokeRise ease-in-out infinite;
  }
`;

function gen() {
  const r = (a, b) => Math.random() * (b - a) + a;
  return Array.from({ length: 35 }, (_, i) => ({
    id:       i,
    left:     `${r(0, 100)}%`,
    size:     r(60, 140),
    dur:      `${r(12, 26)}s`,
    delay:    `-${r(0, 24)}s`,          // pre-started so they're visible immediately
    peak:     r(0.35, 0.65),
    dx:       `${r(-80, 80)}px`,
    dx2:      `${r(-120, 120)}px`,
    rot:      `${r(-25, 25)}deg`,
    rot2:     `${r(-45, 45)}deg`,
    blur:     r(14, 28),
    z:        Math.floor(r(6, 14)),
    grey:     Math.floor(r(200, 235)),  // slightly varied grey tone
  }));
}

export default function SmokeParticles() {
  const puffs = useMemo(gen, []);

  return (
    <>
      <style>{CSS}</style>
      {puffs.map((p) => (
        <div
          key={p.id}
          className="sp"
          style={{
            left:              p.left,
            width:             p.size,
            height:            p.size,
            zIndex:            p.z,
            animationDuration: p.dur,
            animationDelay:    p.delay,
            '--peak':          p.peak,
            '--dx':            p.dx,
            '--dx2':           p.dx2,
            '--rot':           p.rot,
            '--rot2':          p.rot2,
            background: `radial-gradient(circle at 40% 40%,
              rgba(${p.grey},${p.grey},${p.grey}, 0.9) 0%,
              rgba(${p.grey - 15},${p.grey - 15},${p.grey - 15}, 0.5) 40%,
              rgba(180,180,180, 0.15) 65%,
              transparent 80%)`,
            filter: `blur(${p.blur}px)`,
          }}
        />
      ))}
    </>
  );
}
