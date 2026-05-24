// Sidebar layout for the internal management dashboard.

import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const NAV = [
  { to: '/admin',              label: 'Dashboard',     icon: '◉',   end: true },
  // HR
  { to: '/admin/employees',    label: 'Employees',     icon: '👥' },
  { to: '/admin/attendance',   label: 'Attendance',    icon: '🕒' },
  { to: '/admin/leaves',       label: 'Leaves',        icon: '✈️' },
  // Operations
  { to: '/admin/cleaning',     label: 'Cleaning Zones', icon: '🧹' },
  { to: '/admin/floor-layout', label: 'Floor Layout',  icon: '🗺️' },
  { to: '/admin/equipment',        label: 'Equipment',       icon: '🔧' },
  { to: '/admin/equipment-health', label: 'Equipment Health',icon: '🩺' },
  { to: '/admin/incidents',    label: 'Incidents',     icon: '⚠️' },
  { to: '/admin/checklists',   label: 'Checklists',    icon: '✅' },
  // Inventory & Finance
  { to: '/admin/inventory',     label: 'Inventory',      icon: '📦' },
  { to: '/admin/deliveries',    label: 'Deliveries',     icon: '🚛' },
  { to: '/admin/suppliers',     label: 'Suppliers',      icon: '🚚' },
  { to: '/admin/expenses',      label: 'Expenses',       icon: '💸' },
  // Payroll
  { to: '/admin/payroll',       label: 'Payroll',        icon: '💰' },
  { to: '/admin/salary-report', label: 'Salary Report',  icon: '📈' },
  // Customers
  { to: '/admin/customers',    label: 'Customers',     icon: '👤' },
  { to: '/admin/loyalty',      label: 'Loyalty',       icon: '⭐' },
  { to: '/admin/reservations', label: 'Reservations',  icon: '📅' },
  { to: '/admin/feedback',     label: 'Feedback',      icon: '💬' },
  // Reports & Admin
  { to: '/admin/reports',            label: 'Reports',           icon: '📊' },
  { to: '/admin/daily-summary',      label: 'Daily Summary',     icon: '🌙' },
  { to: '/admin/waiter-performance', label: 'Waiter Performance',icon: '🏆' },
  { to: '/admin/audit',        label: 'Audit Log',     icon: '📋' },
  { to: '/admin/settings',     label: 'Settings',      icon: '⚙️' },
];

const linkBase   = 'flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors';
const linkIdle   = 'text-slate-300 hover:bg-slate-700/60';
const linkActive = 'bg-amber-500/20 text-amber-300 border-l-2 border-amber-500';

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-slate-900 text-slate-100">
      <aside className="w-60 shrink-0 bg-slate-800 border-r border-slate-700 flex flex-col">
        <div className="px-4 py-5 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🪔</span>
            <div>
              <div className="font-serif text-lg text-amber-400 leading-tight">Bab el Hara</div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-slate-400 leading-none">
                Management
              </div>
            </div>
          </div>
        </div>
        <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkIdle}`}
            >
              <span className="text-base w-5 text-center">{n.icon}</span>
              <span>{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="px-3 py-3 border-t border-slate-700 text-xs text-slate-500">
          v0.1 · internal
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-slate-800/80 border-b border-slate-700 px-6 py-3 flex items-center justify-between">
          <div className="text-sm text-slate-400">Internal management</div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-sm font-medium">{user?.name}</div>
              <div className="text-xs text-slate-400 capitalize">{user?.role}</div>
            </div>
            <button
              onClick={handleLogout}
              className="text-xs px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600"
            >
              Sign out
            </button>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
