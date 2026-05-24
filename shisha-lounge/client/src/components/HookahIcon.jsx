// Shared inline SVG hookah icon — no network request, gold theme.
export default function HookahIcon({ size = 32, style = {}, className = '' }) {
  return (
    <svg
      width={size} height={size}
      viewBox="0 0 100 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={style}
      aria-label="hookah"
    >
      <defs>
        <linearGradient id="hiVase" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%"   stopColor="#c9a227" stopOpacity="0.9"/>
          <stop offset="50%"  stopColor="#f0d060"/>
          <stop offset="100%" stopColor="#a07010" stopOpacity="0.85"/>
        </linearGradient>
        <linearGradient id="hiStem" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%"   stopColor="#8a6a10"/>
          <stop offset="50%"  stopColor="#f0d060"/>
          <stop offset="100%" stopColor="#8a6a10"/>
        </linearGradient>
        <radialGradient id="hiCoal" cx="50%" cy="50%" r="50%">
          <stop offset="0%"   stopColor="#ff6020" stopOpacity="0.95"/>
          <stop offset="60%"  stopColor="#c94010" stopOpacity="0.7"/>
          <stop offset="100%" stopColor="#800000" stopOpacity="0"/>
        </radialGradient>
        <radialGradient id="hiGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%"   stopColor="#ff9940" stopOpacity="0.7"/>
          <stop offset="100%" stopColor="#ff6020" stopOpacity="0"/>
        </radialGradient>
      </defs>
      {/* Coal glow */}
      <circle cx="50" cy="24" r="18" fill="url(#hiGlow)"/>
      {/* Bowl */}
      <ellipse cx="50" cy="28" rx="13" ry="5.5" fill="#6b4a10"/>
      <ellipse cx="50" cy="26" rx="10" ry="4"   fill="url(#hiCoal)"/>
      <ellipse cx="50" cy="24" rx="6"  ry="2.5" fill="#ff9040" opacity="0.85"/>
      {/* Upper neck */}
      <path d="M44 28 Q43 36 44 44 Q46 48 50 48 Q54 48 56 44 Q57 36 56 28 Z" fill="url(#hiStem)"/>
      {/* Vase body */}
      <path d="M36 80 Q28 72 30 60 Q32 50 44 48 L56 48 Q68 50 70 60 Q72 72 64 80 Q58 90 50 92 Q42 90 36 80 Z" fill="url(#hiVase)"/>
      {/* Highlight */}
      <path d="M40 58 Q38 66 40 74 Q43 82 48 86" stroke="rgba(255,240,160,0.5)" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
      {/* Waist */}
      <rect x="44" y="92" width="12" height="6" rx="3" fill="#c9a227"/>
      {/* Lower stem */}
      <rect x="47" y="98" width="6" height="30" fill="url(#hiStem)"/>
      {/* Base */}
      <ellipse cx="50" cy="130" rx="22" ry="7" fill="#c9a227" opacity="0.8"/>
      <path d="M30 130 Q28 142 32 148 Q38 155 50 156 Q62 155 68 148 Q72 142 70 130 Z" fill="url(#hiVase)"/>
      <ellipse cx="50" cy="156" rx="20" ry="6" fill="#c9a227" opacity="0.7"/>
      {/* Left hose */}
      <path d="M36 72 Q18 74 10 86 Q4 96 8 108" stroke="#c9a227" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.75"/>
      <circle cx="8" cy="108" r="4" fill="#c9a227" opacity="0.7"/>
      {/* Right hose */}
      <path d="M64 72 Q82 74 90 86 Q96 96 92 108" stroke="#c9a227" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.75"/>
      <circle cx="92" cy="108" r="4" fill="#c9a227" opacity="0.7"/>
    </svg>
  );
}
