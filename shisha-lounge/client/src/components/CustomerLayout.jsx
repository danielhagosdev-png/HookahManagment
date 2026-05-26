import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import HookahIcon from './HookahIcon.jsx';
import LanguageSwitcher from './LanguageSwitcher.jsx';

const linkBase = 'text-sm font-medium tracking-wide transition-colors';
const linkInactive = 'text-stone-300 hover:text-amber-400';
const linkActive   = 'text-amber-400';

function GuestNav({ to, children, end }) {
  return (
    <NavLink to={to} end={end}
      className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
    >
      {children}
    </NavLink>
  );
}

function SocialIcon({ href, label, path }) {
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
      className="text-stone-500 hover:text-amber-400 transition-colors">
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path d={path} />
      </svg>
    </a>
  );
}

const IG_PATH = 'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z';
const TW_PATH = 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.737-8.835L1.254 2.25H8.08l4.259 5.63L18.244 2.25zm-1.161 17.52h1.833L7.084 4.126H5.117z';
const FB_PATH = 'M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z';

export default function CustomerLayout() {
  const { t, i18n } = useTranslation();
  const [social, setSocial] = useState({});

  useEffect(() => {
    fetch('/api/public/social').then((r) => r.json()).then(setSocial).catch(() => {});
  }, []);

  // Apply dir=rtl for Arabic
  useEffect(() => {
    document.documentElement.dir  = i18n.language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = i18n.language || 'en';
  }, [i18n.language]);

  return (
    <div className="min-h-full bg-stone-950 text-stone-100 flex flex-col">
      <header className="bg-stone-950/90 backdrop-blur border-b border-stone-800 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 shrink-0">
            <img src="/hookah.jpg" alt="hookah" width={40} height={40}
              style={{ objectFit: 'cover', borderRadius: '50%', border: '1px solid rgba(201,162,39,0.5)' }} />
            <div>
              <div className="font-serif text-xl leading-tight tracking-wide text-amber-400">Bab el Hara</div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-stone-400 leading-none">Hookah Lounge · Ottawa</div>
            </div>
          </Link>

          <nav className="hidden sm:flex items-center gap-6">
            <GuestNav to="/" end>{t('nav.home')}</GuestNav>
            <GuestNav to="/menu">{t('nav.menu')}</GuestNav>
            <GuestNav to="/order">{t('nav.order')}</GuestNav>
            <GuestNav to="/loyalty">{t('nav.loyalty')}</GuestNav>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSwitcher />
            <a href="tel:+16135550100" className="hidden md:inline-block text-xs text-stone-400 hover:text-amber-400">
              (613) 555-0100
            </a>
            <Link to="/login"
              className="text-xs sm:text-sm px-3 py-1.5 rounded-full border border-stone-700 text-stone-200 hover:border-amber-500 hover:text-amber-400 transition-colors"
              title="Sign in if you're staff or a manager"
            >
              {t('nav.staff_signin')}
            </Link>
          </div>
        </div>

        <nav className="sm:hidden flex items-center justify-center gap-5 pb-3">
          <GuestNav to="/" end>{t('nav.home')}</GuestNav>
          <GuestNav to="/menu">{t('nav.menu')}</GuestNav>
          <GuestNav to="/order">{t('nav.order')}</GuestNav>
          <GuestNav to="/loyalty">{t('nav.loyalty')}</GuestNav>
        </nav>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-stone-950 border-t border-stone-800 mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
          <div>
            <div className="font-serif text-amber-400 text-xl mb-1">Bab el Hara</div>
            <div className="text-stone-400">{t('footer.tagline')}</div>
          </div>
          <div>
            <div className="font-semibold mb-1">{t('footer.hours_title')}</div>
            <div className="text-stone-400">{t('footer.hours_value')}</div>
            <div className="text-xs text-stone-500 mt-2">{t('footer.last_seating')}</div>
          </div>
          <div>
            <div className="font-semibold mb-1">{t('footer.visit_title')}</div>
            <div className="text-stone-400">123 Example St</div>
            <div className="text-stone-400">Ottawa, ON</div>
            <a href="tel:+16135550100" className="block text-stone-400 hover:text-amber-400 mt-1">
              (613) 555-0100
            </a>
            <Link to="/login" className="inline-block mt-3 text-xs text-stone-500 hover:text-amber-400">
              {t('nav.staff_signin')} →
            </Link>
          </div>
        </div>
        <div className="border-t border-stone-800">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 text-xs text-stone-500 flex justify-between">
            <span>© {new Date().getFullYear()} Bab El Hara · Ottawa</span>
            <div className="flex items-center gap-4">
              <SocialIcon href={social.instagram} label="Instagram" path={IG_PATH} />
              <SocialIcon href={social.twitter}   label="Twitter"   path={TW_PATH} />
              <SocialIcon href={social.facebook}  label="Facebook"  path={FB_PATH} />
              <span>{t('footer.cash_card')}</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
