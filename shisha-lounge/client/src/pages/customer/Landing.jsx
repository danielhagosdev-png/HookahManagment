import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import SmokeParticles from '../../components/SmokeParticles.jsx';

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

/* ── Scroll-reveal hook ────────────────────────────────────────────────────── */
function useScrollReveal() {
  useEffect(() => {
    const els = document.querySelectorAll('[data-reveal]');
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('revealed'); io.unobserve(e.target); } }),
      { threshold: 0.12 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

/* ── Parallax hookah on mouse move ─────────────────────────────────────────── */
function useParallax(ref, strength = 18) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onMove = (e) => {
      const { clientX, clientY, currentTarget } = e;
      const { left, top, width, height } = currentTarget.getBoundingClientRect();
      const x = ((clientX - left) / width  - 0.5) * strength;
      const y = ((clientY - top)  / height - 0.5) * strength;
      el.style.transform = `translate(${x}px, ${y}px)`;
    };
    const onLeave = () => { el.style.transform = 'translate(0,0)'; };
    const section = el.closest('section') || document.body;
    section.addEventListener('mousemove', onMove);
    section.addEventListener('mouseleave', onLeave);
    return () => { section.removeEventListener('mousemove', onMove); section.removeEventListener('mouseleave', onLeave); };
  }, [ref, strength]);
}

/* ── Animated hookah photo ─────────────────────────────────────────────────── */
function HookahPhoto({ size = 220 }) {
  const ref = useRef(null);
  useParallax(ref, 20);
  return (
    <div className="relative flex justify-center" style={{ width: size, height: size }}>
      {/* Rotating amber ring */}
      <div style={{
        position: 'absolute', inset: '-12px', borderRadius: '50%',
        border: '1.5px solid transparent',
        backgroundImage: 'conic-gradient(from 0deg, rgba(201,162,39,0.7) 0%, transparent 40%, rgba(201,162,39,0.5) 60%, transparent 80%, rgba(201,162,39,0.7) 100%)',
        animation: 'rotateSlow 12s linear infinite',
      }} />
      {/* Pulsing glow */}
      <div style={{
        position: 'absolute', inset: '-24px', borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(201,162,39,0.35) 0%, transparent 70%)',
        filter: 'blur(20px)',
        animation: 'glowPulse 3s ease-in-out infinite',
      }} />
      <div
        ref={ref}
        style={{ position: 'relative', transition: 'transform 0.15s ease-out' }}
      >
        <img
          src="/hookah.jpg"
          alt="Premium hookahs"
          width={size}
          height={size}
          style={{
            objectFit:    'cover',
            borderRadius: '50%',
            border:       '2px solid rgba(201,162,39,0.55)',
            boxShadow:    '0 0 50px rgba(201,162,39,0.35), 0 20px 60px rgba(0,0,0,0.6)',
            display:      'block',
          }}
        />
      </div>
    </div>
  );
}

/* ── Feature card ───────────────────────────────────────────────────────────── */
function FeatureCard({ image, emoji, title, body, tall = false, contain = false, delay = 0 }) {
  return (
    <div
      data-reveal="scale"
      className="hover-glow bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden group"
      style={{ transitionDelay: `${delay}ms` }}
    >
      {image && (
        <div className={`${tall ? 'h-72' : 'h-40'} bg-black overflow-hidden`}>
          <img
            src={image}
            alt={title}
            loading="lazy"
            className="w-full h-full transition-transform duration-700 group-hover:scale-108"
            style={{ objectFit: contain ? 'contain' : 'cover', objectPosition: 'center',
                     transform: 'scale(1)', transition: 'transform 0.7s ease' }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.07)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
          />
        </div>
      )}
      <div className="p-6">
        <div className="text-3xl mb-3 inline-block transition-transform duration-300 group-hover:scale-110">{emoji}</div>
        <h3 className="font-serif text-xl text-amber-400 mb-2">{title}</h3>
        <p className="text-stone-400 text-sm leading-relaxed">{body}</p>
      </div>
    </div>
  );
}

