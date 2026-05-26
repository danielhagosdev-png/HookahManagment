// Cloud 9 Hookah Lounge — public welcome / landing page
// Route: /welcome  (standalone, no layout wrapper)

import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import SmokeParticles from '../components/SmokeParticles.jsx';
import LanguageSwitcher from '../components/LanguageSwitcher.jsx';

const DEFAULT_INFO = {
  lounge_name: 'Cloud 9 Hookah Lounge',
  address:     '123 Example St, Ottawa, ON',
  phone:       '(613) 555-0100',
  hours:       'Open daily 11 AM – 2 AM',
};

// All images from Unsplash (free license). If a URL ever stops resolving the
// gradient backdrop underneath keeps the section looking great.
const IMG = {
  hero:   'https://images.unsplash.com/photo-1572731973537-e51c1a87fa19?auto=format&fit=crop&w=1800&q=70',

  day:    'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1000&q=70',
  night:  'https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=1000&q=70',
  patio:  'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1800&q=70',
  chess:  'https://images.unsplash.com/photo-1528819622765-d6bcf132f793?auto=format&fit=crop&w=600&q=70',
  cards:  'https://images.unsplash.com/photo-1541278107931-e006523892df?auto=format&fit=crop&w=600&q=70',
  dice:   'https://images.unsplash.com/photo-1611996575749-79a3a250f948?auto=format&fit=crop&w=600&q=70',
  ludo:   'https://images.unsplash.com/photo-1606503153255-59d8b8b82176?auto=format&fit=crop&w=600&q=70',
};

// Inline SVG hookah — zero network dependency, always renders, gold theme.
function HookahIcon({ size = 72, className = '', style = {} }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ display: 'inline-block', ...style }}
      aria-label="hookah"
    >
      <defs>
        <linearGradient id="hkVase" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%"   stopColor="#c9a227" stopOpacity="0.9" />
          <stop offset="50%"  stopColor="#f0d060" stopOpacity="1"   />
          <stop offset="100%" stopColor="#a07010" stopOpacity="0.85"/>
        </linearGradient>
        <linearGradient id="hkStem" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%"   stopColor="#8a6a10" />
          <stop offset="50%"  stopColor="#f0d060" />
          <stop offset="100%" stopColor="#8a6a10" />
        </linearGradient>
        <radialGradient id="hkCoal" cx="50%" cy="50%" r="50%">
          <stop offset="0%"   stopColor="#ff6020" stopOpacity="0.95" />
          <stop offset="60%"  stopColor="#c94010" stopOpacity="0.7"  />
          <stop offset="100%" stopColor="#800000" stopOpacity="0"    />
        </radialGradient>
        <radialGradient id="hkGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%"   stopColor="#ff9940" stopOpacity="0.6"  />
          <stop offset="100%" stopColor="#ff6020" stopOpacity="0"    />
        </radialGradient>
      </defs>

      {/* ── Coal glow halo ── */}
      <circle cx="50" cy="24" r="18" fill="url(#hkGlow)" />

      {/* ── Coal bowl ── */}
      <ellipse cx="50" cy="28" rx="13" ry="5.5" fill="#6b4a10" />
      <ellipse cx="50" cy="26" rx="10" ry="4"   fill="url(#hkCoal)" />
      <ellipse cx="50" cy="24" rx="6"  ry="2.5" fill="#ff9040" opacity="0.85" />

      {/* ── Upper neck ── */}
      <path d="M44 28 Q43 36 44 44 Q46 48 50 48 Q54 48 56 44 Q57 36 56 28 Z"
            fill="url(#hkStem)" />

      {/* ── Main chamber / vase body ── */}
      <path d="M36 80 Q28 72 30 60 Q32 50 44 48 L56 48 Q68 50 70 60 Q72 72 64 80 Q58 90 50 92 Q42 90 36 80 Z"
            fill="url(#hkVase)" />

      {/* ── Vase highlight ── */}
      <path d="M40 58 Q38 66 40 74 Q43 82 48 86"
            stroke="rgba(255,240,160,0.5)" strokeWidth="2.5" strokeLinecap="round" fill="none" />

      {/* ── Waist ring ── */}
      <rect x="44" y="92" width="12" height="6" rx="3" fill="#c9a227" />

      {/* ── Lower stem ── */}
      <rect x="47" y="98" width="6" height="30" fill="url(#hkStem)" />

      {/* ── Base plate ── */}
      <ellipse cx="50" cy="130" rx="22" ry="7" fill="#c9a227" opacity="0.8" />
      <ellipse cx="50" cy="128" rx="18" ry="5" fill="#f0d060" opacity="0.5" />

      {/* ── Base foot ── */}
      <path d="M30 130 Q28 142 32 148 Q38 155 50 156 Q62 155 68 148 Q72 142 70 130 Z"
            fill="url(#hkVase)" />

      {/* ── Base rim ── */}
      <ellipse cx="50" cy="156" rx="20" ry="6" fill="#c9a227" opacity="0.7" />

      {/* ── Left hose ── */}
      <path d="M36 72 Q18 74 10 86 Q4 96 8 108"
            stroke="#c9a227" strokeWidth="3.5" strokeLinecap="round"
            fill="none" opacity="0.75" />
      <circle cx="8" cy="108" r="4" fill="#c9a227" opacity="0.7" />

      {/* ── Right hose ── */}
      <path d="M64 72 Q82 74 90 86 Q96 96 92 108"
            stroke="#c9a227" strokeWidth="3.5" strokeLinecap="round"
            fill="none" opacity="0.75" />
      <circle cx="92" cy="108" r="4" fill="#c9a227" opacity="0.7" />
    </svg>
  );
}

