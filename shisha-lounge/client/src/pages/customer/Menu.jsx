// Customer digital menu — /menu?table=X
// Visual upgrade: hero with table number, category thumbnails, WiFi glass card,
// floating Call Waiter FAB, sticky mobile bottom nav.

import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';

function money(cents) { return `$${(cents / 100).toFixed(2)}`; }

// ── Category config ───────────────────────────────────────────────────────────
// Full flavor image map — maintained in src/utils/flavorImg.js (shared with Order.jsx)
// Keys are matched case-insensitively against the item name.
// Order matters: more specific keys (e.g. 'double apple') before generic ones.
const FLAVOR_IMGS = {
  // ── Apples ──────────────────────────────────────────────────────────────
  'double apple':    'https://images.unsplash.com/photo-1567306226416-28f0efdc88ce?w=120&h=120&fit=crop&q=80',
  'two apples':      'https://images.unsplash.com/photo-1567306226416-28f0efdc88ce?w=120&h=120&fit=crop&q=80',
  apple:             'https://images.unsplash.com/photo-1567306226416-28f0efdc88ce?w=120&h=120&fit=crop&q=80',

  // ── Berries ──────────────────────────────────────────────────────────────
  blueberry:         'https://images.unsplash.com/photo-1498557850523-fd3d118b962e?w=120&h=120&fit=crop&q=80',
  strawberry:        'https://images.unsplash.com/photo-1464965911861-746a04b4bca6?w=120&h=120&fit=crop&q=80',
  raspberry:         'https://images.unsplash.com/photo-1577069861033-55d04cec4ef5?w=120&h=120&fit=crop&q=80',
  cherry:            'https://images.unsplash.com/photo-1528821128474-27f963b062bf?w=120&h=120&fit=crop&q=80',
  'black currant':   'https://images.unsplash.com/photo-1615484477778-ca3b77940c25?w=120&h=120&fit=crop&q=80',
  'grape with berry':'https://images.unsplash.com/photo-1537640538966-79f369143f8f?w=120&h=120&fit=crop&q=80',
  'grape with mint': 'https://images.unsplash.com/photo-1537640538966-79f369143f8f?w=120&h=120&fit=crop&q=80',
  grape:             'https://images.unsplash.com/photo-1537640538966-79f369143f8f?w=120&h=120&fit=crop&q=80',
  pomegranate:       'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?w=120&h=120&fit=crop&q=80',

  // ── Citrus ────────────────────────────────────────────────────────────────
  'lemon with mint': 'https://images.unsplash.com/photo-1587467512961-120760940315?w=120&h=120&fit=crop&q=80',
  lemon:             'https://images.unsplash.com/photo-1587467512961-120760940315?w=120&h=120&fit=crop&q=80',
  orange:            'https://images.unsplash.com/photo-1580052614034-c55d20bfee3b?w=120&h=120&fit=crop&q=80',
  grapefruit:        'https://images.unsplash.com/photo-1534958635057-15bde4a35c37?w=120&h=120&fit=crop&q=80',

  // ── Tropical ──────────────────────────────────────────────────────────────
  'watermelon & mint':'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=120&h=120&fit=crop&q=80',
  watermelon:        'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=120&h=120&fit=crop&q=80',
  mango:             'https://images.unsplash.com/photo-1553279768-865429fa0078?w=120&h=120&fit=crop&q=80',
  pineapple:         'https://images.unsplash.com/photo-1490885578174-acda8905c2c6?w=120&h=120&fit=crop&q=80',
  coconut:           'https://images.unsplash.com/photo-1559181567-c3190bded89d?w=120&h=120&fit=crop&q=80',
  'pineapple coconut':'https://images.unsplash.com/photo-1490885578174-acda8905c2c6?w=120&h=120&fit=crop&q=80',
  'mango tango':     'https://images.unsplash.com/photo-1553279768-865429fa0078?w=120&h=120&fit=crop&q=80',
  'dragon fruit':    'https://images.unsplash.com/photo-1527325678964-54921661f888?w=120&h=120&fit=crop&q=80',
  passionfruit:      'https://images.unsplash.com/photo-1604495772376-9657f0035ee8?w=120&h=120&fit=crop&q=80',
  passion:           'https://images.unsplash.com/photo-1604495772376-9657f0035ee8?w=120&h=120&fit=crop&q=80',
  kiwi:              'https://images.unsplash.com/photo-1585059895524-72359e06133a?w=120&h=120&fit=crop&q=80',
  cactus:            'https://images.unsplash.com/photo-1559181567-c3190bded89d?w=120&h=120&fit=crop&q=80',
  melon:             'https://images.unsplash.com/photo-1571575309-8f4cceabd5b1?w=120&h=120&fit=crop&q=80',
  guava:             'https://images.unsplash.com/photo-1536511132770-e5058c7e8c46?w=120&h=120&fit=crop&q=80',
  banana:            'https://images.unsplash.com/photo-1528825871115-3581a5387919?w=120&h=120&fit=crop&q=80',

  // ── Stone fruits ─────────────────────────────────────────────────────────
  'peach ice':       'https://images.unsplash.com/photo-1595743825637-cdafc8ad4173?w=120&h=120&fit=crop&q=80',
  peach:             'https://images.unsplash.com/photo-1595743825637-cdafc8ad4173?w=120&h=120&fit=crop&q=80',

  // ── Mint & Fresh ─────────────────────────────────────────────────────────
  'ice mint':        'https://images.unsplash.com/photo-1628556270448-4d4e4148e1b1?w=120&h=120&fit=crop&q=80',
  'mint mojito':     'https://images.unsplash.com/photo-1628556270448-4d4e4148e1b1?w=120&h=120&fit=crop&q=80',
  'gum with mint':   'https://images.unsplash.com/photo-1628556270448-4d4e4148e1b1?w=120&h=120&fit=crop&q=80',
  'blueberry with mint':'https://images.unsplash.com/photo-1498557850523-fd3d118b962e?w=120&h=120&fit=crop&q=80',
  spearmint:         'https://images.unsplash.com/photo-1628556270448-4d4e4148e1b1?w=120&h=120&fit=crop&q=80',
  peppermint:        'https://images.unsplash.com/photo-1628556270448-4d4e4148e1b1?w=120&h=120&fit=crop&q=80',
  mint:              'https://images.unsplash.com/photo-1628556270448-4d4e4148e1b1?w=120&h=120&fit=crop&q=80',

  // ── Dessert & Sweet ───────────────────────────────────────────────────────
  'blueberry muffin':'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=120&h=120&fit=crop&q=80',
  'cinnamon roll':   'https://images.unsplash.com/photo-1509365465985-25d11c17e812?w=120&h=120&fit=crop&q=80',
  'honey cake':      'https://images.unsplash.com/photo-1621303837174-89787a7d4729?w=120&h=120&fit=crop&q=80',
  'cotton candy':    'https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=120&h=120&fit=crop&q=80',
  'bubble gum':      'https://images.unsplash.com/photo-1582058091597-6f58f8e44a0b?w=120&h=120&fit=crop&q=80',
  'chai spice':      'https://images.unsplash.com/photo-1556679343-c1c1c9308d4e?w=120&h=120&fit=crop&q=80',
  cappuccino:        'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=120&h=120&fit=crop&q=80',
  'arabic coffee':   'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=120&h=120&fit=crop&q=80',
  qahwa:             'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=120&h=120&fit=crop&q=80',
  coffee:            'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=120&h=120&fit=crop&q=80',
  chocolate:         'https://images.unsplash.com/photo-1481391319762-47dff72954d9?w=120&h=120&fit=crop&q=80',
  caramel:           'https://images.unsplash.com/photo-1605788456789-4f2929a50a7d?w=120&h=120&fit=crop&q=80',
  vanilla:           'https://images.unsplash.com/photo-1611048267451-e6ed18a9e98c?w=120&h=120&fit=crop&q=80',
  cinnamon:          'https://images.unsplash.com/photo-1588421357574-87938a86fa28?w=120&h=120&fit=crop&q=80',
  pistachio:         'https://images.unsplash.com/photo-1604977042946-1eecc30f269e?w=120&h=120&fit=crop&q=80',

  // ── Arabic & Floral ───────────────────────────────────────────────────────
  'rose cardamom':   'https://images.unsplash.com/photo-1496062031456-07b8f162a322?w=120&h=120&fit=crop&q=80',
  jasmine:           'https://images.unsplash.com/photo-1588392382834-a891154bca4d?w=120&h=120&fit=crop&q=80',
  rose:              'https://images.unsplash.com/photo-1496062031456-07b8f162a322?w=120&h=120&fit=crop&q=80',

  // ── Premium branded (use distinctive images) ──────────────────────────────
  'love 66':         'https://images.unsplash.com/photo-1604495772376-9657f0035ee8?w=120&h=120&fit=crop&q=80',
  'lady killer':     'https://images.unsplash.com/photo-1553279768-865429fa0078?w=120&h=120&fit=crop&q=80',
  'blue mist':       'https://images.unsplash.com/photo-1498557850523-fd3d118b962e?w=120&h=120&fit=crop&q=80',
  "pirate's cave":   'https://images.unsplash.com/photo-1587467512961-120760940315?w=120&h=120&fit=crop&q=80',
  'white gummi':     'https://images.unsplash.com/photo-1582058091597-6f58f8e44a0b?w=120&h=120&fit=crop&q=80',
  ambrosia:          'https://images.unsplash.com/photo-1571575309-8f4cceabd5b1?w=120&h=120&fit=crop&q=80',
  'spiced chai':     'https://images.unsplash.com/photo-1556679343-c1c1c9308d4e?w=120&h=120&fit=crop&q=80',
  'magic love':      'https://images.unsplash.com/photo-1464965911861-746a04b4bca6?w=120&h=120&fit=crop&q=80',
  'citrus mint':     'https://images.unsplash.com/photo-1587467512961-120760940315?w=120&h=120&fit=crop&q=80',
  'code 69':         'https://images.unsplash.com/photo-1577069861033-55d04cec4ef5?w=120&h=120&fit=crop&q=80',
  'sex on the beach':'https://images.unsplash.com/photo-1490885578174-acda8905c2c6?w=120&h=120&fit=crop&q=80',
  'peach ice':       'https://images.unsplash.com/photo-1595743825637-cdafc8ad4173?w=120&h=120&fit=crop&q=80',
};

