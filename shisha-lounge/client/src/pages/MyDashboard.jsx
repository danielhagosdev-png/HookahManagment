// "My dashboard" — what the signed-in waiter served and how much.

import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api, loungeErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext.jsx';

function money(cents) { return `$${((cents || 0) / 100).toFixed(2)}`; }
function fmtSeconds(s) {
  if (!s || s < 0) return '—';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
function fmtTime(iso) {
  return iso ? new Date(iso).toLocaleString() : '—';
}

const WINDOWS = [
  { key: 'today', label: 'Today' },
  { key: 'week',  label: 'This week' },
  { key: 'month', label: 'This month' },
];

export default function MyDashboard() {
  const { user } = useAuth();
  const [window, setWindow] = useState('today');
  const [summary, setSummary] = useState(null);
  const [tabs, setTabs] = useState([]);
  const [shift, setShift] = useState(null);   // current open shift, or null
  const [history, setHistory] = useState([]);  // recent attendance rows
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, t, current, hist] = await Promise.all([
        api.get(`/api/reports/me/summary?window=${window}`),
        api.get(`/api/reports/me/tabs?window=${window}`),
        api.get('/api/attendance/me/current'),
        api.get('/api/attendance/me?limit=10'),
      ]);
      setSummary(s);
      setTabs(t);
      setShift(current);
      setHistory(hist);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [window]);

  useEffect(() => { refresh(); }, [refresh]);

  const clockIn  = async () => { try { await api.post('/api/attendance/clock-in',  {}); refresh(); } catch (e) { alert(loungeErrorMessage(e)); } };
  const clockOut = async () => { try { await api.post('/api/attendance/clock-out', {}); refresh(); } catch (e) { alert(loungeErrorMessage(e)); } };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">My dashboard</h1>
          <div className="text-sm text-brand-200">Welcome, {user.name}.</div>
        </div>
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

      {/* Attendance widget */}
      <section className="bg-brand-800 rounded-xl border border-brand-700 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs uppercase tracking-widest text-brand-200">Shift</div>
          {shift ? (
            <div>
              <div className="text-lg font-medium">Clocked in at {fmtTime(shift.clocked_in_at)}</div>
              <div className="text-xs text-brand-300">You're on the clock — have a good shift.</div>
            </div>
          ) : (
            <div>
              <div className="text-lg font-medium">Not clocked in</div>
              <div className="text-xs text-brand-300">Clock in to start logging your shift.</div>
            </div>
          )}
        </div>
        <div>
          {shift ? (
            <button onClick={clockOut} className="px-4 py-2 rounded-md bg-red-900/60 hover:bg-red-800 text-red-100 font-semibold">
              Clock out
            </button>
          ) : (
            <button onClick={clockIn} className="px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-600 text-brand-900 font-semibold">
              Clock in
            </button>
          )}
        </div>
      </section>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard label="Closed tabs" value={summary?.closed_tabs ?? (loading ? '…' : 0)} />
        <StatCard label="Open tabs"   value={summary?.open_tabs ?? (loading ? '…' : 0)} />
        <StatCard label="Total collected" value={money(summary?.total_cents)} accent />
      </div>

      {/* My tabs */}
      <section>
        <h2 className="text-sm uppercase tracking-wider text-brand-200 mb-2">My tabs</h2>
        <div className="bg-brand-800 rounded-xl border border-brand-700 overflow-hidden">
          {loading && <div className="px-4 py-6 text-brand-300">Loading…</div>}
          {!loading && tabs.length === 0 && (
            <div className="px-4 py-6 text-brand-300 text-sm">No tabs in this window yet.</div>
          )}
          {!loading && tabs.length > 0 && (
            <table className="w-full text-sm">
              <thead className="text-brand-300 text-left">
                <tr>
                  <th className="px-4 py-2">Table</th>
                  <th>Items</th>
                  <th>Subtotal</th>
                  <th>Tax</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Opened</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-700">
                {tabs.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-2 font-medium">
                      <Link to={`/staff/tables/${o.table_id}`} className="hover:text-amber-400">
                        {o.table_label}
                      </Link>
                    </td>
                    <td>{o.item_count}</td>
                    <td>{money(o.subtotal_cents)}</td>
                    <td>{money(o.tax_cents)}</td>
                    <td className="font-semibold">{money(o.total_cents)}</td>
                    <td className="capitalize text-xs">{o.status}</td>
                    <td className="text-xs text-brand-300">{fmtTime(o.opened_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Attendance history */}
      <section>
        <h2 className="text-sm uppercase tracking-wider text-brand-200 mb-2">Recent shifts</h2>
        <div className="bg-brand-800 rounded-xl border border-brand-700 overflow-hidden">
          {history.length === 0 ? (
            <div className="px-4 py-6 text-brand-300 text-sm">No shifts logged yet.</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-brand-300 text-left">
                <tr>
                  <th className="px-4 py-2">Clock-in</th>
                  <th>Clock-out</th>
                  <th>Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-700">
                {history.map((h) => (
                  <tr key={h.id}>
                    <td className="px-4 py-2">{fmtTime(h.clocked_in_at)}</td>
                    <td>{h.clocked_out_at ? fmtTime(h.clocked_out_at) : <span className="text-amber-400">on shift</span>}</td>
                    <td>{fmtSeconds(h.seconds)}</td>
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

function StatCard({ label, value, accent }) {
  return (
    <div className={`rounded-xl border p-4 ${accent ? 'bg-amber-500/10 border-amber-500/40' : 'bg-brand-800 border-brand-700'}`}>
      <div className="text-xs uppercase tracking-widest text-brand-200">{label}</div>
      <div className={`text-2xl font-semibold mt-1 ${accent ? 'text-amber-300' : ''}`}>{value}</div>
    </div>
  );
}
