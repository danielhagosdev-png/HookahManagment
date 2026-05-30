// Admin dashboard — summary cards + revenue chart + payment breakdown.

import { useEffect, useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { api } from '../../api/client';
import { getSocket } from '../../api/socket';
import { SkeletonDashboard } from '../../components/Skeleton.jsx';
import {
  isSoundEnabled, setSoundEnabled,
  playNewOrder, playTableUpdate, playWaiterCall, playCleaningOverdue,
} from '../../utils/SoundManager';

function money(cents) { return `$${((cents || 0) / 100).toFixed(2)}`; }

// Shift = 12:00 PM today → 2:00 AM next day (or yesterday noon if it's before 2am now).
function shiftStart() {
  const d = new Date();
  if (d.getHours() < 2) d.setDate(d.getDate() - 1);
  d.setHours(12, 0, 0, 0);
  return d;
}
function fmtShiftCleaned(last_cleaned_at) {
  if (!last_cleaned_at) return 'Not cleaned this shift';
  const t = new Date(last_cleaned_at);
  if (t < shiftStart()) return 'Not cleaned this shift';
  const time = t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1)  return `${time} · just now`;
  if (m < 60) return `${time} · ${m}m ago`;
  const h = Math.floor(m / 60), mm = m % 60;
  return `${time} · ${mm > 0 ? `${h}h ${mm}m ago` : `${h}h ago`}`;
}
function fmtDay(d) {
  if (!d) return '';
  const dt = new Date(d + 'T00:00:00');
  return dt.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' });
}

const METHOD_META = {
  cash:   { label: 'Cash',       color: '#2ecc71', icon: '💵' },
  card:   { label: 'Card',       color: '#3498db', icon: '💳' },
  loan:   { label: 'On Account', color: '#e67e22', icon: '📋' },
  mobile: { label: 'Mobile',     color: '#9b59b6', icon: '📱' },
  other:  { label: 'Other',      color: '#95a5a6', icon: '🔖' },
};

// Shared hover class — zoom + thick gold ring, no layout shift
const CARD_HOVER =
  'transition-all duration-200 hover:scale-[1.03] hover:ring-2 hover:ring-amber-500 ' +
  'hover:shadow-lg hover:shadow-amber-500/20 cursor-pointer select-none';

