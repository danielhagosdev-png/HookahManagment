import { useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import HookahIcon from './HookahIcon.jsx';
import Logo from './Logo.jsx';
import QuickGuide from './QuickGuide.jsx';

const NAV = [
  { to: '/admin',                    label: 'Dashboard',          icon: '◉',   end: true },
  // HR
  { to: '/admin/employees',          label: 'Employees',          icon: '👥' },
  { to: '/admin/attendance',         label: 'Attendance',         icon: '🕒' },
  { to: '/admin/leaves',             label: 'Leaves',             icon: '✈️' },
  // Operations
  { to: '/admin/cleaning',           label: 'Cleaning Zones',     icon: '🧹' },
  { to: '/admin/floor-layout',       label: 'Floor Layout',       icon: '🗺️' },
  { to: '/admin/equipment',          label: 'Equipment',          icon: '🔧' },
  { to: '/admin/equipment-health',   label: 'Equipment Health',   icon: '🩺' },
  { to: '/admin/incidents',          label: 'Incidents',          icon: '⚠️' },
  { to: '/admin/checklists',         label: 'Checklists',         icon: '✅' },
  // Inventory & Finance
  { to: '/admin/inventory',          label: 'Inventory',          icon: '📦' },
  { to: '/admin/deliveries',         label: 'Deliveries',         icon: '🚛' },
  { to: '/admin/suppliers',          label: 'Suppliers',          icon: '🚚' },
  { to: '/admin/expenses',           label: 'Expenses',           icon: '💸' },
  // Payroll
  { to: '/admin/payroll',            label: 'Payroll',            icon: '💰' },
  { to: '/admin/salary-report',      label: 'Salary Report',      icon: '📈' },
  // Customers
  { to: '/admin/customers',          label: 'Customers',          icon: '👤' },
  { to: '/admin/loyalty',            label: 'Loyalty',            icon: '⭐' },
  { to: '/admin/reservations',       label: 'Reservations',       icon: '📅' },
  { to: '/admin/feedback',           label: 'Feedback',           icon: '💬' },
  // Reports
  { to: '/admin/reports',            label: 'Reports',            icon: '📊' },
  { to: '/admin/daily-summary',      label: 'Daily Summary',      icon: '🌙' },
  { to: '/admin/waiter-performance', label: 'Waiter Performance', icon: '🏆' },
  { to: '/admin/audit',              label: 'Audit Log',          icon: '📋' },
  { to: '/admin/settings',          label: 'Settings',            icon: '⚙️' },
  { to: '/admin/quick-guide',       label: 'Quick Guide',         icon: '❓' },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [guideOpen, setGuideOpen] = useState(false);

  // Derive page title from current route
  const activeNav = NAV.find((n) =>
    n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)
  );

  const handleLogout = () => { logout(); navigate('/login', { replace: true }); };

  return (
    <div className="min-h-screen flex text-slate-100" style={{ background: '#0d1117' }}>

      {/* ── Sidebar ── */}
      <aside
        className="w-60 shrink-0 flex flex-col"
        style={{
          background: 'linear-gradient(180deg, #161b22 0%, #0d1117 100%)',
          borderRight: '1px solid rgba(201,162,39,0.10)',
          boxShadow: '4px 0 32px rgba(0,0,0,0.4)',
        }}
      >
        {/* Brand */}
        <div
          className="px-4 py-4 flex items-center justify-center"
          style={{ borderBottom: '1px solid rgba(201,162,39,0.10)' }}
        >
          <Logo
            width={172}
            style={{
              filter: 'drop-shadow(0 0 8px rgba(201,162,39,0.25))',
              animation: 'fadeIn 0.6s ease both',
            }}
          />
        </div>

        {/* Nav */}
        <nav className="flex-1 px-2 py-4 space-y-0.5 overflow-y-auto">
          {NAV.map((n, i) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) => [
                'flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all duration-200 group',
                isActive
                  ? 'text-amber-300 font-medium'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/5',
              ].join(' ')}
              style={({ isActive }) => ({
                animation: `sidebarItem 0.35s ease both`,
                animationDelay: `${i * 28}ms`,
                background: isActive
                  ? 'linear-gradient(90deg, rgba(201,162,39,0.18) 0%, rgba(201,162,39,0.06) 100%)'
                  : undefined,
                borderLeft: isActive ? '2px solid rgba(201,162,39,0.7)' : '2px solid transparent',
              })}
            >
              {({ isActive }) => (
                <>
                  <span
                    className="text-base w-5 text-center transition-transform duration-200 group-hover:scale-110"
                    style={{ filter: isActive ? 'drop-shadow(0 0 6px rgba(201,162,39,0.6))' : undefined }}
                  >
                    {n.icon}
                  </span>
                  <span>{n.label}</span>
                  {isActive && (
                    <span
                      aria-hidden
                      className="ml-auto w-1.5 h-1.5 rounded-full bg-amber-400"
                      style={{ boxShadow: '0 0 6px rgba(201,162,39,0.8)' }}
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Footer */}
        <div
          className="px-4 py-3 text-[10px] text-slate-600"
          style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}
        >
          v0.1 · internal
        </div>
      </aside>

      {/* ── Main area ── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Header */}
        <header
          className="px-6 py-3 flex items-center justify-between"
          style={{
            background: 'rgba(13,17,23,0.85)',
            backdropFilter: 'blur(12px)',
            borderBottom: '1px solid rgba(201,162,39,0.08)',
            position: 'sticky', top: 0, zIndex: 40,
            boxShadow: '0 2px 16px rgba(0,0,0,0.4)',
          }}
        >
          {/* Page breadcrumb */}
          <div className="flex items-center gap-2 text-sm">
            <span className="text-slate-500">Management</span>
            {activeNav && (
              <>
                <span className="text-slate-700">/</span>
                <span className="text-amber-400 font-medium">{activeNav.label}</span>
              </>
            )}
          </div>

          {/* User + actions */}
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-medium text-slate-100">{user?.name}</div>
              <div className="text-xs text-slate-500 capitalize">{user?.role}</div>
            </div>

            {/* Help / Quick Guide button */}
            <button
              onClick={() => setGuideOpen(true)}
              title="Quick Guide (?)"
              aria-label="Open quick guide"
              className="w-8 h-8 flex items-center justify-center rounded-lg font-bold text-sm transition-all duration-200 hover:scale-105"
              style={{
                background: 'rgba(201,162,39,0.12)',
                border: '1px solid rgba(201,162,39,0.3)',
                color: '#c9a227',
              }}
            >
              ?
            </button>

            <button
              onClick={handleLogout}
              className="text-xs px-3.5 py-1.5 rounded-lg transition-all duration-200 hover:scale-105"
              style={{
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.08)',
                color: '#94a3b8',
              }}
            >
              Sign out
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>

      {/* Quick Guide modal */}
      {guideOpen && <QuickGuide modal onClose={() => setGuideOpen(false)} />}
    </div>
  );
}