/* ── Activity card ──────────────────────────────────────────────────────────── */
function ActivityCard({ image, emoji, title, body, background, delay = 0 }) {
  return (
    <div
      data-reveal
      className={`relative rounded-2xl overflow-hidden border border-stone-800 group hover-glow ${background || 'bg-stone-950'}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {image && (
        <>
          <div
            className="h-44 bg-cover bg-center bg-stone-800"
            style={{
              backgroundImage: `url('${image}')`,
              transition: 'transform 0.7s ease',
              transform: 'scale(1)',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.06)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
          />
          <div className="absolute inset-x-0 top-0 h-44 bg-gradient-to-t from-stone-950/90 to-transparent pointer-events-none" />
        </>
      )}
      <div className={`${image ? '-mt-12' : 'pt-8'} relative p-5`}>
        <div className="text-3xl mb-2 inline-block transition-transform duration-300 group-hover:scale-110">{emoji}</div>
        <h3 className="font-serif text-xl text-amber-400 mb-1">{title}</h3>
        <p className="text-stone-400 text-sm leading-relaxed">{body}</p>
      </div>
    </div>
  );
}

/* ── Amenity chip ───────────────────────────────────────────────────────────── */
function AmenityCard({ icon, title, desc, delay = 0 }) {
  return (
    <div
      data-reveal
      className="bg-stone-900 border border-stone-800 rounded-2xl p-5 hover-glow group cursor-default"
      style={{ transitionDelay: `${delay}ms` }}
    >
      <div className="text-3xl mb-3 inline-block transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">{icon}</div>
      <h3 className="font-semibold text-stone-100 mb-1.5 text-sm">{title}</h3>
      <p className="text-stone-500 text-xs leading-relaxed">{desc}</p>
    </div>
  );
}

/* ── Review card ────────────────────────────────────────────────────────────── */
function Review({ text, author, delay = 0 }) {
  return (
    <figure
      data-reveal
      className="bg-stone-950 border border-stone-800 rounded-2xl p-5 hover-glow"
      style={{ transitionDelay: `${delay}ms` }}
    >
      <div className="text-amber-500 text-sm mb-2">★★★★★</div>
      <blockquote className="text-stone-300 leading-relaxed text-sm">"{text}"</blockquote>
      <figcaption className="text-xs text-stone-500 mt-3">— {author}</figcaption>
    </figure>
  );
}

/* ── Stat counter ───────────────────────────────────────────────────────────── */
function StatItem({ value, label, delay = 0 }) {
  return (
    <div data-reveal className="text-center" style={{ transitionDelay: `${delay}ms` }}>
      <div className="font-serif text-4xl text-amber-400 animate-glow-text">{value}</div>
      <div className="text-stone-400 text-xs uppercase tracking-widest mt-1">{label}</div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════ */
export default function Landing() {
  const { t } = useTranslation();
  useScrollReveal();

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
      <SmokeParticles />

      {/* ═══════════════════════ HERO ═══════════════════════ */}
      <section className="relative overflow-hidden min-h-[80vh] flex items-center">
        {/* Background image */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url('${IMAGES.hero}')`, transform: 'scale(1.05)' }}
          aria-hidden
        />
        {/* Gradient overlays */}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-stone-950/96 via-stone-950/82 to-amber-950/70" />
        <div aria-hidden className="absolute -top-32 -right-32 w-[36rem] h-[36rem] rounded-full bg-amber-500/8 blur-3xl animate-glow-pulse" />
        <div aria-hidden className="absolute -bottom-24 -left-24 w-[28rem] h-[28rem] rounded-full bg-brand-500/6 blur-3xl" />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-28 sm:py-36 text-center w-full">
          {/* Floating hookah photo */}
          <div className="flex justify-center mb-10 animate-fade-in animate-float-y">
            <HookahPhoto size={210} />
          </div>

          {/* Tagline */}
          <div
            className="text-amber-400 text-xs uppercase tracking-[0.5em] mb-4 animate-fade-up"
            style={{ animationDelay: '0.15s' }}
          >
            {t('landing.hero_tagline')}
          </div>

          {/* Title */}
          <h1
            className="font-serif text-6xl sm:text-8xl tracking-wide text-amber-400 mb-5 drop-shadow animate-fade-up animate-glow-text"
            style={{ animationDelay: '0.25s' }}
          >
            Bab el Hara
          </h1>

          {/* Sub */}
          <p
            className="text-stone-200 max-w-xl mx-auto text-lg leading-relaxed animate-fade-up"
            style={{ animationDelay: '0.38s' }}
          >
            {t('landing.hero_desc')}
          </p>

          {/* CTA buttons */}
          <div
            className="mt-12 flex flex-wrap gap-4 justify-center animate-fade-up"
            style={{ animationDelay: '0.52s' }}
          >
            <Link
              to="/menu"
              className="btn-shine relative px-8 py-3.5 rounded-full bg-amber-500 text-stone-900 font-semibold hover:bg-amber-400 transition-all duration-300 hover:scale-105 hover:shadow-lg hover:shadow-amber-500/30"
            >
              {t('landing.browse_menu')}
            </Link>
            <Link
              to="/order"
              className="px-8 py-3.5 rounded-full border border-stone-100/30 text-stone-100 hover:border-amber-500 hover:text-amber-400 transition-all duration-300 backdrop-blur hover:scale-105"
            >
              {t('landing.order_table')}
            </Link>
          </div>

          {/* Address strip */}
          <div
            className="mt-10 text-xs text-stone-500 animate-fade-in"
            style={{ animationDelay: '0.7s' }}
          >
            123 Example St, Ottawa &nbsp;·&nbsp;
            <a href="tel:+16135550100" className="hover:text-amber-400 transition-colors">(613) 555-0100</a>
            &nbsp;·&nbsp; {t('landing.hours_inline')}
          </div>
        </div>

        {/* Scroll indicator */}
        <div
          className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 animate-fade-in"
          style={{ animationDelay: '1.1s' }}
          aria-hidden
        >
          <span className="text-stone-600 text-[10px] uppercase tracking-widest">Scroll</span>
          <div style={{
            width: 1, height: 40,
            background: 'linear-gradient(to bottom, rgba(201,162,39,0.6), transparent)',
            animation: 'floatY 1.8s ease-in-out infinite',
          }} />
        </div>
      </section>

      {/* ═══════════════════════ STATS STRIP ═══════════════════════ */}
      <section className="border-y border-stone-800/60 bg-stone-950/80 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 py-10 grid grid-cols-2 md:grid-cols-4 gap-6">
          <StatItem value="4.1★"     label="Google Rating"   delay={0} />
          <StatItem value="100+"     label="Flavours"         delay={100} />
          <StatItem value="2 AM"     label="Close Time"       delay={200} />
          <StatItem value="Ottawa"   label="Bank Street"      delay={300} />
        </div>
      </section>

      {/* ═══════════════════════ THREE PILLARS ═══════════════════════ */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
        <div className="text-center mb-12" data-reveal>
          <div className="text-amber-400 text-xs uppercase tracking-[0.4em] mb-2">The Experience</div>
          <h2 className="font-serif text-4xl text-stone-100">{t('landing.feature_title', 'Why You\'ll Stay')}</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <FeatureCard image="/hookahsmoke.jpg"               emoji="💨" tall contain delay={0}   title={t('landing.feature1_title')} body={t('landing.feature1_body')} />
          <FeatureCard image="/lounge worth lingering in.jpg" emoji="🫖" tall         delay={120}  title={t('landing.feature2_title')} body={t('landing.feature2_body')} />
          <FeatureCard image={IMAGES.coffee}                  emoji="☕" tall         delay={240}  title={t('landing.feature3_title')} body={t('landing.feature3_body')} />
        </div>
      </section>

      {/* ═══════════════════════ THINGS TO DO ═══════════════════════ */}
      <section className="bg-stone-900 border-y border-stone-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
          <div className="text-center mb-12" data-reveal>
            <div className="text-amber-400 text-xs uppercase tracking-[0.3em] mb-2">{t('landing.things_label')}</div>
            <h2 className="font-serif text-4xl text-stone-100">{t('landing.things_title')}</h2>
            <p className="text-stone-400 mt-3 max-w-2xl mx-auto text-sm">{t('landing.things_desc')}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <ActivityCard image={IMAGES.cards}   emoji="🃏" delay={0}   title={t('landing.act1_title')} body={t('landing.act1_body')} />
            <ActivityCard image={IMAGES.dice}    emoji="🎲" delay={80}  title={t('landing.act2_title')} body={t('landing.act2_body')} />
            <ActivityCard image={IMAGES.chess}   emoji="♟️" delay={160} title={t('landing.act3_title')} body={t('landing.act3_body')} />
            <ActivityCard image={IMAGES.soccer}  emoji="⚽" delay={240} title={t('landing.act4_title')} body={t('landing.act4_body')} />
            <ActivityCard image="/smokeDj.jpg"   emoji="🎧" delay={320} title={t('landing.act5_title')} body={t('landing.act5_body')} />
            <ActivityCard image="/patiohookah.jpg" emoji="🌿" delay={400} title={t('landing.act6_title')} body={t('landing.act6_body')} background="bg-gradient-to-br from-emerald-900/40 to-stone-900" />
          </div>
        </div>
      </section>

      {/* ═══════════════════════ AMENITIES ═══════════════════════ */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
        <div className="text-center mb-12" data-reveal>
          <div className="text-amber-400 text-xs uppercase tracking-[0.3em] mb-2">{t('landing.amenities_label')}</div>
          <h2 className="font-serif text-4xl text-stone-100">{t('landing.amenities_title')}</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {AMENITIES.map((a, i) => (
            <AmenityCard key={a.title} icon={a.icon} title={a.title} desc={a.desc} delay={i * 60} />
          ))}
        </div>
      </section>

      {/* ═══════════════════════ REVIEWS ═══════════════════════ */}
      <section className="bg-stone-900/50 border-y border-stone-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
          <div className="text-center mb-12" data-reveal>
            <div className="text-amber-400 text-xs uppercase tracking-[0.3em] mb-2">{t('landing.reviews_label')}</div>
            <div className="font-serif text-3xl text-stone-100">
              4.1 <span className="text-amber-400">★</span>&nbsp;
              <span className="text-stone-500 text-base">{t('landing.reviews_rating')}</span>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Review text={t('landing.review1_text')} author={t('landing.review1_author')} delay={0} />
            <Review text={t('landing.review2_text')} author={t('landing.review2_author')} delay={120} />
            <Review text={t('landing.review3_text')} author={t('landing.review3_author')} delay={240} />
          </div>
        </div>
      </section>

      {/* ═══════════════════════ QUOTE ═══════════════════════ */}
      <section className="max-w-3xl mx-auto px-4 py-24 text-center" data-reveal>
        <div className="text-amber-500/30 font-serif text-8xl leading-none select-none mb-2" aria-hidden>"</div>
        <blockquote className="font-serif text-2xl sm:text-3xl text-stone-200 leading-relaxed -mt-6">
          {t('landing.quote')}
        </blockquote>
        <div className="text-amber-400 text-xs uppercase tracking-[0.4em] mt-6">
          {t('landing.house_rule')}
        </div>
        {/* Decorative amber line */}
        <div className="mt-6 mx-auto h-px w-24" style={{
          background: 'linear-gradient(to right, transparent, rgba(201,162,39,0.6), transparent)'
        }} />
      </section>

      {/* ═══════════════════════ CTA STRIP ═══════════════════════ */}
      <section
        className="relative overflow-hidden border-t border-b border-stone-800"
        style={{ background: 'linear-gradient(135deg, #0c0a09 0%, #1a1208 50%, #0c0a09 100%)' }}
      >
        {/* Ambient glow */}
        <div aria-hidden className="absolute inset-0 opacity-20"
          style={{ background: 'radial-gradient(ellipse at center, rgba(201,162,39,0.3) 0%, transparent 70%)' }} />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-14 flex flex-col sm:flex-row items-center justify-between gap-6" data-reveal>
          <div>
            <div className="font-serif text-3xl text-amber-400">{t('landing.cta_title')}</div>
            <div className="text-stone-400 text-sm mt-2">{t('landing.cta_desc')}</div>
          </div>
          <Link
            to="/order"
            className="btn-shine px-8 py-4 rounded-full bg-amber-500 text-stone-900 font-semibold text-lg hover:bg-amber-400 transition-all duration-300 hover:scale-105 hover:shadow-xl hover:shadow-amber-500/30 animate-glow-pulse"
          >
            {t('landing.order_now')}
          </Link>
        </div>
      </section>
    </div>
  );
}
