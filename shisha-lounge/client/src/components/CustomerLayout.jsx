import { Link, NavLink, Outlet } from 'react-router-dom';
import HookahIcon from './HookahIcon.jsx';

const linkBase = 'text-sm font-medium tracking-wide transition-colors';
const linkInactive = 'text-stone-300 hover:text-amber-400';
const linkActive   = 'text-amber-400';

function GuestNav({ to, children, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `${linkBase} ${isActive ? linkActive : linkInactive}`
      }
    >
      {children}
    </NavLink>
  );
}

export default function CustomerLayout() {
  return (
    <div className="min-h-full bg-stone-950 text-stone-100 flex flex-col">
      <header className="bg-stone-950/90 backdrop-blur border-b border-stone-800 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 shrink-0">
            <img
              src="/hookah.jpg"
              alt="hookah"
              width={40}
              height={40}
              style={{ objectFit: 'cover', borderRadius: '50%', border: '1px solid rgba(201,162,39,0.5)' }}
            />
            <div>
              <div className="font-serif text-xl leading-tight tracking-wide text-amber-400">
                Bab el Hara
              </div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-stone-400 leading-none">
                Hookah Lounge · Ottawa
              </div>
            </div>
          </Link>

          <nav className="hidden sm:flex items-center gap-6">
            <GuestNav to="/" end>Home</GuestNav>
            <GuestNav to="/menu">Menu</GuestNav>
            <GuestNav to="/order">Order at Table</GuestNav>
            <GuestNav to="/loyalty">Loyalty</GuestNav>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <a
              href="tel:+16135550100"
              className="hidden md:inline-block text-xs text-stone-400 hover:text-amber-400"
            >
              (613) 555-0100
            </a>
            <Link
              to="/login"
              className="text-xs sm:text-sm px-3 py-1.5 rounded-full border border-stone-700 text-stone-200 hover:border-amber-500 hover:text-amber-400 transition-colors"
              title="Sign in if you're staff or a manager"
            >
              Staff sign-in
            </Link>
          </div>
        </div>

        {/* On small screens, show the nav as a second row */}
        <nav className="sm:hidden flex items-center justify-center gap-5 pb-3">
          <GuestNav to="/" end>Home</GuestNav>
          <GuestNav to="/menu">Menu</GuestNav>
          <GuestNav to="/order">Order</GuestNav>
          <GuestNav to="/loyalty">Loyalty</GuestNav>
        </nav>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-stone-950 border-t border-stone-800 mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
          <div>
            <div className="font-serif text-amber-400 text-xl mb-1">Bab el Hara</div>
            <div className="text-stone-400">
              A relaxed corner of old-world hospitality in Ottawa — premium shisha,
              mint tea, and the kind of patio you don't want to leave.
            </div>
          </div>
          <div>
            <div className="font-semibold mb-1">Hours</div>
            <div className="text-stone-400">Daily · 12 pm – 2 am</div>
            <div className="text-xs text-stone-500 mt-2">Last seating one hour before close.</div>
          </div>
          <div>
            <div className="font-semibold mb-1">Visit us</div>
            <div className="text-stone-400">123 Example St</div>
            <div className="text-stone-400">Ottawa, ON</div>
            <a
              href="tel:+16135550100"
              className="block text-stone-400 hover:text-amber-400 mt-1"
            >
              (613) 555-0100
            </a>
            <Link to="/login" className="inline-block mt-3 text-xs text-stone-500 hover:text-amber-400">
              Staff sign in →
            </Link>
          </div>
        </div>
        <div className="border-t border-stone-800">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 text-xs text-stone-500 flex justify-between">
            <span>© Bab el Hara · Ottawa</span>
            <span>Cash &amp; card accepted</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