const LEAGUES = [
  { flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', name: 'Premier League',    color: '#3d195b' },
  { flag: '🇮🇹',  name: 'Serie A',           color: '#1a4a7a' },
  { flag: '🇪🇸',  name: 'La Liga',            color: '#ee3124' },
  { flag: '🇫🇷',  name: 'Ligue 1',            color: '#091c3e' },
  { flag: '⭐',   name: 'Champions League',   color: '#00387b' },
  { flag: '🇩🇪',  name: 'Bundesliga',         color: '#d20515' },
  { flag: '🚴',   name: 'Cycling',            color: '#1a5276' },
  { flag: '🏆',   name: 'World Cup',          color: '#1a6b2e' },
];

// AMENITIES and GAMES are now driven by translations — see t('welcome.amenities') / t('welcome.games', { returnObjects: true })

// ── Lazy-loading image wrapper ────────────────────────────────────────────────
function LazyImg({ src, alt, className, style }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={`relative overflow-hidden ${className || ''}`} style={style}>
      {!loaded && (
        <div className="absolute inset-0 bg-stone-800 animate-pulse" />
      )}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        className={`w-full h-full object-cover transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
}

// ── WiFi modal ────────────────────────────────────────────────────────────────
function WifiModal({ onClose }) {
  const { t } = useTranslation();
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(6px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-3xl p-7 text-center"
        style={{
          background: 'linear-gradient(135deg, rgba(30,27,20,0.98) 0%, rgba(20,17,10,0.98) 100%)',
          border: '1px solid rgba(201,162,39,0.35)',
          boxShadow: '0 0 60px rgba(201,162,39,0.12)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-5xl mb-4">📶</div>
        <h3 className="text-xl font-bold text-amber-400 mb-1">{t('welcome.wifi_title')}</h3>
        <p className="text-stone-400 text-sm mb-5">{t('welcome.wifi_desc')}</p>
        <div className="bg-stone-900 rounded-xl px-5 py-3 mb-2">
          <div className="text-xs text-stone-500 uppercase tracking-widest mb-1">{t('welcome.wifi_network')}</div>
          <div className="text-amber-400 font-bold text-lg">Lounge-Guest</div>
        </div>
        <p className="text-stone-600 text-xs mb-5">{t('welcome.wifi_password_note')}</p>
        <button onClick={onClose} className="w-full py-3 rounded-xl font-bold text-stone-900"
          style={{ background: 'linear-gradient(135deg, #c9a227, #f0d060)' }}>
          {t('welcome.got_it')}
        </button>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function Welcome() {
  const { t, i18n } = useTranslation();
  const [info,       setInfo]       = useState(DEFAULT_INFO);
  const [wifiOpen,   setWifiOpen]   = useState(false);
  const [videoError, setVideoError] = useState(false);
  const videoRef = useRef(null);

  const amenities = t('welcome.amenities', { returnObjects: true }) || [];
  const games     = t('welcome.games',     { returnObjects: true }) || [];
  const gameImgs  = [IMG.chess, IMG.cards, IMG.ludo, IMG.dice];
  const dayItems  = t('welcome.day_items',   { returnObjects: true }) || [];
  const nightItems= t('welcome.night_items', { returnObjects: true }) || [];
  const reviews   = t('welcome.reviews',     { returnObjects: true }) || [];

  useEffect(() => {
    fetch('/api/public/lounge-info')
      .then((r) => r.ok ? r.json() : null)
      .then((d) => d && setInfo((prev) => ({ ...prev, ...d })))
      .catch(() => {});
  }, []);

  // Defer video load until after mount — don't block initial paint.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.play().catch(() => setVideoError(true));
  }, []);

  return (
    <div className="min-h-screen text-stone-100 overflow-x-hidden" style={{ background: '#0d0d0d', fontFamily: "'Inter', sans-serif" }}>
      {/* Canvas particles — fixed, full-page, pointer-events:none, z-index:3 */}
      <SmokeParticles />

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Inter:wght@300;400;500;600;700;800;900&display=swap');
        .font-playfair { font-family: 'Playfair Display', serif; }
        @keyframes drift {
          0%   { transform: translateY(0) translateX(0); opacity: 0; }
          10%  { opacity: 0.14; }
          90%  { opacity: 0.06; }
          100% { transform: translateY(-80vh) translateX(20px); opacity: 0; }
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(30px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes scrollLeagues {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        @keyframes pulse-ring {
          0%   { transform: scale(1);    opacity: 0.6; }
          100% { transform: scale(1.7);  opacity: 0; }
        }
        .smoke-wisp {
          position: absolute;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(201,162,39,0.18) 0%, transparent 70%);
          animation: drift linear infinite;
          pointer-events: none;
        }
        .fade-up   { animation: fadeUp 0.8s ease both; }
        .fade-up-1 { animation: fadeUp 0.8s 0.15s ease both; }
        .fade-up-2 { animation: fadeUp 0.8s 0.3s  ease both; }
        .fade-up-3 { animation: fadeUp 0.8s 0.45s ease both; }
        .league-scroll { animation: scrollLeagues 32s linear infinite; }
        @keyframes ambientShift {
          0%   { opacity: 0.6; transform: scale(1);    }
          50%  { opacity: 0.9; transform: scale(1.04); }
          100% { opacity: 0.6; transform: scale(1);    }
        }
        .gold-text {
          background: linear-gradient(135deg, #c9a227 0%, #f0d060 45%, #c9a227 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        .glass-btn {
          background: rgba(255,255,255,0.06);
          border: 1px solid rgba(255,255,255,0.15);
          backdrop-filter: blur(10px);
        }
        .glass-btn:hover {
          border-color: rgba(201,162,39,0.6);
          color: #f0d060;
        }
        @media (max-width: 768px) {
          .hide-mobile { display: none !important; }
        }
      `}</style>

      {/* ── HERO ─────────────────────────────────────────────────────────────── */}
      <section className="relative min-h-screen flex flex-col items-center justify-center text-center overflow-hidden">

        {/* ── Layer 0: static image fallback (always present underneath) ── */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url('${IMG.hero}')`, zIndex: 0 }}
        />

        {/* ── Layer 0b: animated gradient — cinematic even without video ── */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute', inset: 0, zIndex: 1,
            background: 'radial-gradient(ellipse at 30% 80%, rgba(80,50,10,0.55) 0%, transparent 55%), radial-gradient(ellipse at 70% 20%, rgba(40,25,5,0.4) 0%, transparent 50%)',
            animation: 'ambientShift 12s ease-in-out infinite alternate',
          }}
        />

        {/* ── Layer 1: looping smoke video (multiple sources for reliability) ── */}
        <video
          ref={videoRef}
          autoPlay
          muted
          loop
          playsInline
          preload="none"
          onError={() => setVideoError(true)}
          aria-hidden="true"
          style={{
            position:  'absolute',
            inset:     0,
            width:     '100%',
            height:    '100%',
            objectFit: 'cover',
            zIndex:    2,
            opacity:   0.55,
            display:   videoError ? 'none' : 'block',
          }}
        >
          {/* Pexels free-license smoke / atmospheric clips */}
          <source src="https://videos.pexels.com/video-files/3571264/3571264-uhd_2560_1440_25fps.mp4" type="video/mp4" />
          <source src="https://videos.pexels.com/video-files/856973/856973-hd_1920_1080_25fps.mp4"   type="video/mp4" />
        </video>

        {/* Dark overlay (z-index 3) — keeps text legible over video */}
        <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, rgba(13,13,13,0.68) 0%, rgba(13,13,13,0.82) 60%, #0d0d0d 100%)', zIndex: 3 }} />
        {/* Gold ambient glow (z-index 3) */}
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 65%, rgba(201,162,39,0.12) 0%, transparent 65%)', zIndex: 3 }} />

        {/* CSS smoke wisps (z-index 3) */}
        {[
          { left: '12%', w: 70,  h: 110, delay: '0s',   dur: '13s' },
          { left: '28%', w: 45,  h:  75, delay: '3.5s', dur: '17s' },
          { left: '50%', w: 95,  h: 150, delay: '1s',   dur: '15s' },
          { left: '72%', w: 55,  h:  95, delay: '5s',   dur: '19s' },
          { left: '88%', w: 38,  h:  65, delay: '2.5s', dur: '12s' },
        ].map((w, i) => (
          <div key={i} className="smoke-wisp" style={{ left: w.left, bottom: '4%', width: w.w, height: w.h, animationDelay: w.delay, animationDuration: w.dur, zIndex: 3 }} />
        ))}

        {/* Top nav (z-index 10) */}
        <nav className="absolute top-0 left-0 right-0 flex items-center justify-between px-6 py-5 z-10">
          <div className="text-amber-400 font-bold tracking-widest text-sm uppercase">Bab el Hara</div>
          <div className="flex gap-5 text-sm text-stone-300 items-center">
            <LanguageSwitcher />
            <button onClick={() => setWifiOpen(true)} className="hover:text-amber-400 transition-colors">📶 WiFi</button>
            <a href={`tel:${info.phone}`} className="hover:text-amber-400 transition-colors hide-mobile">{info.phone}</a>
            <Link to="/loyalty" className="hover:text-amber-400 transition-colors">{t('nav.loyalty')}</Link>
          </div>
        </nav>

        {/* Hero content */}
        <div className="relative z-10 max-w-3xl mx-auto px-4">
          {/* Real hookah photo centrepiece */}
          <div className="fade-up flex justify-center mb-8">
            <div className="relative">
              <div style={{
                position: 'absolute', inset: '-25%', borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(201,162,39,0.4) 0%, transparent 70%)',
                filter: 'blur(22px)',
              }} />
              <img
                src="/hookah.jpg"
                alt="Premium hookahs at Cloud 9"
                width={190}
                height={190}
                style={{
                  objectFit:    'cover',
                  borderRadius: '50%',
                  border:       '2px solid rgba(201,162,39,0.55)',
                  boxShadow:    '0 0 55px rgba(201,162,39,0.35), 0 20px 60px rgba(0,0,0,0.7)',
                  position:     'relative',
                }}
              />
            </div>
          </div>
          <div className="fade-up text-amber-400/70 text-xs uppercase tracking-[0.45em] mb-5">
            Ottawa · Bank Street · Alcohol-Free
          </div>
          <h1 className="fade-up-1 font-playfair text-5xl sm:text-7xl font-black leading-tight mb-5">
            <span className="gold-text">{info.lounge_name}</span>
          </h1>
          <p className="fade-up-2 text-stone-300 text-lg sm:text-xl leading-relaxed max-w-2xl mx-auto mb-10">
            {t('welcome.hero_sub')}<br className="hidden sm:block" />
            <span className="text-stone-400">{t('welcome.hero_sub2')}</span>
          </p>
          <div className="fade-up-3 flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to="/order"
              className="px-9 py-4 rounded-full font-bold text-stone-900 text-base transition-all hover:scale-105"
              style={{ background: 'linear-gradient(135deg, #c9a227, #f0d060)', boxShadow: '0 8px 32px rgba(201,162,39,0.3)' }}
            >
              <span className="inline-flex items-center gap-2"><HookahIcon size={22} />{t('welcome.at_lounge')}</span>
            </Link>
            <Link
              to="/menu"
              className="glass-btn px-9 py-4 rounded-full font-semibold text-stone-100 text-base transition-all hover:scale-105"
            >
              📱 {t('welcome.on_way')}
            </Link>
          </div>
          <p className="mt-7 text-stone-600 text-sm">{info.hours} &nbsp;·&nbsp; {t('welcome.walk_ins')}</p>
        </div>

        {/* Scroll hint */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-stone-600 text-xs flex flex-col items-center gap-1.5 animate-bounce">
          <span>scroll</span>
          <span className="text-base">↓</span>
        </div>
      </section>

      {/* ── DAY vs NIGHT ─────────────────────────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-4 py-24">
        <div className="text-center mb-14">
          <div className="text-amber-400/60 text-xs uppercase tracking-[0.35em] mb-3">{t('welcome.experience_label')}</div>
          <h2 className="font-playfair text-4xl sm:text-5xl font-black text-stone-100">{t('welcome.two_exp')}</h2>
        </div>
        <div className="grid md:grid-cols-2 gap-6">
          {/* ☀️ Day */}
          <div className="relative rounded-3xl overflow-hidden border border-stone-800 group">
            <LazyImg src={IMG.day} alt="Daytime lounge" className="h-64" />
            <div className="absolute inset-x-0 top-0 h-64" style={{ background: 'linear-gradient(to bottom, rgba(13,13,13,0.2), rgba(13,13,13,0.85))' }} />
            <div className="absolute top-5 left-6 text-4xl">☀️</div>
            <div className="absolute top-5 right-6 bg-amber-500/20 border border-amber-500/40 rounded-full px-3 py-1 text-amber-400 text-xs font-semibold">
              11 AM – 6 PM
            </div>
            <div className="bg-gradient-to-br from-[#141208] to-[#0d0d0d] p-7 border-t border-stone-800/60">
              <h3 className="font-playfair text-2xl font-bold text-stone-100 mb-4">{t('welcome.day_title')}</h3>
              <ul className="space-y-2.5 text-stone-300 text-sm">
                {['📖','📶','🔇','☕','💨'].map((e, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="shrink-0">{e}</span>
                    <span className="text-stone-400">{dayItems[i] || ''}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* 🌙 Night */}
          <div className="relative rounded-3xl overflow-hidden border border-stone-800 group">
            <LazyImg src={IMG.night} alt="Evening lounge atmosphere" className="h-64" />
            <div className="absolute inset-x-0 top-0 h-64" style={{ background: 'linear-gradient(to bottom, rgba(13,13,13,0.15), rgba(13,13,13,0.82))' }} />
            <div className="absolute top-5 left-6 text-4xl">🌙</div>
            <div className="absolute top-5 right-6 bg-indigo-500/20 border border-indigo-500/40 rounded-full px-3 py-1 text-indigo-300 text-xs font-semibold">
              6 PM – 2 AM
            </div>
            <div className="bg-gradient-to-br from-[#0a0a14] to-[#0d0d0d] p-7 border-t border-stone-800/60">
              <h3 className="font-playfair text-2xl font-bold text-stone-100 mb-4">{t('welcome.night_title')}</h3>
              <ul className="space-y-2.5 text-stone-300 text-sm">
                {['📺','🎵','🎲','🌟','🍹'].map((e, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="shrink-0">{e}</span>
                    <span className="text-stone-400">{nightItems[i] || ''}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ── SPORTS & ENTERTAINMENT ───────────────────────────────────────────── */}
      <section className="overflow-hidden py-20" style={{ background: '#080808', borderTop: '1px solid #1a1a1a', borderBottom: '1px solid #1a1a1a' }}>
        <div className="max-w-4xl mx-auto px-4 text-center mb-12">
          <div className="text-amber-400/60 text-xs uppercase tracking-[0.35em] mb-3">{t('welcome.sports_label')}</div>
          <h2 className="font-playfair text-4xl sm:text-5xl font-black mb-4">📺 {t('welcome.sports_title')}</h2>
          <p className="text-stone-400 max-w-xl mx-auto leading-relaxed">{t('welcome.sports_desc')}</p>
        </div>

        {/* Scrolling league badges */}
        <div className="relative overflow-hidden py-5">
          <div className="flex league-scroll gap-0" style={{ width: 'max-content' }}>
            {[...LEAGUES, ...LEAGUES].map((l, i) => (
              <div
                key={i}
                className="flex items-center gap-3 px-7 border-r border-stone-800/60"
                style={{ borderRight: '1px solid rgba(255,255,255,0.06)' }}
              >
                <span className="text-3xl">{l.flag}</span>
                <span className="text-stone-300 font-semibold whitespace-nowrap text-sm">{l.name}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="max-w-sm mx-auto text-center mt-10 px-4">
          <div
            className="rounded-2xl px-6 py-5"
            style={{ background: 'rgba(201,162,39,0.06)', border: '1px solid rgba(201,162,39,0.2)' }}
          >
            <div className="text-sm text-stone-400 mb-2">📅 {t('welcome.todays_schedule')}</div>
            <p className="text-stone-500 text-sm mb-3">{t('welcome.check_socials')}</p>
            <a href={`tel:${info.phone}`} className="text-amber-400 font-bold hover:underline text-sm">
              {info.phone}
            </a>
          </div>
        </div>
      </section>

      {/* ── GAMES MOSAIC ─────────────────────────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-4 py-24">
        <div className="text-center mb-14">
          <div className="text-amber-400/60 text-xs uppercase tracking-[0.35em] mb-3">{t('welcome.games_label')}</div>
          <h2 className="font-playfair text-4xl sm:text-5xl font-black">🎲 {t('welcome.games_title')}</h2>
          <p className="text-stone-400 mt-4 max-w-xl mx-auto">{t('welcome.games_desc')}</p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {games.map((g, i) => (
            <div key={i} className="relative rounded-2xl overflow-hidden border border-stone-800 group hover:border-amber-500/40 transition-colors cursor-default">
              <LazyImg src={gameImgs[i]} alt={g.name} className="h-40 group-hover:scale-105 transition-transform duration-700" />
              <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-stone-950/95 via-stone-950/50 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-4">
                <div className="text-2xl mb-0.5">{g.emoji}</div>
                <div className="font-bold text-stone-100 text-sm">{g.name}</div>
                <div className="text-stone-500 text-xs mt-0.5">{g.desc}</div>
              </div>
            </div>
          ))}
        </div>
        <p className="text-center text-stone-600 text-sm mt-8">{t('welcome.games_more')}</p>
      </section>

      {/* ── OUTDOOR PATIO ────────────────────────────────────────────────────── */}
      <section className="relative h-[480px] sm:h-[560px] overflow-hidden">
        <LazyImg src={IMG.patio} alt="Outdoor patio with fire pits" className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, rgba(13,13,13,0.3) 0%, rgba(13,13,13,0.65) 50%, rgba(13,13,13,0.92) 100%)' }} />

        {/* Gold ambient */}
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 80%, rgba(201,162,39,0.15) 0%, transparent 60%)' }} />

        <div className="absolute inset-0 flex items-end pb-14 sm:pb-20 justify-center text-center px-4">
          <div className="max-w-2xl">
            <div className="text-5xl mb-4">🔥</div>
            <h2 className="font-playfair text-3xl sm:text-5xl font-black text-stone-100 mb-4 leading-tight">
              {t('welcome.patio_title')}
            </h2>
            <p className="text-stone-300 text-lg leading-relaxed max-w-xl mx-auto mb-7">
              {t('welcome.patio_desc')}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <a href={`tel:${info.phone}`} className="px-7 py-3.5 rounded-full font-bold text-stone-900 text-sm"
                style={{ background: 'linear-gradient(135deg, #c9a227, #f0d060)' }}>
                📞 {t('welcome.patio_reserve')}
              </a>
              <div className="glass-btn px-7 py-3.5 rounded-full text-stone-300 text-sm font-semibold">
                🌿 {t('welcome.patio_seasonal')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── AMENITIES GRID ───────────────────────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-4 py-24">
        <div className="text-center mb-14">
          <div className="text-amber-400/60 text-xs uppercase tracking-[0.35em] mb-3">{t('welcome.amenities_label')}</div>
          <h2 className="font-playfair text-4xl sm:text-5xl font-black">{t('welcome.amenities_title')}</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {amenities.map((a, i) => (
            <div key={i} className="rounded-2xl p-5 border border-stone-800 hover:border-amber-500/40 transition-all group cursor-default"
              style={{ background: 'rgba(255,255,255,0.02)' }}>
              <div className="text-3xl mb-3 group-hover:scale-110 transition-transform inline-block">{a.icon}</div>
              <h3 className="font-semibold text-stone-100 mb-1.5 text-sm">{a.title}</h3>
              <p className="text-stone-500 text-xs leading-relaxed">{a.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── SOCIAL PROOF ─────────────────────────────────────────────────────── */}
      <section style={{ background: '#080808', borderTop: '1px solid #1a1a1a', borderBottom: '1px solid #1a1a1a' }} className="py-16">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-10">
            <div className="text-amber-400/60 text-xs uppercase tracking-[0.35em] mb-3">{t('welcome.reviews_label')}</div>
            <div className="font-playfair text-3xl text-stone-100">
              4.1 ★ &nbsp;<span className="text-stone-500 text-base font-sans">{t('welcome.reviews_rating')}</span>
            </div>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            {reviews.map((r, i) => (
              <figure key={i} className="rounded-2xl p-5 border border-stone-800 bg-stone-900/30">
                <div className="text-amber-400 text-sm mb-2">★★★★★</div>
                <blockquote className="text-stone-300 text-sm leading-relaxed">"{r.text}"</blockquote>
                <figcaption className="text-xs text-stone-600 mt-3">— {r.author}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden py-28 px-4">
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 50%, rgba(201,162,39,0.08) 0%, transparent 70%)' }} />
        <div className="relative max-w-2xl mx-auto text-center">
          <div className="mb-6 flex justify-center">
            <img
              src="/hookah.jpg"
              alt="hookah"
              width={100} height={100}
              style={{ objectFit: 'cover', borderRadius: '50%', border: '2px solid rgba(201,162,39,0.5)', boxShadow: '0 0 30px rgba(201,162,39,0.3)' }}
            />
          </div>
          <h2 className="font-playfair text-4xl sm:text-5xl font-black mb-4">
            {t('welcome.cta_title')}
          </h2>
          <p className="text-stone-400 mb-2">{info.address}</p>
          <p className="text-stone-500 text-sm mb-10">{info.hours} &nbsp;·&nbsp; Walk-ins welcome</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to="/order"
              className="px-9 py-4 rounded-full font-bold text-stone-900 text-base transition-all hover:scale-105"
              style={{ background: 'linear-gradient(135deg, #c9a227, #f0d060)', boxShadow: '0 8px 32px rgba(201,162,39,0.25)' }}
            >
              <span className="inline-flex items-center gap-2"><HookahIcon size={22} />{t('welcome.at_lounge')}</span>
            </Link>
            <Link to="/menu" className="glass-btn px-9 py-4 rounded-full font-semibold text-stone-100 text-base transition-all hover:scale-105">
              📋 {t('welcome.preorder')}
            </Link>
          </div>
        </div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────────────────────── */}
      <footer style={{ background: '#080808', borderTop: '1px solid #1a1a1a' }} className="py-12">
        <div className="max-w-6xl mx-auto px-4 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm text-stone-500">
          <div>
            <div className="text-amber-400 font-bold text-base mb-2">{info.lounge_name}</div>
            <div>{info.address}</div>
            <a href={`tel:${info.phone}`} className="hover:text-amber-400 transition-colors block mt-1">{info.phone}</a>
            <div className="mt-1 text-stone-600">{info.hours}</div>
          </div>
          <div className="text-center">
            <div className="text-stone-400 font-semibold mb-3">{t('welcome.follow_us')}</div>
            <div className="flex justify-center gap-5">
              <a href="#" className="hover:text-amber-400 transition-colors text-2xl" aria-label="Instagram">📸</a>
              <a href="#" className="hover:text-amber-400 transition-colors text-2xl" aria-label="Facebook">👍</a>
              <a href="#" className="hover:text-amber-400 transition-colors text-2xl" aria-label="TikTok">🎵</a>
            </div>
          </div>
          <div className="md:text-right">
            <div className="text-stone-400 font-semibold mb-2">{t('welcome.quick_links')}</div>
            <div className="space-y-1">
              <Link to="/menu"    className="block hover:text-amber-400 transition-colors">{t('welcome.view_menu')}</Link>
              <Link to="/order"   className="block hover:text-amber-400 transition-colors">{t('welcome.order_at_table')}</Link>
              <Link to="/loyalty" className="block hover:text-amber-400 transition-colors">{t('welcome.loyalty_points')}</Link>
              <Link to="/login"   className="block hover:text-stone-400 transition-colors text-stone-700 text-xs mt-2">{t('welcome.staff_signin')}</Link>
            </div>
          </div>
        </div>
        <div className="max-w-6xl mx-auto px-4 pt-8 mt-8 border-t border-stone-900 text-xs text-stone-700 flex flex-col sm:flex-row justify-between gap-2">
          <span>© {new Date().getFullYear()} {info.lounge_name}. {t('welcome.rights')}</span>
          <span>{t('welcome.tax_note')}</span>
        </div>
      </footer>

      {/* ── MOBILE STICKY NAV ────────────────────────────────────────────────── */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex"
        style={{
          background: 'rgba(13,13,13,0.97)',
          backdropFilter: 'blur(16px)',
          borderTop: '1px solid rgba(201,162,39,0.2)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        {[
          { to: '/welcome', label: t('nav.home'),  icon: '🏠' },
          { to: '/menu',    label: t('nav.menu'),  icon: '📋' },
          { to: '/order',   label: t('nav.order'), icon: '💨' },
          { to: '/call',    label: t('menu.call_waiter'), icon: '🔔' },
        ].map(({ to, label, icon }) => (
          <Link
            key={to}
            to={to}
            className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-semibold text-stone-500 hover:text-stone-300 transition-colors"
          >
            <span className="text-lg leading-none">{icon}</span>
            <span>{label}</span>
          </Link>
        ))}
        <button
          onClick={() => setWifiOpen(true)}
          className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-semibold text-stone-500 hover:text-stone-300 transition-colors"
        >
          <span className="text-lg leading-none">📶</span>
          <span>WiFi</span>
        </button>
      </nav>

      {/* Bottom padding so sticky nav doesn't cover content on mobile */}
      <div className="h-20 md:hidden" />

      {/* WiFi modal */}
      {wifiOpen && <WifiModal onClose={() => setWifiOpen(false)} />}
    </div>
  );
}
