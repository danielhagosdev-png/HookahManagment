import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import SmokeParticles from '../../components/SmokeParticles.jsx';

// All photos are from Unsplash (free license). Swap them for real
// Bab el Hara photos when you have them. If any URL stops working,
// the gradient backgrounds underneath keep the page looking good.
const IMAGES = {
  hero:    'https://images.unsplash.com/photo-1572731973537-e51c1a87fa19?auto=format&fit=crop&w=1800&q=70',
  lounge:  'https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=1000&q=70',
  tea:     'https://images.unsplash.com/photo-1551655510-555dc3be8633?auto=format&fit=crop&w=800&q=70',
  coffee:  'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=70',
  cards:   'https://images.unsplash.com/photo-1541278107931-e006523892df?auto=format&fit=crop&w=800&q=70',
  chess:   'https://images.unsplash.com/photo-1528819622765-d6bcf132f793?auto=format&fit=crop&w=800&q=70',
  dj:      'https://images.unsplash.com/photo-1571266028253-eaccac9ddd6f?auto=format&fit=crop&w=800&q=70',
  soccer:  'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=800&q=70',
  dice:    'https://images.unsplash.com/photo-1611996575749-79a3a250f948?auto=format&fit=crop&w=800&q=70',
};

function HookahPhoto({ size = 220 }) {
  return (
    <div className="relative flex justify-center" style={{ width: size, height: size }}>
      {/* Gold glow behind the photo */}
      <div style={{
        position: 'absolute', inset: '-20%', borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(201,162,39,0.35) 0%, transparent 70%)',
        filter: 'blur(20px)',
      }} />
      <img
        src="/hookah.jpg"
        alt="Premium hookahs"
        width={size}
        height={size}
        style={{
          objectFit:    'cover',
          borderRadius: '50%',
          border:       '2px solid rgba(201,162,39,0.5)',
          boxShadow:    '0 0 50px rgba(201,162,39,0.3), 0 20px 60px rgba(0,0,0,0.6)',
          position:     'relative',
        }}
      />
    </div>
  );
}

// Keep SVG as tiny fallback for nav/icon sizes
function HookahSVG({ size = 90 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 180" fill="none" xmlns="http://www.w3.org/2000/svg"
      style={{ filter: 'drop-shadow(0 0 16px rgba(201,162,39,0.55))' }} aria-label="hookah">
      <defs>
        <linearGradient id="lVase" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%"  stopColor="#c9a227" stopOpacity="0.9"/>
          <stop offset="50%" stopColor="#f0d060" stopOpacity="1"/>
          <stop offset="100%" stopColor="#a07010" stopOpacity="0.85"/>
        </linearGradient>
        <linearGradient id="lStem" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%"  stopColor="#8a6a10"/>
          <stop offset="50%" stopColor="#f0d060"/>
          <stop offset="100%" stopColor="#8a6a10"/>
        </linearGradient>
        <radialGradient id="lCoal" cx="50%" cy="50%" r="50%">
          <stop offset="0%"  stopColor="#ff6020" stopOpacity="0.95"/>
          <stop offset="60%" stopColor="#c94010" stopOpacity="0.7"/>
          <stop offset="100%" stopColor="#800000" stopOpacity="0"/>
        </radialGradient>
        <radialGradient id="lGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%"  stopColor="#ff9940" stopOpacity="0.7"/>
          <stop offset="100%" stopColor="#ff6020" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="50" cy="24" r="18" fill="url(#lGlow)"/>
      <ellipse cx="50" cy="28" rx="13" ry="5.5" fill="#6b4a10"/>
      <ellipse cx="50" cy="26" rx="10" ry="4" fill="url(#lCoal)"/>
      <ellipse cx="50" cy="24" rx="6" ry="2.5" fill="#ff9040" opacity="0.85"/>
      <path d="M44 28 Q43 36 44 44 Q46 48 50 48 Q54 48 56 44 Q57 36 56 28 Z" fill="url(#lStem)"/>
      <path d="M36 80 Q28 72 30 60 Q32 50 44 48 L56 48 Q68 50 70 60 Q72 72 64 80 Q58 90 50 92 Q42 90 36 80 Z" fill="url(#lVase)"/>
      <path d="M40 58 Q38 66 40 74 Q43 82 48 86" stroke="rgba(255,240,160,0.5)" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
      <rect x="44" y="92" width="12" height="6" rx="3" fill="#c9a227"/>
      <rect x="47" y="98" width="6" height="30" fill="url(#lStem)"/>
      <ellipse cx="50" cy="130" rx="22" ry="7" fill="#c9a227" opacity="0.8"/>
      <ellipse cx="50" cy="128" rx="18" ry="5" fill="#f0d060" opacity="0.5"/>
      <path d="M30 130 Q28 142 32 148 Q38 155 50 156 Q62 155 68 148 Q72 142 70 130 Z" fill="url(#lVase)"/>
      <ellipse cx="50" cy="156" rx="20" ry="6" fill="#c9a227" opacity="0.7"/>
      <path d="M36 72 Q18 74 10 86 Q4 96 8 108" stroke="#c9a227" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.75"/>
      <circle cx="8" cy="108" r="4" fill="#c9a227" opacity="0.7"/>
      <path d="M64 72 Q82 74 90 86 Q96 96 92 108" stroke="#c9a227" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.75"/>
      <circle cx="92" cy="108" r="4" fill="#c9a227" opacity="0.7"/>
    </svg>
  );
}