// Match item name against flavor image map — longer/more specific keys checked first.
function flavorImg(name) {
  const lower = name.toLowerCase();
  // Sort by key length descending so specific matches win over generic ones
  const sorted = Object.entries(FLAVOR_IMGS).sort((a, b) => b[0].length - a[0].length);
  for (const [key, url] of sorted) {
    if (lower.includes(key)) return url;
  }
  return null;
}

const CAT = {
  'Shisha': {
    icon: '💨',
    color: 'from-amber-900/60 to-stone-900',
    accent: '#c9a227',
    img: 'https://images.unsplash.com/photo-1570792436543-a5a9e5fd0a3e?auto=format&fit=crop&w=120&h=120&q=70',
  },
  'Specialty Mixes': {
    icon: '✨',
    color: 'from-violet-900/50 to-stone-900',
    accent: '#a78bfa',
    img: null,
  },
  'Hot Drinks': {
    icon: '☕',
    color: 'from-orange-900/50 to-stone-900',
    accent: '#fb923c',
    img: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=120&h=120&q=70',
  },
  'Cold Drinks': {
    icon: '🧊',
    color: 'from-sky-900/50 to-stone-900',
    accent: '#38bdf8',
    img: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=120&h=120&q=70',
  },
  'Mocktails': {
    icon: '🍹',
    color: 'from-pink-900/50 to-stone-900',
    accent: '#f472b6',
    img: 'https://images.unsplash.com/photo-1551538827-9c037cb4f32a?auto=format&fit=crop&w=120&h=120&q=70',
  },
  'Snacks': {
    icon: '🫒',
    color: 'from-green-900/50 to-stone-900',
    accent: '#4ade80',
    img: 'https://images.unsplash.com/photo-1626200417883-c8d6b0a6d23f?auto=format&fit=crop&w=120&h=120&q=70',
  },
};

