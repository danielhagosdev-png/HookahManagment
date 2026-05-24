// Sticky bottom navigation bar for mobile — customer-facing pages only.
// Hides on md+ screens (top nav is visible there).

import { NavLink, useNavigate } from 'react-router-dom';

const NAV = [
  { to: '/',     label: 'Home',       icon: '🏠', end: true },
  { to: '/menu', label: 'Menu',       icon: '📋' },
  { to: '/order',label: 'Order',      icon: '💨' },
  { to: '/call', label: 'Call Waiter',icon: '🔔' },
];

export default function StickyBottomNav({ onWifi }) {
  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex items-stretch"
      style={{
        background: 'rgba(13,13,13,0.97)',
        backdropFilter: 'blur(16px)',
        borderTop: '1px solid rgba(201,162,39,0.2)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {NAV.map(({ to, label, icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            `flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-semibold transition-colors ${
              isActive ? 'text-amber-400' : 'text-stone-500 hover:text-stone-300'
            }`
          }
        >
          <span className="text-lg leading-none">{icon}</span>
          <span>{label}</span>
        </NavLink>
      ))}

      {/* WiFi tile — not a route, triggers modal */}
      {onWifi && (
        <button
          onClick={onWifi}
          className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-semibold text-stone-500 hover:text-stone-300 transition-colors"
        >
          <span className="text-lg leading-none">📶</span>
          <span>WiFi</span>
        </button>
      )}
    </nav>
  );
}
