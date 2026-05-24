// Manager reports — total revenue + per-server breakdown + top items.

import { useEffect, useState, useCallback } from 'react';
import { api } from '../api/client';

function money(cents) { return `$${((cents || 0) / 100).toFixed(2)}`; }
function fmtTime(iso) { return iso ? new Date(iso).toLocaleString() : '—'; }

const WINDOWS = [
  { key: 'today', label: 'Today' },
  { key: 'week',  label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: 'all',   label: 'All time' },
];

export default function ReportsAdmin() {
  const [window, setWindow] = useState('today');
  const [summary, setSummary] = useState(null);
  const [byServer, setByServer] = useState([]);
  const [topItems, setTopItems] = useState([]);
  const [recent, setRecent] = useState([]);
  const [activeStaff, setActiveStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, b, t, r, a] = await Promise.all([
        api.get(`/api/reports/summary?window=${window}`),
        api.get(`/api/reports/by-server?window=${window}`),
        api.get(`/api/reports/top-items?window=${window}&limit=10`),
        api.get(`/api/reports/recent-tabs?limit=20`),
        api.get('/api/attendance/active'),
      ]);
      setSummary(s);
      setByServer(b.rows);
      setTopItems(t.rows);
      setRecent(r);
      setActiveStaff(a);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [window]);

  useEffect(() => { refresh(); }, [refresh]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-xl font-semibold">Reports</h1>
        <div className="flex gap-1 bg-brand-800 rounded-lg p-1 border border-brand-700">
          {WINDOWS.map((w) => (
            <button
              key={w.key}
              onClick={() => setWindow(w.key)}
              className={`px-3 py-1.5 rounded-md text-sm transition-colors ${
                window === w.key
                  ? 'bg-amber-500 text-brand-900 font-semibold'
                  : 'text-brand-100 hover:bg-brand-700'
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="text-red-300 bg-red-900/40 border border-red-700/50 rounded-md px-3 py-2 text-sm">
          {error}
        </div>
      )}

      {/* Top-line numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <StatCard label="Revenue" value={money(summary?.total_cents)} accent />
        <StatCard label="Subtotal" value={money(summary?.subtotal_cents)} />
        <StatCard label="Tax collected" value={money(summary?.tax_cents)} />
        <StatCard label="Tabs closed" value={summary?.closed_tabs ?? (loading ? '…' : 0)} />
      </div>

      {/* Currently clocked-in staff */}
      <section>
        <h2 className="text-sm uppercase tracking-wider text-brand-200 mb-2">Currently on shift</h2>
        <div className="bg-brand-800 rounded-xl border border-brand-700 overflow-hidden">
          {activeStaff.length === 0 ? (
            <div className="px-4 py-4 text-sm text-brand-300">No one is clocked in right now.</div>
          ) : (
            <ul className="divide-y divide-brand-700">
              {activeStaff.map((s) => (
                <li key={s.id} className="px-4 py-2 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-medium">{s.name}</span>{' '}
                    <span className="text-brand-300 text-xs capitalize">· {s.role}</span>
                  </div>
                  <div className="text-xs text-brand-300">
                    in since {fmtTime(s.clocked_in_at)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Revenue by server */}
      <section>
        <h2 className="text-sm uppercase tracking-wider text-brand-200 mb-2">By server</h2>
        <div className="bg-brand-800 rounded-xl border border-brand-700 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="text-brand-300 text-left">
              <tr>
                <th className="px-4 py-2">Server</th>
                <th>Role</th>
                <th>Closed tabs</th>
                <th>Subtotal</th>
                <th>Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-700">
              {byServer.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-2 font-medium">{s.name}</td>
                  <td className="text-xs text-brand-300 capitalize">{s.role}</td>
                  <td>{s.closed_tabs}</td>
                  <td>{money(s.subtotal_cents)}</td>
                  <td className="font-semibold text-amber-300">{money(s.total_cents)}</td>
                </tr>
              ))}
              {byServer.length === 0 && (
                <tr><td className="px-4 py-3 text-brand-300" colSpan={5}>No staff yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Top items */}
      <section>
        <h2 className="text-sm uppercase tracking-wider text-brand-200 mb-2">Top items</h2>
        <div className="bg-brand-800 rounded-xl border border-brand-700 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="text-brand-300 text-left">
              <tr>
                <th className="px-4 py-2">Item</th>
                <th>Quantity sold</th>
                <th>Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-700">
              {topItems.map((t) => (
                <tr key={t.menu_item_id}>
                  <td className="px-4 py-2">
                    {t.name}
                    {t.is_shisha && <span className="ml-2 text-amber-400 text-[10px]">SHISHA</span>}
                  </td>
                  <td>{t.quantity_sold}</td>
                  <td>{money(t.revenue_cents)}</td>
                </tr>
              ))}
              {topItems.length === 0 && (
                <tr><td className="px-4 py-3 text-brand-300" colSpan={3}>Nothing sold in this window.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Recent closed tabs */}
      <section>
        <h2 className="text-sm uppercase tracking-wider text-brand-200 mb-2">Recent closed tabs</h2>
        <div className="bg-brand-800 rounded-xl border border-brand-700 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="text-brand-300 text-left">
              <tr>
                <th className="px-4 py-2">Table</th>
                <th>Opened by</th>
                <th>Closed by</th>
                <th>Total</th>
                <th>Closed at</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-700">
              {recent.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-2 font-medium">{o.table_label}</td>
                  <td>{o.opened_by_name}</td>
                  <td>{o.closed_by_name || '—'}</td>
                  <td className="font-semibold">{money(o.total_cents)}</td>
                  <td className="text-xs text-brand-300">{fmtTime(o.closed_at)}</td>
                </tr>
              ))}
              {recent.length === 0 && (
                <tr><td className="px-4 py-3 text-brand-300" colSpan={5}>No closed tabs yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function StatCard({ label, value, accent }) {
  return (
    <div className={`rounded-xl border p-4 ${accent ? 'bg-amber-500/10 border-amber-500/40' : 'bg-brand-800 border-brand-700'}`}>
      <div className="text-xs uppercase tracking-widest text-brand-200">{label}</div>
      <div className={`text-2xl font-semibold mt-1 ${accent ? 'text-amber-300' : ''}`}>{value}</div>
    </div>
  );
}
