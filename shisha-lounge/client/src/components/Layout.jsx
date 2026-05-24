import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { api, loungeErrorMessage } from '../api/client';

const linkBase =
  'px-3 py-2 rounded-md text-sm font-medium transition-colors';
const linkInactive = 'text-brand-100 hover:bg-brand-700';
const linkActive   = 'bg-amber-500 text-brand-900';

function NavItem({ to, children }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `${linkBase} ${isActive ? linkActive : linkInactive}`
      }
    >
      {children}
    </NavLink>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [shift, setShift] = useState(null);
  const [shiftChecked, setShiftChecked] = useState(false);

  const loadShift = useCallback(async () => {
    try {
      const s = await api.get('/api/attendance/me/current');
      setShift(s);
    } catch { /* non-fatal */ }
    finally { setShiftChecked(true); }
  }, []);

  useEffect(() => { loadShift(); }, [loadShift]);

  const clockIn = async () => {
    try { await api.post('/api/attendance/clock-in', {}); await loadShift(); }
    catch (e) { alert(loungeErrorMessage(e)); }
  };

  const handleLogout = async () => {
    // Auto-clock-out on logout if currently on shift (best-effort, ignore errors).
    if (shift) {
      try { await api.post('/api/attendance/clock-out', {}); } catch { /* ignore */ }
    }
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-full flex flex-col">
      <header className="bg-brand-800 border-b border-brand-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🪔</span>
            <span className="font-semibold tracking-wide">Bab el Hara</span>
            <span className="text-xs text-brand-200 uppercase tracking-widest">Staff</span>
          </div>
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
          <div className="flex items-center gap-3">
            {shiftChecked && !shift && (
              <button
                onClick={clockIn}
                className="text-xs px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-600 text-brand-900 font-semibold"
                title="You're not clocked in yet"
              >
                Clock in
              </button>
            )}
            {shift && (
              <span
                className="text-xs px-2 py-1 rounded bg-emerald-700/50 border border-emerald-500/40 text-emerald-100"
                title={`On shift since ${new Date(shift.clocked_in_at).toLocaleString()}`}
              >
                On shift
              </span>
            )}
            <div className="text-right">
              <div className="text-sm font-medium">{user?.name}</div>
              <div className="text-xs text-brand-200 capitalize">{user?.role}</div>
            </div>
            <button
              onClick={handleLogout}
              className="text-sm px-3 py-1.5 rounded-md bg-brand-700 hover:bg-brand-600"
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
