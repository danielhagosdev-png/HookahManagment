// Full-page smoke + ember effect — pure CSS, zero dependencies.
// White/grey smoke wisps drift upward; gold ember sparks twinkle and rise.

import { useMemo } from 'react';

const CSS = `
  @keyframes smokeRise {
    0%   { transform: translateY(0) translateX(0px) scale(0.5) rotate(0deg); opacity: 0; }
    8%   { opacity: var(--peak); }
    70%  { opacity: calc(var(--peak) * 0.35);
           transform: translateY(-60vh) translateX(var(--dx)) scale(1.6) rotate(var(--rot)); }
    100% { transform: translateY(-110vh) translateX(var(--dx2)) scale(2.4) rotate(var(--rot2)); opacity: 0; }
  }

  @keyframes emberRise {
    0%   { transform: translateY(0) translateX(0) scale(1); opacity: 0; }
    10%  { opacity: var(--epeak); }
    60%  { opacity: calc(var(--epeak) * 0.6);
           transform: translateY(var(--edy)) translateX(var(--edx)) scale(var(--emid)); }
    100% { transform: translateY(var(--edy2)) translateX(var(--edx2)) scale(0.2); opacity: 0; }
  }

  @keyframes emberTwinkle {
    0%, 100% { opacity: var(--epeak); transform: scale(1); }
    50%       { opacity: calc(var(--epeak) * 0.3); transform: scale(0.5); }
  }

  .sp {
    position: fixed;
    bottom: -100px;
    border-radius: 50%;
    pointer-events: none;
    will-change: transform, opacity;
    animation: smokeRise ease-in-out infinite;
  }

  .ep {
    position: fixed;
    border-radius: 50%;
    pointer-events: none;
    will-change: transform, opacity;
    animation: emberRise ease-out infinite, emberTwinkle ease-in-out infinite;
  }
`;

function gen() {
  const r = (a, b) => Math.random() * (b - a) + a;

  const smoke = Array.from({ length: 14 }, (_, i) => ({
    id:    i,
    left:  `${r(0, 100)}%`,
    size:  r(120, 240),
    dur:   `${r(14, 28)}s`,
    delay: `-${r(0, 26)}s`,
    peak:  r(0.18, 0.36),
    dx:    `${r(-80, 80)}px`,
    dx2:   `${r(-120, 120)}px`,
    rot:   `${r(-25, 25)}deg`,
    rot2:  `${r(-45, 45)}deg`,
    z:     Math.floor(r(4, 10)),
    grey:  Math.floor(r(195, 235)),
  }));

  const embers = Array.from({ length: 16 }, (_, i) => ({
    id:    i,
    left:  `${r(10, 90)}%`,
    bottom: `${r(-20, 30)}px`,
    size:  r(2, 5),
    dur:   `${r(5, 12)}s`,
    twinkDur: `${r(0.4, 1.2)}s`,
    delay: `-${r(0, 10)}s`,
    epeak: r(0.55, 0.95),
    edx:   `${r(-60, 60)}px`,
    edx2:  `${r(-90, 90)}px`,
    edy:   `${r(-35, -20)}vh`,
    edy2:  `${r(-65, -45)}vh`,
    emid:  r(1.2, 2.0),
    // Gold, orange or ember-red
    hue:   Math.floor(r(25, 45)),
    sat:   Math.floor(r(85, 100)),
    light: Math.floor(r(55, 70)),
    z:     Math.floor(r(8, 16)),
  }));

  return { smoke, embers };
}

export default function SmokeParticles() {
  const { smoke, embers } = useMemo(gen, []);

  return (
    <>
      <style>{CSS}</style>

      {/* Smoke puffs */}
      {smoke.map((p) => (
        <div
          key={`s${p.id}`}
          className="sp"
          style={{
            left:              p.left,
            width:             p.size,
            height:            p.size,
            zIndex:            p.z,
            animationDuration: p.dur,
            animationDelay:    p.delay,
            '--peak': p.peak,
            '--dx':   p.dx,
            '--dx2':  p.dx2,
            '--rot':  p.rot,
            '--rot2': p.rot2,
            // A soft gradient instead of a blur filter, which is costly to animate.
            background: `radial-gradient(closest-side,
              rgba(${p.grey},${p.grey},${p.grey},0.55) 0%,
              rgba(${p.grey},${p.grey},${p.grey},0.38) 25%,
              rgba(${p.grey - 15},${p.grey - 15},${p.grey - 15},0.16) 55%,
              rgba(180,180,180,0.04) 80%,
              transparent 100%)`,
          }}
        />
      ))}

      {/* Ember sparks */}
      {embers.map((e) => (
        <div
          key={`e${e.id}`}
          className="ep"
          style={{
            left:   e.left,
            bottom: e.bottom,
            width:  e.size,
            height: e.size,
            zIndex: e.z,
            animationDuration:       `${e.dur}s, ${e.twinkDur}s`,
            animationDelay:          `${e.delay}s, ${e.delay}s`,
            animationIterationCount: 'infinite, infinite',
            '--epeak': e.epeak,
            '--edx':   e.edx,
            '--edx2':  e.edx2,
            '--edy':   e.edy,
            '--edy2':  e.edy2,
            '--emid':  e.emid,
            background: `radial-gradient(circle,
              hsla(${e.hue},${e.sat}%,${e.light}%,1) 0%,
              hsla(${e.hue},${e.sat}%,${e.light - 15}%,0.6) 50%,
              transparent 80%)`,
            boxShadow: `0 0 ${e.size * 2}px hsla(${e.hue},${e.sat}%,${e.light}%,0.8)`,
          }}
        />
      ))}
    </>
  );
}