const DEFAULT_CAT = { icon: '✦', color: 'from-stone-800 to-stone-900', accent: '#c9a227', img: null };

// ── Lazy image ────────────────────────────────────────────────────────────────
function LazyImg({ src, alt, className }) {
  const [loaded, setLoaded] = useState(false);
  if (!src) return null;
  return (
    <div className={`relative overflow-hidden shrink-0 ${className}`}>
      {!loaded && <div className="absolute inset-0 bg-stone-700 animate-pulse rounded-xl" />}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        className={`w-full h-full object-cover rounded-xl transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
}

// ── WiFi modal ────────────────────────────────────────────────────────────────
function WifiModal({ onClose }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(8px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-3xl p-7 text-center animate-[slideUp_0.3s_ease]"
        style={{
          background: 'linear-gradient(135deg, rgba(30,27,20,0.99) 0%, rgba(20,17,10,0.99) 100%)',
          border: '1px solid rgba(201,162,39,0.4)',
          boxShadow: '0 0 80px rgba(201,162,39,0.15), 0 20px 60px rgba(0,0,0,0.5)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="mx-auto mb-4 w-16 h-16 rounded-2xl flex items-center justify-center text-3xl"
          style={{ background: 'rgba(201,162,39,0.12)', border: '1px solid rgba(201,162,39,0.3)' }}
        >
          📶
        </div>
        <h3 className="text-xl font-bold text-amber-400 mb-1">Free WiFi</h3>
        <p className="text-stone-400 text-sm mb-6 leading-relaxed">
          Connect to our network and ask your waiter or the counter for the password.
        </p>
        <div
          className="rounded-xl px-5 py-4 mb-6"
          style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
        >
          <div className="text-xs text-stone-500 uppercase tracking-widest mb-1">Network Name</div>
          <div className="text-amber-400 font-bold text-xl">Lounge-Guest</div>
          <div className="text-stone-600 text-xs mt-2">Password available at the counter</div>
        </div>
        <button
          onClick={onClose}
          className="w-full py-3.5 rounded-xl font-bold text-stone-900 text-sm"
          style={{ background: 'linear-gradient(135deg, #c9a227, #f0d060)' }}
        >
          Got it, thanks!
        </button>
      </div>
    </div>
  );
}

// ── Reusable item card ────────────────────────────────────────────────────────
function MenuItemCard({ item, cfg }) {
  const fImg = flavorImg(item.name);
  return (
    <article
      className="flex gap-4 rounded-2xl p-4 border border-stone-800 hover:border-amber-500/30 transition-all"
      style={{ background: 'rgba(255,255,255,0.02)' }}
    >
      {fImg ? (
        <img src={fImg} alt={item.name} loading="lazy"
          className="shrink-0 w-16 h-16 rounded-xl object-cover"
          style={{ border: `1px solid ${cfg.accent}30` }} />
      ) : (
        <div className="shrink-0 w-16 h-16 rounded-xl flex items-center justify-center text-2xl"
          style={{ background: `linear-gradient(135deg, ${cfg.accent}18, ${cfg.accent}08)`, border: `1px solid ${cfg.accent}25` }}>
          {cfg.icon}
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-stone-100 text-sm leading-snug">{item.name}</h3>
          <div className="shrink-0 font-bold text-sm whitespace-nowrap" style={{ color: cfg.accent }}>
            {money(item.price_cents)}
          </div>
        </div>
        {item.description && (
          <p className="text-stone-500 text-xs mt-1 leading-relaxed line-clamp-2">{item.description}</p>
        )}
        {item.is_shisha && (
          <span className="inline-block mt-2 text-[10px] uppercase tracking-widest rounded-full px-2 py-0.5"
            style={{ color: cfg.accent, border: `1px solid ${cfg.accent}40`, background: `${cfg.accent}10` }}>
            Shisha
          </span>
        )}
      </div>
    </article>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function CustomerMenu() {
  const [menu,    setMenu]    = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);
  const [wifiOpen, setWifiOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(null);

  const [searchParams] = useSearchParams();
  const tableLabel = searchParams.get('table');

  useEffect(() => {
    let cancelled = false;
    api.get('/api/public/menu')
      .then((data) => {
        if (!cancelled) {
          setMenu(data);
          if (data.length > 0) setActiveTab(data[0].id);
        }
      })
      .catch((e) => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const activeCategory = menu.find((c) => c.id === activeTab);

  return (
    <div className="min-h-screen pb-24" style={{ background: '#0d0d0d', color: '#f5f5f5', fontFamily: "'Inter', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Inter:wght@300;400;500;600;700;800;900&display=swap');
        .font-playfair { font-family: 'Playfair Display', serif; }
        @keyframes pulse-ring {
          0%   { transform: scale(1);   opacity: 0.5; }
          100% { transform: scale(2.2); opacity: 0; }
        }
        @keyframes slideUp {
          from { transform: translateY(60px); opacity: 0; }
          to   { transform: translateY(0);    opacity: 1; }
        }
        .fab-pulse::before {
          content: '';
          position: absolute;
          inset: -4px;
          border-radius: 50%;
          background: rgba(201,162,39,0.35);
          animation: pulse-ring 2s ease-out infinite;
        }
        .tab-scroll::-webkit-scrollbar { display: none; }
        .tab-scroll { -ms-overflow-style: none; scrollbar-width: none; }
        .glass-btn {
          background: rgba(255,255,255,0.05);
          border: 1px solid rgba(255,255,255,0.12);
          backdrop-filter: blur(10px);
        }
      `}</style>

      {/* ── HERO ─────────────────────────────────────────────────────────────── */}
      <section className="relative h-52 sm:h-72 overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url('https://images.unsplash.com/photo-1572731973537-e51c1a87fa19?auto=format&fit=crop&w=1800&q=70')` }}
        />
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(to bottom, rgba(13,13,13,0.45) 0%, rgba(13,13,13,0.78) 60%, #0d0d0d 100%)' }}
        />
        <div
          className="absolute inset-0"
          style={{ background: 'radial-gradient(ellipse at 50% 70%, rgba(201,162,39,0.1) 0%, transparent 60%)' }}
        />

        <div className="relative h-full flex flex-col justify-center items-center text-center px-4 pt-4">
          {tableLabel ? (
            <>
              <div
                className="mb-3 px-5 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest"
                style={{ background: 'rgba(201,162,39,0.15)', border: '1px solid rgba(201,162,39,0.4)', color: '#f0d060' }}
              >
                Table {tableLabel}
              </div>
              <h1
                className="font-playfair text-3xl sm:text-5xl font-black"
                style={{ background: 'linear-gradient(135deg, #c9a227, #f0d060)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}
              >
                Our Menu
              </h1>
              <p className="text-stone-400 mt-2 text-sm">Order at your table · Prices in CAD · Tax added at checkout</p>
            </>
          ) : (
            <>
              <div className="text-amber-400/70 text-xs uppercase tracking-[0.35em] mb-2">Cloud 9 Hookah Lounge</div>
              <h1
                className="font-playfair text-4xl sm:text-5xl font-black"
                style={{ background: 'linear-gradient(135deg, #c9a227, #f0d060)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}
              >
                The Menu
              </h1>
              <p className="text-stone-400 mt-2 text-sm">Flavors, drinks & small plates · Prices in CAD</p>
            </>
          )}
        </div>
      </section>

      {/* ── CATEGORY TABS ────────────────────────────────────────────────────── */}
      {!loading && !error && menu.length > 0 && (
        <div
          className="sticky top-0 z-20 tab-scroll overflow-x-auto"
          style={{ background: 'rgba(13,13,13,0.95)', borderBottom: '1px solid rgba(255,255,255,0.07)', backdropFilter: 'blur(12px)' }}
        >
          <div className="flex gap-2 px-4 py-3" style={{ width: 'max-content', minWidth: '100%' }}>
            {menu.map((cat) => {
              const cfg = CAT[cat.name] || DEFAULT_CAT;
              const active = activeTab === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveTab(cat.id)}
                  className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all whitespace-nowrap"
                  style={active ? {
                    background: `rgba(201,162,39,0.18)`,
                    border: `1px solid rgba(201,162,39,0.5)`,
                    color: '#f0d060',
                  } : {
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    color: '#a8a29e',
                  }}
                >
                  <span>{cfg.icon}</span>
                  <span>{cat.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── CONTENT ──────────────────────────────────────────────────────────── */}
      <div className="max-w-4xl mx-auto px-4 py-8">
        {loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="rounded-2xl bg-stone-900 border border-stone-800 p-5 animate-pulse">
                <div className="h-4 bg-stone-800 rounded w-2/3 mb-3" />
                <div className="h-3 bg-stone-800 rounded w-full mb-2" />
                <div className="h-3 bg-stone-800 rounded w-1/2" />
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="text-center mt-8 py-8 rounded-2xl border border-red-800/40 bg-red-900/20">
            <div className="text-2xl mb-2">⚠️</div>
            <p className="text-red-300 text-sm">{error}</p>
          </div>
        )}

        {/* Active category items */}
        {activeCategory && (
          <section>
            {/* Category header */}
            <div className="flex items-center gap-4 mb-6">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0"
                style={{ background: `linear-gradient(135deg, ${(CAT[activeCategory.name] || DEFAULT_CAT).accent}22, ${(CAT[activeCategory.name] || DEFAULT_CAT).accent}08)`, border: `1px solid ${(CAT[activeCategory.name] || DEFAULT_CAT).accent}33` }}
              >
                {(CAT[activeCategory.name] || DEFAULT_CAT).icon}
              </div>
              <div>
                <h2
                  className="font-playfair text-2xl font-bold"
                  style={{ color: (CAT[activeCategory.name] || DEFAULT_CAT).accent }}
                >
                  {activeCategory.name}
                </h2>
                <div className="text-stone-500 text-xs mt-0.5">{activeCategory.items?.length || 0} items</div>
              </div>
            </div>

            {/* Render with flavor group sub-headers if groups exist */}
            {(() => {
              const cfg = CAT[activeCategory.name] || DEFAULT_CAT;
              const groups = activeCategory.flavor_groups || {};
              const hasGroups = Object.keys(groups).some(k => k !== 'Other' && groups[k].length > 0);
              if (hasGroups) {
                return Object.entries(groups).map(([groupName, groupItems]) => (
                  <div key={groupName} className="mb-6">
                    <div className="flex items-center gap-3 mb-3">
                      <span className="text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full"
                        style={{ color: '#c9a227', background: 'rgba(201,162,39,0.12)', border: '1px solid rgba(201,162,39,0.25)' }}>
                        {groupName}
                      </span>
                      <div className="flex-1 h-px bg-stone-800" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {groupItems.map((item) => <MenuItemCard key={item.id} item={item} cfg={cfg} />)}
                    </div>
                  </div>
                ));
              }
              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(activeCategory.items || []).map((item) => <MenuItemCard key={item.id} item={item} cfg={cfg} />)}
                </div>
              );
            })()}
          </section>
        )}

        {/* WiFi glass card */}
        {!loading && (
          <div
            className="mt-10 rounded-2xl p-6 flex flex-col sm:flex-row items-center gap-5 cursor-pointer hover:scale-[1.01] transition-transform"
            style={{
              background: 'linear-gradient(135deg, rgba(30,27,20,0.9) 0%, rgba(20,17,10,0.9) 100%)',
              border: '1px solid rgba(201,162,39,0.35)',
              boxShadow: '0 4px 30px rgba(201,162,39,0.08)',
            }}
            onClick={() => setWifiOpen(true)}
          >
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shrink-0"
              style={{ background: 'rgba(201,162,39,0.12)', border: '1px solid rgba(201,162,39,0.3)' }}
            >
              📶
            </div>
            <div className="text-center sm:text-left flex-1">
              <div className="font-bold text-amber-400 text-base mb-0.5">Free WiFi</div>
              <div className="text-stone-400 text-sm">High-speed, no time limits. Tap to see the network name.</div>
            </div>
            <div
              className="px-5 py-2.5 rounded-full font-semibold text-sm whitespace-nowrap"
              style={{ background: 'rgba(201,162,39,0.15)', border: '1px solid rgba(201,162,39,0.4)', color: '#f0d060' }}
            >
              Connect →
            </div>
          </div>
        )}

        {/* Order CTA */}
        {!loading && !error && (
          <div className="mt-8 text-center">
            <Link
              to={tableLabel ? `/order?table=${tableLabel}` : '/order'}
              className="inline-block px-8 py-4 rounded-full font-bold text-stone-900 text-base transition-all hover:scale-105"
              style={{ background: 'linear-gradient(135deg, #c9a227, #f0d060)', boxShadow: '0 8px 28px rgba(201,162,39,0.25)' }}
            >
              💨 {tableLabel ? `Order at Table ${tableLabel}` : 'Order at Your Table'} →
            </Link>
          </div>
        )}
      </div>

      {/* ── FLOATING CALL WAITER FAB ──────────────────────────────────────────── */}
      <Link
        to={tableLabel ? `/call?table=${tableLabel}` : '/call'}
        className="fab-pulse fixed bottom-24 right-5 z-40 w-14 h-14 rounded-full flex items-center justify-center text-2xl shadow-2xl"
        style={{
          background: 'linear-gradient(135deg, #c9a227, #f0d060)',
          boxShadow: '0 8px 30px rgba(201,162,39,0.4)',
        }}
        title="Call Waiter"
        aria-label="Call waiter"
      >
        🔔
      </Link>

      {/* ── MOBILE STICKY NAV ────────────────────────────────────────────────── */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex"
        style={{
          background: 'rgba(13,13,13,0.97)',
          backdropFilter: 'blur(16px)',
          borderTop: '1px solid rgba(201,162,39,0.18)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        {[
          { to: '/',     label: 'Home',    icon: '🏠' },
          { to: '/menu', label: 'Menu',    icon: '📋' },
          { to: tableLabel ? `/order?table=${tableLabel}` : '/order', label: 'Order', icon: '💨' },
          { to: tableLabel ? `/call?table=${tableLabel}` : '/call',   label: 'Waiter', icon: '🔔' },
        ].map(({ to, label, icon }) => (
          <Link
            key={label}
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

      {wifiOpen && <WifiModal onClose={() => setWifiOpen(false)} />}
    </div>
  );
}