export default function Dashboard() {
  const [data,          setData]          = useState(null);
  const [revenue,       setRevenue]       = useState(null);
  const [comp,          setComp]          = useState(null);
  const [cleaningZones, setCleaningZones] = useState([]);
  const [newCust,       setNewCust]       = useState(null);
  const [activeStaff,   setActiveStaff]   = useState([]);
  const [team,          setTeam]          = useState([]);
  const [error,         setError]         = useState(null);
  const [refreshing,    setRefreshing]    = useState(false);
  const [soundOn,       setSoundOn]       = useState(isSoundEnabled());
  const [eodModal,      setEodModal]      = useState(false);
  const [eodRunning,    setEodRunning]    = useState(false);
  const [eodResult,     setEodResult]     = useState(null);
  // OUR TEAM visibility + filter
  const [showTeam,   setShowTeam]   = useState(false);
  const [teamFilter, setTeamFilter] = useState('all'); // 'all' | 'on_shift'

  const teamRef    = useRef(null);
  const revenueRef = useRef(null);
  const navigate   = useNavigate();

  const load = () => {
    setRefreshing(true);
    setError(null);
    Promise.all([
      api.get('/api/dashboard'),
      api.get('/api/dashboard/revenue-detail?date=today').catch(() => null),
      api.get('/api/dashboard/comparison').catch(() => null),
      api.get('/api/cleaning-zones/status').catch(() => []),
      api.get('/api/manager/new-customers-summary').catch(() => null),
      api.get('/api/dashboard/active-staff').catch(() => []),
      api.get('/api/dashboard/team').catch(() => []),
    ]).then(([d, r, c, cz, nc, as_, tm]) => {
      setData(d);
      setRevenue(r);
      setComp(c);
      setCleaningZones(cz || []);
      setNewCust(nc);
      setActiveStaff(as_ || []);
      setTeam(tm || []);
    }).catch((e) => {
      setError(e.message);
    }).finally(() => {
      setRefreshing(false);
    });
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Socket-driven sound notifications
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onNewOrder  = () => playNewOrder();
    const onTable     = () => playTableUpdate();
    const onCall      = () => playWaiterCall();
    const onOverdue   = () => playCleaningOverdue();
    socket.on('new_order',        onNewOrder);
    socket.on('orders:created',   onNewOrder);
    socket.on('table_updated',    onTable);
    socket.on('tables:updated',   onTable);
    socket.on('waiter_call',      onCall);
    socket.on('cleaning_overdue', onOverdue);
    return () => {
      socket.off('new_order',        onNewOrder);
      socket.off('orders:created',   onNewOrder);
      socket.off('table_updated',    onTable);
      socket.off('tables:updated',   onTable);
      socket.off('waiter_call',      onCall);
      socket.off('cleaning_overdue', onOverdue);
    };
  }, []);

  const handleEod = async () => {
    setEodRunning(true);
    try {
      const res = await api.post('/api/admin/end-of-day', {});
      setEodResult(res);
      setEodModal(false);
      await load();
    } catch (e) { alert(e.message); }
    finally { setEodRunning(false); }
  };

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
  };

  // Scroll helpers
  const scrollToRevenue = () =>
    revenueRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const showOnShiftTeam = () => {
    setShowTeam(true);
    setTeamFilter('on_shift');
    setTimeout(() => teamRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
  };

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <SkeletonDashboard />;

  const chartData = (data.revenue_7_days || []).map((r) => ({
    name:    fmtDay(r.day),
    revenue: r.total_cents / 100,
  }));

  const methods  = (revenue?.by_method || []).filter((m) => m.total > 0);
  const maxTotal = methods.length ? Math.max(...methods.map((m) => m.total), 1) : 1;

  const displayedTeam = teamFilter === 'on_shift'
    ? team.filter((e) => e.is_clocked_in)
    : team;

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold">Today at Bab el Hara</h1>
          <p className="text-slate-400 text-sm">A snapshot of operations, money, and people.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={toggleSound}
            title={soundOn ? 'Mute sounds' : 'Unmute sounds'}
            className="px-3 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-sm transition-colors"
          >
            {soundOn ? '🔊' : '🔇'}
          </button>
          <button
            onClick={load}
            disabled={refreshing}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-sm font-medium transition-colors"
          >
            <span className={refreshing ? 'animate-spin' : ''}>↻</span>
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
          <button
            onClick={() => setEodModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-900/60 hover:bg-rose-800/80 border border-rose-700/50 text-rose-300 text-sm font-semibold transition-colors"
          >
            🌙 End of Day
          </button>
        </div>
      </header>

      {/* End-of-Day confirmation modal */}
      {eodModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="text-xl font-bold text-rose-400">🌙 End of Day</div>
            <p className="text-slate-300 text-sm leading-relaxed">This will:</p>
            <ul className="text-slate-400 text-sm space-y-1 list-disc list-inside">
              <li>Close all open sessions and calculate totals</li>
              <li>Mark all occupied tables as needs cleaning</li>
              <li>Clock out all staff who are still clocked in</li>
            </ul>
            <p className="text-amber-400 text-sm font-semibold">Are you sure you want to proceed?</p>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setEodModal(false)}
                className="flex-1 py-2.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-sm">
                Cancel
              </button>
              <button onClick={handleEod} disabled={eodRunning}
                className="flex-1 py-2.5 rounded-lg bg-rose-700 hover:bg-rose-600 text-white font-semibold text-sm disabled:opacity-50">
                {eodRunning ? 'Running…' : 'Confirm End of Day'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* End-of-Day result modal */}
      {eodResult && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="text-xl font-bold text-emerald-400">✓ End of Day Complete</div>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Sessions Closed',   val: eodResult.sessions_closed },
                { label: 'Tables Marked',     val: eodResult.tables_marked },
                { label: 'Staff Clocked Out', val: eodResult.employees_clocked_out },
              ].map(({ label, val }) => (
                <div key={label} className="bg-slate-900 rounded-lg p-3 text-center">
                  <div className="text-2xl font-bold text-amber-400">{val}</div>
                  <div className="text-xs text-slate-400 mt-1">{label}</div>
                </div>
              ))}
            </div>
            {eodResult.errors?.length > 0 && (
              <div className="text-rose-300 text-xs bg-rose-900/20 rounded p-2">
                {eodResult.errors.join(' · ')}
              </div>
            )}
            <div className="flex gap-3 pt-2">
              <button onClick={() => setEodResult(null)}
                className="flex-1 py-2.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-sm">
                Close
              </button>
              <button
                onClick={() => { setEodResult(null); navigate('/admin/daily-summary'); }}
                className="flex-1 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-900 font-semibold text-sm">
                View Daily Report
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Summary stats — all same size, all interactive ──────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 items-stretch">

        {/* 1. Employees — body → /admin/employees  ·  eye → toggle OUR TEAM */}
        <EmployeesStat
          count={data.employees}
          showTeam={showTeam}
          onNavigate={() => navigate('/admin/employees')}
          onToggleTeam={() => setShowTeam((v) => !v)}
        />

        {/* 2. On Shift Now — click → show on-shift team */}
        <OnShiftStat
          value={data.attendance_today}
          activeStaff={activeStaff}
          onClick={showOnShiftTeam}
        />

        {/* 3. Low Stock — click → inventory */}
        <Stat
          label="Low stock"
          value={data.low_stock}
          icon="📦"
          tone={data.low_stock > 0 ? 'warn' : ''}
          onClick={() => navigate('/admin/inventory')}
        />

        {/* 4. Today's Revenue — click → scroll to revenue section */}
        <Stat
          label="Today's revenue"
          value={money(data.revenue_today)}
          icon="💰"
          tone="accent"
          onClick={scrollToRevenue}
        />

        {/* 5. Today's Expenses — click → expenses page */}
        <Stat
          label="Today's expenses"
          value={money(data.expenses_today)}
          icon="💸"
          onClick={() => navigate('/admin/expenses')}
        />

        {/* 6. New Customers — click → customers page */}
        {newCust && (
          <div
            onClick={() => navigate('/admin/customers')}
            className={`rounded-xl border p-4 bg-slate-800 border-slate-700 col-span-1 flex flex-col justify-between ${CARD_HOVER}`}
          >
            <div className="flex items-center justify-between">
              <div className="text-xs uppercase tracking-widest text-slate-400">New Customers</div>
              <div className="text-xl opacity-80">⭐</div>
            </div>
            <div className="text-2xl font-semibold mt-1 text-amber-300">
              {newCust.today} <span className="text-xs text-slate-500 font-normal">today</span>
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              {newCust.this_month} this month
            </div>
          </div>
        )}
      </div>

      {/* ── Our Team grid (shown via eye button or On Shift click) ────────── */}
      {team.length > 0 && showTeam && (
        <div ref={teamRef} className="bg-slate-800 border border-slate-700 rounded-xl px-5 py-5">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div>
              <div className="text-xs uppercase tracking-widest text-slate-400">Our Team</div>
              <div className="text-sm text-slate-300 mt-0.5">
                <span className="text-emerald-400 font-semibold">
                  {team.filter((e) => e.is_clocked_in).length}
                </span>
                <span className="text-slate-500"> on shift · </span>
                <span className="text-slate-300 font-semibold">{team.length}</span>
                <span className="text-slate-500"> total</span>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setTeamFilter('all')}
                className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                  teamFilter === 'all'
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                    : 'bg-slate-700/40 border-slate-600/40 text-slate-400 hover:text-slate-200'
                }`}
              >
                All ({team.length})
              </button>
              <button
                onClick={() => setTeamFilter('on_shift')}
                className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                  teamFilter === 'on_shift'
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                    : 'bg-slate-700/40 border-slate-600/40 text-slate-400 hover:text-slate-200'
                }`}
              >
                🟢 On Shift ({team.filter((e) => e.is_clocked_in).length})
              </button>
              <Link to="/admin/employees"
                className="text-xs text-amber-400 hover:text-amber-300 border border-amber-500/30 hover:border-amber-500/60 px-3 py-1.5 rounded-lg transition-colors">
                View all →
              </Link>
            </div>
          </div>

          {displayedTeam.length === 0 ? (
            <div className="text-sm text-slate-500 py-2">No one is on shift right now.</div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-3">
              {displayedTeam.map((emp) => (
                <TeamCard key={emp.id} emp={emp} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Equipment health quick-stats */}
      {((data.equipment_broken || 0) + (data.equipment_needs_repair || 0)) > 0 && (
        <div className="flex flex-wrap gap-3">
          {data.equipment_broken > 0 && (
            <a href="/admin/equipment-health" className="flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium"
              style={{ background: '#ef444415', borderColor: '#ef444433', color: '#ef4444' }}>
              ✕ {data.equipment_broken} broken equipment
            </a>
          )}
          {data.equipment_needs_repair > 0 && (
            <a href="/admin/equipment-health" className="flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium"
              style={{ background: '#f59e0b15', borderColor: '#f59e0b33', color: '#f59e0b' }}>
              ⚠ {data.equipment_needs_repair} need repair
            </a>
          )}
        </div>
      )}

      {/* Today vs Yesterday comparison */}
      {comp && (
        <section className="bg-slate-800 border border-slate-700 rounded-xl p-4">
          <h2 className="text-sm uppercase tracking-widest text-slate-400 mb-3">Today vs Yesterday</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <CompCard label="Revenue"  today={money(comp.revenue?.today)}  yesterday={money(comp.revenue?.yesterday)}  pct={comp.revenue?.pct} />
            <CompCard label="Orders"   today={comp.orders?.today}           yesterday={comp.orders?.yesterday}           pct={comp.orders?.pct} />
            <CompCard label="Expenses" today={money(comp.expenses?.today)} yesterday={money(comp.expenses?.yesterday)} pct={comp.expenses?.pct} invert />
            <CompCard label="Tables"   today={comp.tables?.today}           yesterday={comp.tables?.yesterday}           pct={comp.tables?.pct} />
          </div>
        </section>
      )}

      {/* Revenue chart + payment breakdown — scrolled to by "Today's revenue" */}
      <div ref={revenueRef} className="grid lg:grid-cols-3 gap-4">
        <section className="lg:col-span-2 bg-slate-800 border border-slate-700 rounded-xl p-4">
          <h2 className="text-sm uppercase tracking-widest text-slate-400 mb-3">Revenue · last 7 days</h2>
          <div style={{ width: '100%', height: 220 }}>
            <ResponsiveContainer>
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `$${v}`} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: 8 }}
                  labelStyle={{ color: '#cbd5e1' }}
                  formatter={(v) => [`$${Number(v).toFixed(2)}`, 'Revenue']}
                />
                <Bar dataKey="revenue" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-slate-800 border border-slate-700 rounded-xl p-4">
          <h2 className="text-sm uppercase tracking-widest text-slate-400 mb-1">Today's Payments</h2>
          <div className="text-2xl font-bold text-amber-400 mb-4">
            {money(revenue?.total_cents)}
            <span className="text-xs text-slate-400 font-normal ml-2">
              {revenue?.order_count || 0} orders
            </span>
          </div>
          {methods.length === 0 ? (
            <p className="text-sm text-slate-500">No transactions today.</p>
          ) : (
            <div className="space-y-3">
              {methods.map((m) => {
                const meta  = METHOD_META[m.payment_method] || METHOD_META.other;
                const pct   = Math.round((m.total / maxTotal) * 100);
                const share = revenue?.total_cents
                  ? Math.round((m.total / revenue.total_cents) * 100)
                  : 0;
                return (
                  <div key={m.payment_method}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1.5 text-sm font-medium text-slate-200">
                        <span>{meta.icon}</span>
                        <span>{meta.label}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-semibold" style={{ color: meta.color }}>
                          {money(m.total)}
                        </span>
                        <span className="text-xs text-slate-500 ml-1.5">{share}%</span>
                      </div>
                    </div>
                    <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(pct, 2)}%`, backgroundColor: meta.color }}
                      />
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {m.cnt} transaction{m.cnt !== 1 ? 's' : ''}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {methods.find((m) => m.payment_method === 'loan') && (
            <div className="mt-4 bg-orange-500/10 border border-orange-500/30 rounded-lg px-3 py-2">
              <div className="text-xs text-orange-300 font-semibold mb-0.5">📋 On Account</div>
              <div className="text-xs text-slate-400">
                {money(methods.find((m) => m.payment_method === 'loan')?.total)} outstanding —
                follow up with customers for collection.
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Cleaning Zones status widget */}
      {cleaningZones.length > 0 && (() => {
        const overdueZones = cleaningZones.filter((z) => z.status === 'overdue');
        const titleColor   = overdueZones.length > 0 ? 'text-rose-400' : 'text-slate-400';
        return (
          <section>
            <div className="flex items-baseline justify-between mb-2">
              <h2 className={`text-sm uppercase tracking-widest flex items-center gap-2 ${titleColor}`}>
                🧹 Cleaning Zones
                {overdueZones.length > 0 && (
                  <span className="text-xs px-1.5 py-0.5 rounded-full bg-rose-900/30 text-rose-400 animate-pulse normal-case tracking-normal">
                    {overdueZones.length} overdue
                  </span>
                )}
              </h2>
              <a href="/admin/cleaning" className="text-xs text-amber-400 hover:underline">Manage →</a>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {cleaningZones.map((z) => {
                const dotColor = z.status === 'clean' ? '#22c55e' : z.status === 'warning' ? '#f59e0b' : '#ef4444';
                const borderStyle = z.status === 'overdue'
                  ? 'bg-rose-900/10 border-rose-700/40'
                  : z.status === 'warning'
                  ? 'bg-amber-900/10 border-amber-700/30'
                  : 'bg-slate-800 border-slate-700';
                return (
                  <div key={z.id} className={`flex items-center justify-between px-3 py-2.5 rounded-xl border ${borderStyle}`}>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-base shrink-0">{z.icon}</span>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ background: dotColor }} />
                        <span className="font-medium text-sm truncate">{z.name}</span>
                      </div>
                    </div>
                    <span className="text-xs text-slate-400 shrink-0 ml-2">
                      {fmtShiftCleaned(z.last_cleaned_at)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* Upcoming reservations */}
      <section>
        <div className="flex items-baseline justify-between mb-2">
          <h2 className="text-sm uppercase tracking-widest text-slate-400">Today's reservations</h2>
          <Link to="/admin/reservations" className="text-xs text-amber-400 hover:underline">All reservations →</Link>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
          {data.upcoming_reservations.length === 0 ? (
            <div className="px-4 py-4 text-sm text-slate-400">Nothing booked for today.</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-slate-400 text-left">
                <tr>
                  <th className="px-4 py-2">Time</th>
                  <th>Guest</th>
                  <th>Table</th>
                  <th>Party</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {data.upcoming_reservations.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2">{r.reservation_time?.slice(0, 5)}</td>
                    <td>{r.customer_name || '—'}</td>
                    <td>{r.table_label || '—'}</td>
                    <td>{r.party_size}</td>
                    <td className="text-xs capitalize text-slate-400">{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

/**
 * Employees stat card.
 * • Clicking the top area (count + label) navigates to /admin/employees.
 * • The eye button below the number toggles the OUR TEAM section.
 */
function EmployeesStat({ count, showTeam, onNavigate, onToggleTeam }) {
  return (
    <div className="rounded-xl border p-4 bg-slate-800 border-slate-700 flex flex-col justify-between transition-all duration-200 hover:scale-[1.03] hover:ring-2 hover:ring-amber-500 hover:shadow-lg hover:shadow-amber-500/20">
      {/* Top — clickable, navigates to employees */}
      <div onClick={onNavigate} className="cursor-pointer">
        <div className="flex items-center justify-between">
          <div className="text-xs uppercase tracking-widest text-slate-400">Employees</div>
          <div className="text-xl opacity-80">👥</div>
        </div>
        <div className="text-2xl font-semibold mt-1">{count}</div>
      </div>

      {/* Eye button — toggles OUR TEAM visibility */}
      <button
        onClick={(e) => { e.stopPropagation(); onToggleTeam(); }}
        className="mt-2 flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-400 transition-colors w-fit"
        title={showTeam ? 'Hide team' : 'See the workers'}
      >
        <span className="text-base leading-none">{showTeam ? '🙈' : '👁️'}</span>
        <span>{showTeam ? 'Hide workers' : 'See the workers'}</span>
      </button>
    </div>
  );
}

/**
 * On Shift Now stat card.
 * Shows mini profile pictures of currently-clocked-in staff below the number.
 * Clicking scrolls to OUR TEAM filtered to on-shift.
 */
function OnShiftStat({ value, activeStaff, onClick }) {
  return (
    <div
      onClick={onClick}
      className={`rounded-xl border p-4 bg-slate-800 border-slate-700 flex flex-col justify-between ${CARD_HOVER}`}
    >
      <div className="flex items-center justify-between">
        <div className="text-xs uppercase tracking-widest text-slate-400">On shift now</div>
        <div className="text-xl opacity-80">🕒</div>
      </div>
      <div className="text-2xl font-semibold mt-1">{value}</div>

      {/* Mini on-shift avatars with green active dot */}
      {activeStaff.length > 0 && (
        <div className="mt-2 flex items-center gap-1 flex-wrap">
          {activeStaff.slice(0, 5).map((s) => {
            const ini = s.name
              ? s.name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
              : '?';
            return (
              <div key={s.id} className="relative shrink-0" title={s.name}>
                {s.photo_url ? (
                  <img
                    src={s.photo_url}
                    alt={s.name}
                    className="w-6 h-6 rounded-full object-cover border border-emerald-500/60"
                  />
                ) : (
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold border border-emerald-500/60"
                    style={{ background: '#1e1a0e', color: '#c9a227' }}
                  >
                    {ini}
                  </div>
                )}
                {/* Green active dot */}
                <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 border border-slate-800" />
              </div>
            );
          })}
          {activeStaff.length > 5 && (
            <span className="text-[10px] text-slate-500 ml-0.5">+{activeStaff.length - 5}</span>
          )}
        </div>
      )}
    </div>
  );
}

function TeamCard({ emp }) {
  const initials = emp.name
    ? emp.name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
    : '?';

  const clockedIn = emp.clocked_in_at
    ? new Date(emp.clocked_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div className="flex flex-col items-center gap-2 p-3 rounded-xl border border-slate-700 hover:border-amber-500/40 bg-slate-900/50 transition-colors group relative"
      style={{ minWidth: 0 }}>
      <div className="relative">
        {emp.photo_url ? (
          <img
            src={emp.photo_url}
            alt={emp.name}
            className="w-12 h-12 rounded-full object-cover border-2 border-slate-600 group-hover:border-amber-500/60 transition-colors"
          />
        ) : (
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold border-2 border-slate-600 group-hover:border-amber-500/60 transition-colors"
            style={{ background: '#1e1a0e', color: '#c9a227' }}
          >
            {initials}
          </div>
        )}
        <span
          className="absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-slate-900"
          style={{ background: emp.is_clocked_in ? '#22c55e' : '#4b5563' }}
          title={emp.is_clocked_in ? 'On shift' : 'Off shift'}
        />
      </div>

      <div className="text-center" style={{ minWidth: 0, width: '100%' }}>
        <div className="text-xs font-medium text-slate-200 truncate leading-tight">
          {emp.name.split(' ')[0]}
        </div>
        <div className="text-[10px] text-slate-500 capitalize truncate">
          {emp.role.replace(/_/g, ' ')}
        </div>
      </div>

      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-20 pointer-events-none">
        <div className="bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-xs whitespace-nowrap shadow-xl">
          <div className="font-semibold text-slate-100">{emp.name}</div>
          <div className="text-slate-400 capitalize">{emp.role.replace(/_/g, ' ')}</div>
          <div className={`mt-1 font-medium ${emp.is_clocked_in ? 'text-emerald-400' : 'text-slate-500'}`}>
            {emp.is_clocked_in ? `● On shift since ${clockedIn}` : '○ Off shift'}
          </div>
        </div>
        <div className="w-2 h-2 bg-slate-900 border-r border-b border-slate-600 rotate-45 mx-auto -mt-1" />
      </div>
    </div>
  );
}

function StaffAvatar({ staff }) {
  const initials = staff.name ? staff.name.trim()[0].toUpperCase() : '?';
  const clockedIn = staff.clocked_in_at
    ? new Date(staff.clocked_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';
  const mins = Math.floor((staff.seconds_on_shift || 0) / 60);
  const duration = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;

  return (
    <div className="relative group flex flex-col items-center gap-1">
      {staff.photo_url ? (
        <img
          src={staff.photo_url}
          alt={staff.name}
          className="w-10 h-10 rounded-full object-cover border-2 border-slate-600 group-hover:border-amber-500 transition-colors"
        />
      ) : (
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold border-2 border-slate-600 group-hover:border-amber-500 transition-colors"
          style={{ background: '#1e1a0e', color: '#c9a227' }}
        >
          {initials}
        </div>
      )}
      <span className="text-[10px] text-slate-400 max-w-[48px] truncate text-center leading-tight">
        {staff.name.split(' ')[0]}
      </span>
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-20 pointer-events-none">
        <div className="bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-xs whitespace-nowrap shadow-xl">
          <div className="font-semibold text-slate-100">{staff.name}</div>
          <div className="text-slate-400 capitalize">{staff.role.replace('_', ' ')}</div>
          {clockedIn && <div className="text-slate-500 mt-0.5">In at {clockedIn} · {duration}</div>}
        </div>
        <div className="w-2 h-2 bg-slate-900 border-r border-b border-slate-600 rotate-45 mx-auto -mt-1" />
      </div>
    </div>
  );
}

function Stat({ label, value, icon, tone, onClick, children }) {
  const toneCls =
    tone === 'accent' ? 'bg-amber-500/10 border-amber-500/40 text-amber-300' :
    tone === 'warn'   ? 'bg-rose-500/10  border-rose-500/40  text-rose-300'  :
                        'bg-slate-800 border-slate-700';
  return (
    <div
      onClick={onClick}
      className={`rounded-xl border p-4 ${toneCls} flex flex-col justify-between ${CARD_HOVER}`}
    >
      <div>
        <div className="flex items-center justify-between">
          <div className="text-xs uppercase tracking-widest text-slate-400">{label}</div>
          <div className="text-xl opacity-80">{icon}</div>
        </div>
        <div className="text-2xl font-semibold mt-1">{value}</div>
      </div>
      {children && <div className="mt-2">{children}</div>}
    </div>
  );
}

function CompCard({ label, today, yesterday, pct, invert }) {
  const up    = pct > 0;
  const eq    = pct === 0 || pct === null;
  const good  = invert ? !up : up;
  const color = eq ? 'text-slate-400' : good ? 'text-emerald-400' : 'text-rose-400';
  const arrow = eq ? '→' : up ? '▲' : '▼';
  return (
    <div className="bg-slate-900/60 border border-slate-700/50 rounded-lg p-3">
      <div className="text-xs text-slate-500 uppercase tracking-wider mb-2">{label}</div>
      <div className="text-lg font-bold text-slate-100">{today}</div>
      <div className="flex items-center justify-between mt-1">
        <span className="text-xs text-slate-500">prev: {yesterday}</span>
        {pct !== null && (
          <span className={`text-xs font-bold ${color}`}>
            {arrow} {eq ? '' : `${Math.abs(pct)}%`}
          </span>
        )}
      </div>
    </div>
  );
}

function Notice({ tone, children }) {
  const cls = tone === 'error'
    ? 'text-rose-200 bg-rose-900/40 border-rose-700/50'
    : 'text-slate-300 bg-slate-800 border-slate-700';
  return <div className={`border rounded-md px-3 py-2 text-sm ${cls}`}>{children}</div>;
}
