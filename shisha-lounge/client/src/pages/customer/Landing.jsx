import { Link } from 'react-router-dom';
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
          <div className="text-amber-400 text-xs uppercase tracking-[0.4em] mb-3">Ottawa · Bank St</div>
          <h1 className="font-serif text-5xl sm:text-7xl tracking-wide text-amber-400 mb-4 drop-shadow">
            Bab el Hara
          </h1>
          <p className="text-stone-200 max-w-xl mx-auto text-lg leading-relaxed">
            A quiet door into old-world hospitality. Pull up a chair, pick a flavor,
            and let the evening take its time.
          </p>
          <div className="mt-10 flex flex-wrap gap-3 justify-center">
            <Link
              to="/menu"
              className="px-6 py-3 rounded-full bg-amber-500 text-stone-900 font-semibold hover:bg-amber-400 transition-colors"
            >
              Browse the menu
            </Link>
            <Link
              to="/order"
              className="px-6 py-3 rounded-full border border-stone-100/40 text-stone-100 hover:border-amber-500 hover:text-amber-400 transition-colors backdrop-blur"
            >
              Order at your table
            </Link>
          </div>
          <div className="mt-10 text-xs text-stone-400">
            123 Example St, Ottawa &nbsp;·&nbsp;
            <a href="tel:+16135550100" className="hover:text-amber-400">(613) 555-0100</a>
            &nbsp;·&nbsp; Open daily 12 pm – 2 am
          </div>
        </div>
      </section>

      {/* ===================== Three pillars ===================== */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <FeatureCard
            image="/hookahsmoke.jpg"
            emoji="💨"
            title="Premium shisha"
            tall
            contain
            body="Hand-picked flavors from the classics to seasonal specials. Coal lit on order, hose adjusted by people who actually care about the smoke."
          />
          <FeatureCard
            image="/lounge worth lingering in.jpg"
            emoji="🫖"
            title="A lounge worth lingering in"
            tall
            body="Low light, deep seats, a patio when the weather plays nice. Bring a friend or come alone — both work."
          />
          <FeatureCard
            image={IMAGES.coffee}
            emoji="☕"
            title="Tea, coffee & company"
            tall
            body="Turkish coffee done the right way, fresh mint tea, mocktails and small plates. We don't rush you out at closing time."
          />
        </div>
      </section>

      {/* ===================== Things to do ===================== */}
      <section className="bg-stone-900 border-y border-stone-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
          <div className="text-center mb-10">
            <div className="text-amber-400 text-xs uppercase tracking-[0.3em] mb-2">Make a night of it</div>
            <h2 className="font-serif text-4xl text-stone-100">Things to do</h2>
            <p className="text-stone-400 mt-3 max-w-2xl mx-auto">
              We've got more than smoke. Whether you came to compete, to dance, or just to watch the game with friends — the table is yours.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <ActivityCard
              image={IMAGES.cards}
              emoji="🃏"
              title="15+ card games"
              body="From Tarneeb and Hand to Concan, Hearts, Spades and Whist. Ask the staff to bring a deck — house deck on every table on request."
            />
            <ActivityCard
              image={IMAGES.dice}
              emoji="🎲"
              title="Ludo & dice games"
              body="A classic Ludo board, dice cup and dominoes always within reach. Perfect for a long, lazy game while the shisha works its magic."
            />
            <ActivityCard
              image={IMAGES.chess}
              emoji="♟️"
              title="Chess"
              body="Tournament-grade boards and pieces. Whether you're a beginner or you came to spar, you'll find a worthy opponent here most nights."
            />
            <ActivityCard
              image={IMAGES.soccer}
              emoji="⚽"
              title="Live soccer screenings"
              body="Big screens, the best fixtures, the right crowd. Premier League, Champions League, World Cup — if it's on, we're showing it."
            />
            <ActivityCard
              image="/smokeDj.jpg"
              emoji="🎧"
              title="DJ nights"
              body="A resident DJ spins on weekends — Arabic classics, modern house and everything in between. Late-night vibe without the dance-floor crush."
            />
            <ActivityCard
              image="/patiohookah.jpg"
              emoji="🌿"
              title="Patio season"
              body="When the weather plays nice, the patio is the best seat in Ottawa. First come, first served — or call ahead and we'll save one."
              background="bg-gradient-to-br from-emerald-900/40 to-stone-900"
            />
          </div>
        </div>
      </section>

      {/* ===================== Amenities ===================== */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center mb-10">
          <div className="text-amber-400 text-xs uppercase tracking-[0.3em] mb-2">Everything you need</div>
          <h2 className="font-serif text-4xl text-stone-100">Why Bab el Hara?</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { icon: '🅿️', title: 'Free Parking',      desc: 'Spacious lot right behind the lounge, no fees ever.' },
            { icon: '📶', title: 'Free WiFi',          desc: 'High-speed, no time limits. Just connect and go.' },
            { icon: '🚫', title: 'Alcohol-Free',       desc: 'Family-friendly environment — everyone is welcome.' },
            { icon: '🎧', title: 'DJ & Live Music',    desc: 'Resident DJ spins Friday & Saturday evenings.' },
            { icon: '📚', title: 'Quiet Study Zone',   desc: 'Peaceful daytime atmosphere — bring your laptop.' },
            { icon: '🔥', title: 'Outdoor Fire Pits',  desc: 'Gather around the fire under the stars all summer.' },
            { icon: '📍', title: 'Prime Location',     desc: 'Right on Bank Street, steps from downtown Ottawa.' },
            { icon: '🎲', title: 'Board Games Library',desc: 'Chess, Ludo, cards, dice & more — free to play.' },
          ].map((a) => (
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
          <div className="text-amber-400 text-xs uppercase tracking-[0.3em] mb-2">From our guests</div>
          <div className="font-serif text-3xl text-stone-100">
            4.1 ★ &nbsp;<span className="text-stone-500 text-base">on Google · 600+ reviews</span>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <Review
            text="Extremely friendly staff and great vibes. They showed us how to use the hookahs and were very attentive. Best hookah lounge in the Ottawa region by far."
            author="Hans G."
          />
          <Review
            text="Great ambiance and very well maintained by manager/owner and staff."
            author="Local guide"
          />
          <Review
            text="Still maintaining the old vibes which is good. The mint tea is good."
            author="Fawaaz A."
          />
        </div>
      </section>

      {/* ===================== Quote ===================== */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
        <blockquote className="font-serif text-2xl sm:text-3xl text-stone-200 leading-relaxed">
          “The best conversations happen when the smoke is slow and the night is long.”
        </blockquote>
        <div className="text-amber-400 text-xs uppercase tracking-[0.3em] mt-4">House Rule No. 1</div>
      </section>

      {/* ===================== CTA strip ===================== */}
      <section className="bg-stone-900 border-t border-b border-stone-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <div className="font-serif text-2xl text-amber-400">Already at the lounge?</div>
            <div className="text-stone-400 text-sm mt-1">
              Order without flagging down a server. Your tab updates in real time.
            </div>
          </div>
          <Link
            to="/order"
            className="px-6 py-3 rounded-full bg-amber-500 text-stone-900 font-semibold hover:bg-amber-400 transition-colors"
          >
            Order now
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