export default function Landing() {
  const { t } = useTranslation();

  const AMENITIES = [
    { icon: '🅿️', title: t('landing.am1_title'), desc: t('landing.am1_desc') },
    { icon: '📶', title: t('landing.am2_title'), desc: t('landing.am2_desc') },
    { icon: '🚫', title: t('landing.am3_title'), desc: t('landing.am3_desc') },
    { icon: '🎧', title: t('landing.am4_title'), desc: t('landing.am4_desc') },
    { icon: '📚', title: t('landing.am5_title'), desc: t('landing.am5_desc') },
    { icon: '🔥', title: t('landing.am6_title'), desc: t('landing.am6_desc') },
    { icon: '📍', title: t('landing.am7_title'), desc: t('landing.am7_desc') },
    { icon: '🎲', title: t('landing.am8_title'), desc: t('landing.am8_desc') },
  ];

  return (
    <div>
      {/* Smoke & ember particles — fixed, covers full page */}
      <SmokeParticles />

      {/* ===================== Hero ===================== */}
      <section className="relative overflow-hidden min-h-[70vh] flex items-center">
        {/* Background image with fallback gradient */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url('${IMAGES.hero}')` }}
          aria-hidden
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-br from-stone-950/95 via-stone-950/80 to-amber-950/70"
        />
        <div
          aria-hidden
          className="absolute -top-32 -right-32 w-[28rem] h-[28rem] rounded-full bg-amber-500/10 blur-3xl"
        />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-24 sm:py-32 text-center w-full">
          {/* Real hookah photo — centrepiece */}
          <div className="flex justify-center mb-8">
            <HookahPhoto size={200} />
          </div>
          <div className="text-amber-400 text-xs uppercase tracking-[0.4em] mb-3">{t('landing.hero_tagline')}</div>
          <h1 className="font-serif text-5xl sm:text-7xl tracking-wide text-amber-400 mb-4 drop-shadow">
            Bab el Hara
          </h1>
          <p className="text-stone-200 max-w-xl mx-auto text-lg leading-relaxed">
            {t('landing.hero_desc')}
          </p>
          <div className="mt-10 flex flex-wrap gap-3 justify-center">
            <Link to="/menu" className="px-6 py-3 rounded-full bg-amber-500 text-stone-900 font-semibold hover:bg-amber-400 transition-colors">
              {t('landing.browse_menu')}
            </Link>
            <Link to="/order" className="px-6 py-3 rounded-full border border-stone-100/40 text-stone-100 hover:border-amber-500 hover:text-amber-400 transition-colors backdrop-blur">
              {t('landing.order_table')}
            </Link>
          </div>
          <div className="mt-10 text-xs text-stone-400">
            123 Example St, Ottawa &nbsp;·&nbsp;
            <a href="tel:+16135550100" className="hover:text-amber-400">(613) 555-0100</a>
            &nbsp;·&nbsp; {t('landing.hours_inline')}
          </div>
        </div>
      </section>

      {/* ===================== Three pillars ===================== */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <FeatureCard image="/hookahsmoke.jpg" emoji="💨" tall contain
            title={t('landing.feature1_title')} body={t('landing.feature1_body')} />
          <FeatureCard image="/lounge worth lingering in.jpg" emoji="🫖" tall
            title={t('landing.feature2_title')} body={t('landing.feature2_body')} />
          <FeatureCard image={IMAGES.coffee} emoji="☕" tall
            title={t('landing.feature3_title')} body={t('landing.feature3_body')} />
        </div>
      </section>

      {/* ===================== Things to do ===================== */}
      <section className="bg-stone-900 border-y border-stone-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
          <div className="text-center mb-10">
            <div className="text-amber-400 text-xs uppercase tracking-[0.3em] mb-2">{t('landing.things_label')}</div>
            <h2 className="font-serif text-4xl text-stone-100">{t('landing.things_title')}</h2>
            <p className="text-stone-400 mt-3 max-w-2xl mx-auto">{t('landing.things_desc')}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <ActivityCard image={IMAGES.cards} emoji="🃏" title={t('landing.act1_title')} body={t('landing.act1_body')} />
            <ActivityCard image={IMAGES.dice}  emoji="🎲" title={t('landing.act2_title')} body={t('landing.act2_body')} />
            <ActivityCard image={IMAGES.chess} emoji="♟️" title={t('landing.act3_title')} body={t('landing.act3_body')} />
            <ActivityCard image={IMAGES.soccer} emoji="⚽" title={t('landing.act4_title')} body={t('landing.act4_body')} />
            <ActivityCard image="/smokeDj.jpg" emoji="🎧" title={t('landing.act5_title')} body={t('landing.act5_body')} />
            <ActivityCard image="/patiohookah.jpg" emoji="🌿" title={t('landing.act6_title')} body={t('landing.act6_body')} background="bg-gradient-to-br from-emerald-900/40 to-stone-900" />
          </div>
        </div>
      </section>

      {/* ===================== Amenities ===================== */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center mb-10">
          <div className="text-amber-400 text-xs uppercase tracking-[0.3em] mb-2">{t('landing.amenities_label')}</div>
          <h2 className="font-serif text-4xl text-stone-100">{t('landing.amenities_title')}</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {AMENITIES.map((a) => (
            <div
              key={a.title}
              className="bg-stone-900 border border-stone-800 hover:border-amber-500/40 rounded-2xl p-5 transition-colors group"
            >
              <div className="text-3xl mb-3 group-hover:scale-110 transition-transform inline-block">{a.icon}</div>
              <h3 className="font-semibold text-stone-100 mb-1.5 text-sm">{a.title}</h3>
              <p className="text-stone-500 text-xs leading-relaxed">{a.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ===================== Reviews ===================== */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center mb-10">
          <div className="text-amber-400 text-xs uppercase tracking-[0.3em] mb-2">{t('landing.reviews_label')}</div>
          <div className="font-serif text-3xl text-stone-100">
            4.1 ★ &nbsp;<span className="text-stone-500 text-base">{t('landing.reviews_rating')}</span>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <Review text={t('landing.review1_text')} author={t('landing.review1_author')} />
          <Review text={t('landing.review2_text')} author={t('landing.review2_author')} />
          <Review text={t('landing.review3_text')} author={t('landing.review3_author')} />
        </div>
      </section>

      {/* Quote */}
      <section style={{maxWidth:'48rem',margin:'0 auto',padding:'4rem 1rem',textAlign:'center'}}>
        <blockquote style={{fontFamily:'serif',fontSize:'clamp(1.25rem,3vw,1.875rem)',color:'#e5e7eb',lineHeight:1.6}}>
          {'”'}{t('landing.quote')}{'”'}
        </blockquote>
        <div style={{color:'#c9a227',fontSize:'0.75rem',letterSpacing:'0.3em',textTransform:'uppercase',marginTop:'1rem'}}>
          {t('landing.house_rule')}
        </div>
      </section>

      {/* ===================== CTA strip ===================== */}
      <section className="bg-stone-900 border-t border-b border-stone-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <div className="font-serif text-2xl text-amber-400">{t('landing.cta_title')}</div>
            <div className="text-stone-400 text-sm mt-1">{t('landing.cta_desc')}</div>
          </div>
          <Link to="/order" className="px-6 py-3 rounded-full bg-amber-500 text-stone-900 font-semibold hover:bg-amber-400 transition-colors">
            {t('landing.order_now')}
          </Link>
        </div>
      </section>
    </div>
  );
}

function FeatureCard({ image, emoji, title, body, tall = false, contain = false }) {
  return (
    <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden hover:border-amber-500/40 transition-colors">
      {image && (
        <div className={`${tall ? 'h-72' : 'h-40'} bg-black overflow-hidden flex items-center justify-center`}>
          <img
            src={image}
            alt={title}
            loading="lazy"
            className="w-full h-full transition-transform duration-700 hover:scale-105"
            style={{ objectFit: contain ? 'contain' : 'cover', objectPosition: 'center' }}
          />
        </div>
      )}
      <div className="p-6">
        <div className="text-3xl mb-3">{emoji}</div>
        <h3 className="font-serif text-xl text-amber-400 mb-2">{title}</h3>
        <p className="text-stone-400 text-sm leading-relaxed">{body}</p>
      </div>
    </div>
  );
}

function ActivityCard({ image, emoji, title, body, background }) {
  return (
    <div className={`relative rounded-2xl overflow-hidden border border-stone-800 hover:border-amber-500/40 transition-colors group ${background || 'bg-stone-950'}`}>
      {image && (
        <>
          <div
            className="h-44 bg-cover bg-center bg-stone-800 group-hover:scale-105 transition-transform duration-700"
            style={{ backgroundImage: `url('${image}')` }}
          />
          <div className="absolute inset-x-0 top-0 h-44 bg-gradient-to-t from-stone-950/90 to-transparent" />
        </>
      )}
      <div className={`${image ? '-mt-12' : 'pt-8'} relative p-5`}>
        <div className="text-3xl mb-2">{emoji}</div>
        <h3 className="font-serif text-xl text-amber-400 mb-1">{title}</h3>
        <p className="text-stone-400 text-sm leading-relaxed">{body}</p>
      </div>
    </div>
  );
}

function Review({ text, author }) {
  return (
    <figure className="bg-stone-950 border border-stone-800 rounded-2xl p-5">
      <blockquote className="text-stone-300 leading-relaxed">“{text}”</blockquote>
      <figcaption className="text-xs text-stone-500 mt-3">— {author}</figcaption>
    </figure>
  );
}
