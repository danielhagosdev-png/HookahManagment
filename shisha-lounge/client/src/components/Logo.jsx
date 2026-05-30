/**
 * Bab el Hara — SVG logomark
 * Hookah silhouette + wordmark in one self-contained SVG.
 * Uses inline gradients so it renders correctly anywhere (sidebar, header, etc.)
 */
export default function Logo({ width = 180, className = '', style = {} }) {
  // Keep aspect ratio: design canvas is 200 × 60
  const height = Math.round(width * 60 / 200);

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 200 60"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={style}
      aria-label="Bab el Hara"
      role="img"
    >
      <defs>
        {/* Hookah gradients */}
        <linearGradient id="lgVase" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%"   stopColor="#c9a227" stopOpacity="0.95"/>
          <stop offset="45%"  stopColor="#f0d060"/>
          <stop offset="100%" stopColor="#a07010" stopOpacity="0.9"/>
        </linearGradient>
        <linearGradient id="lgStem" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%"   stopColor="#7a5c0e"/>
          <stop offset="50%"  stopColor="#f0d060"/>
          <stop offset="100%" stopColor="#7a5c0e"/>
        </linearGradient>
        <radialGradient id="lgCoal" cx="50%" cy="60%" r="50%">
          <stop offset="0%"   stopColor="#ff7830" stopOpacity="1"/>
          <stop offset="55%"  stopColor="#d94010" stopOpacity="0.75"/>
          <stop offset="100%" stopColor="#800000" stopOpacity="0"/>
        </radialGradient>
        <radialGradient id="lgEmber" cx="50%" cy="50%" r="50%">
          <stop offset="0%"   stopColor="#ffb040" stopOpacity="0.9"/>
          <stop offset="100%" stopColor="#ff6020" stopOpacity="0"/>
        </radialGradient>

        {/* Wordmark gradient */}
        <linearGradient id="lgWord" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor="#f0d060"/>
          <stop offset="60%"  stopColor="#c9a227"/>
          <stop offset="100%" stopColor="#a07010"/>
        </linearGradient>

        {/* Divider gradient */}
        <linearGradient id="lgDiv" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor="rgba(201,162,39,0)"/>
          <stop offset="35%"  stopColor="rgba(201,162,39,0.7)"/>
          <stop offset="65%"  stopColor="rgba(201,162,39,0.7)"/>
          <stop offset="100%" stopColor="rgba(201,162,39,0)"/>
        </linearGradient>

        {/* Subtle glow filter */}
        <filter id="lgGlow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.5" result="blur"/>
          <feMerge>
            <feMergeNode in="blur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>

      {/* ── Hookah silhouette (viewBox mapped into ~0–38 x of 60h canvas) ── */}
      {/* Scale: original viewBox 100×180 → target ~28w × 52h, offset x=5 y=4 */}
      <g transform="translate(4, 3) scale(0.275)" filter="url(#lgGlow)">
        {/* Ember glow above coal */}
        <circle cx="50" cy="18" r="20" fill="url(#lgEmber)"/>
        {/* Bowl rim */}
        <ellipse cx="50" cy="28" rx="14" ry="5.5" fill="#6b4a10"/>
        {/* Glowing coal */}
        <ellipse cx="50" cy="25" rx="11" ry="4.5" fill="url(#lgCoal)"/>
        <ellipse cx="50" cy="23" rx="6"  ry="2.5" fill="#ffb040" opacity="0.9"/>
        {/* Upper neck */}
        <path d="M44 28 Q43 36 44 44 Q46 48 50 48 Q54 48 56 44 Q57 36 56 28 Z"
              fill="url(#lgStem)"/>
        {/* Vase body */}
        <path d="M36 80 Q28 72 30 60 Q32 50 44 48 L56 48 Q68 50 70 60 Q72 72 64 80 Q58 90 50 92 Q42 90 36 80 Z"
              fill="url(#lgVase)"/>
        {/* Vase highlight */}
        <path d="M40 58 Q38 67 41 76 Q44 83 48 87"
              stroke="rgba(255,240,160,0.45)" strokeWidth="3" strokeLinecap="round" fill="none"/>
        {/* Waist ring */}
        <rect x="43" y="92" width="14" height="6" rx="3" fill="#c9a227"/>
        {/* Lower stem */}
        <rect x="47" y="98" width="6" height="28" fill="url(#lgStem)"/>
        {/* Base platform */}
        <ellipse cx="50" cy="128" rx="24" ry="7.5" fill="#c9a227" opacity="0.85"/>
        <ellipse cx="50" cy="126" rx="20" ry="5.5" fill="#f0d060" opacity="0.4"/>
        {/* Flask */}
        <path d="M30 128 Q27 142 32 150 Q39 158 50 159 Q61 158 68 150 Q73 142 70 128 Z"
              fill="url(#lgVase)"/>
        <ellipse cx="50" cy="159" rx="21" ry="6" fill="#c9a227" opacity="0.7"/>
        {/* Left hose */}
        <path d="M36 72 Q18 74 10 87 Q4 98 8 110"
              stroke="url(#lgStem)" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.8"/>
        <circle cx="8" cy="110" r="4.5" fill="#c9a227" opacity="0.75"/>
        {/* Right hose */}
        <path d="M64 72 Q82 74 90 87 Q96 98 92 110"
              stroke="url(#lgStem)" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.8"/>
        <circle cx="92" cy="110" r="4.5" fill="#c9a227" opacity="0.75"/>
      </g>

      {/* ── Vertical divider ── */}
      <rect x="44" y="8" width="1" height="44" fill="url(#lgDiv)" rx="0.5"/>

      {/* ── Wordmark ── */}
      {/* Main title */}
      <text
        x="52"
        y="28"
        fontFamily="'Cormorant Garamond', 'Georgia', serif"
        fontSize="20"
        fontWeight="600"
        letterSpacing="0.5"
        fill="url(#lgWord)"
      >
        Bab el Hara
      </text>

      {/* Decorative rule under title */}
      <line x1="52" y1="33" x2="152" y2="33"
            stroke="rgba(201,162,39,0.25)" strokeWidth="0.6"/>

      {/* Subtitle */}
      <text
        x="52"
        y="44"
        fontFamily="'Inter', 'ui-sans-serif', sans-serif"
        fontSize="7"
        fontWeight="500"
        letterSpacing="2.8"
        fill="rgba(148,130,100,0.85)"
        textDecoration="none"
      >
        MANAGEMENT
      </text>

      {/* Small ornamental diamonds flanking subtitle */}
      <polygon points="48,40 50,42 48,44 46,42"
               fill="rgba(201,162,39,0.35)" transform="scale(0.7) translate(18,18)"/>
    </svg>
  );
}
