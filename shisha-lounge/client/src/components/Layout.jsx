import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { api, loungeErrorMessage } from '../api/client';
import HookahIcon from './HookahIcon.jsx';

function NavItem({ to, children }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        [
          'relative px-3.5 py-2 rounded-lg text-sm font-medium transition-all duration-200',
          isActive
            ? 'text-stone-900 bg-amber-500 shadow-md shadow-amber-500/30'
            : 'text-stone-300 hover:text-stone-100 hover:bg-stone-700/50',
        ].join(' ')
      }
    >
      {({ isActive }) => (
        <>
          {children}
          {isActive && (
            <span
              aria-hidden
              style={{
                position: 'absolute', inset: 0, borderRadius: 8,
                background: 'rgba(255,255,255,0.15)',
                animation: 'fadeIn 0.2s ease',
                pointerEvents: 'none',
              }}
            />
          )}
        </>
      )}
    </NavLink>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [shift, setShift] = useState(null);
  const [shiftChecked, setShiftChecked] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  /* Shrink nav on scroll */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const loadShift = useCallback(async () => {
    try { setShift(await api.get('/api/attendance/me/current')); }
    catch { /* non-fatal */ }
    finally { setShiftChecked(true); }
  }, []);

  useEffect(() => { loadShift(); }, [loadShift]);

  const clockIn = async () => {
    try { await api.post('/api/attendance/clock-in', {}); await loadShift(); }
    catch (e) { alert(loungeErrorMessage(e)); }
  };

  const handleLogout = async () => {
    if (shift) { try { await api.post('/api/attendance/clock-out', {}); } catch { /* ignore */ } }
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-full flex flex-col">
      {/* ── Glass header ── */}
      <header
        style={{
          position: 'sticky', top: 0, zIndex: 50,
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          background: scrolled
            ? 'rgba(18,15,12,0.92)'
            : 'rgba(30,24,18,0.80)',
          borderBottom: '1px solid rgba(201,162,39,0.12)',
          boxShadow: scrolled ? '0 4px 24px rgba(0,0,0,0.5)' : 'none',
          transition: 'background 0.3s ease, box-shadow 0.3s ease',
          animation: 'navSlide 0.4s ease both',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className="animate-float-y shrink-0"
              style={{ animationDuration: '5s', filter: 'drop-shadow(0 0 8px rgba(201,162,39,0.5))' }}
            >
              <HookahIcon size={32} />
            </div>
            <div>
              <span
                className="font-serif font-semibold tracking-wide text-amber-400"
                style={{ lineHeight: 1 }}
              >
                Bab el Hara
              </span>
              <span
                className="block text-[9px] uppercase tracking-[0.25em] text-stone-500"
                style={{ lineHeight: 1, marginTop: 1 }}
              >
                Staff Portal
              </span>
            </div>
          </div>

          {/* Nav links */}
          <nav className="flex items-center gap-1 flex-wrap">
            <NavItem to="/staff/tables">Tables</NavItem>
            <NavItem to="/staff/board">Prep Board</NavItem>
            <NavItem to="/staff/me">My Dashboard</NavItem>
            {(user?.role === 'manager' || user?.role === 'admin') && (
              <>
                <NavItem to="/staff/admin/menu">Menu</NavItem>
                <NavItem to="/admin">Management ⚙</NavItem>
              </>
            )}
          </nav>

          {/* Right controls */}
          <div className="flex items-center gap-3 shrink-0">
            {/* Clock-in button — pulses when not clocked in */}
            {shiftChecked && !shift && (
              <button
                onClick={clockIn}
                className="relative text-xs px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-900 font-semibold transition-all duration-200 hover:scale-105"
                style={{ boxShadow: '0 0 0 0 rgba(201,162,39,0.5)' }}
                title="You're not clocked in yet"
              >
                {/* Ping ring */}
                <span
                  aria-hidden
                  style={{
                    position: 'absolute', inset: 0, borderRadius: 8,
                    border: '2px solid rgba(201,162,39,0.7)',
                    animation: 'ping-slow 1.6s ease-out infinite',
                    pointerEvents: 'none',
                  }}
                />
                Clock in
              </button>
            )}

            {/* On-shift badge */}
            {shift && (
              <span
                className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border"
                style={{
                  background: 'rgba(16,185,129,0.1)',
                  borderColor: 'rgba(16,185,129,0.35)',
                  color: '#6ee7b7',
                }}
                title={`On shift since ${new Date(shift.clocked_in_at).toLocaleString()}`}
              >
                {/* Pulsing green dot */}
                <span className="ping-dot" style={{ width: 6, height: 6, borderRadius: '50%', background: '#34d399', flexShrink: 0 }} />
                On shift
              </span>
            )}

            {/* User info */}
            <div className="text-right hidden sm:block">
              <div className="text-sm font-medium text-stone-100">{user?.name}</div>
              <div className="text-xs text-stone-500 capitalize">{user?.role}</div>
            </div>

            {/* Sign out */}
            <button
              onClick={handleLogout}
              className="text-sm px-3 py-1.5 rounded-lg transition-all duration-200 hover:scale-105"
              style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)' }}
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        <Outlet />
      </main>
    </div>
  );
}
