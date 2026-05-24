// Waiter performance report — tables served, orders taken, revenue.

import { useEffect, useState, useCallback } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import { api } from '../../api/client';

function money(cents) {
  return `$${((cents || 0) / 100).toFixed(2)}`;
}

// Default to current Mon–Sun.
function currentWeek() {
  const now = new Date();
  const dow = now.getDay();
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const fmt = (d) => d.toISOString().slice(0, 10);
  return { start: fmt(monday), end: fmt(sunday) };
}

const { start: defaultStart, end: defaultEnd } = currentWeek();

export default function WaiterPerformance() {
  const [start,   setStart]   = useState(defaultStart);
  const [end,     setEnd]     = useState(defaultEnd);
  const [rows,    setRows]    = useState([]);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  const load = useCallback(async (s, e) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get(`/api/reports/waiter-performance?start=${s}&end=${e}`);
      setRows(data.rows || []);
    } catch (err) {
      setError(err.message);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(start, end); }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearch = () => load(start, end);

  const topWaiter = rows[0];

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Waiter Performance</h1>

      {/* Controls */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-5">
        <div className="flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-xs uppercase tracking-widest text-slate-400 mb-1">From</label>
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-widest text-slate-400 mb-1">To</label>
            <input type="date" value={end} onChange={(e) => setEnd(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm" />
          </div>

          {/* Quick week presets */}
          <div className="flex gap-2">
            {[
              { label: 'This week', ...currentWeek() },
              {
                label: 'Last week',
                ...(() => {
                  const { start: s } = currentWeek();
                  const prev = new Date(s);
                  prev.setDate(prev.getDate() - 7);
                  const prevEnd = new Date(prev);
                  prevEnd.setDate(prev.getDate() + 6);
                  return { start: prev.toISOString().slice(0,10), end: prevEnd.toISOString().slice(0,10) };
                })(),
              },
            ].map((p) => (
              <button
                key={p.label}
                onClick={() => { setStart(p.start); setEnd(p.end); load(p.start, p.end); }}
                className="px-3 py-1.5 text-xs rounded bg-slate-700 hover:bg-slate-600 text-slate-200 border border-slate-600"
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            onClick={handleSearch}
            disabled={loading}
            className="px-4 py-2 rounded bg-amber-500 text-slate-900 font-semibold hover:bg-amber-400 disabled:opacity-50 text-sm"
          >
            {loading ? 'Loading…' : '🔍 Search'}
          </button>
        </div>
        {error && (
          <div className="mt-3 text-rose-200 bg-rose-900/40 border border-rose-700/50 rounded px-3 py-2 text-sm">{error}</div>
        )}
      </div>

      {!loading && rows.length > 0 && (
        <>
          {/* Bar chart — tables served */}
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-5">
            <h2 className="text-sm uppercase tracking-widest text-slate-400 mb-4">Tables Served</h2>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={rows} margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                <XAxis dataKey="waiter_name" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: 8, color: '#f1f5f9' }}
                  formatter={(v) => [v, 'Tables']}
                />
                <Bar dataKey="tables_served" radius={[4, 4, 0, 0]}>
                  {rows.map((_, i) => (
                    <Cell key={i} fill={i === 0 ? '#f59e0b' : '#3b82f6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Table */}
          <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-700/50">
                <tr>
                  <Th>#</Th>
                  <Th>Waiter</Th>
                  <Th>Tables Served</Th>
                  <Th>Orders Taken</Th>
                  <Th>Total Revenue</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {rows.map((row, i) => {
                  const isTop = i === 0;
                  return (
                    <tr
                      key={row.waiter_id}
                      className={`transition-colors ${isTop ? 'bg-amber-500/10 hover:bg-amber-500/20' : 'hover:bg-slate-700/20'}`}
                    >
                      <Td>
                        {isTop
                          ? <span title="Top performer">⭐</span>
                          : <span className="text-slate-500">{i + 1}</span>}
                      </Td>
                      <Td>
                        <span className={`font-semibold ${isTop ? 'text-amber-300' : ''}`}>
                          {row.waiter_name}
                        </span>
                      </Td>
                      <Td>
                        <span className="font-bold text-blue-300">{row.tables_served}</span>
                      </Td>
                      <Td>{row.orders_taken}</Td>
                      <Td>
                        <span className="font-semibold text-emerald-300">{money(row.total_revenue_cents)}</span>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Top performer callout */}
          {topWaiter && (
            <div className="bg-amber-900/20 border border-amber-500/30 rounded-xl px-5 py-4 flex items-center gap-3">
              <span className="text-3xl">⭐</span>
              <div>
                <div className="font-bold text-amber-300 text-base">{topWaiter.waiter_name}</div>
                <div className="text-sm text-amber-200/70">
                  Top performer · {topWaiter.tables_served} tables · {topWaiter.orders_taken} orders · {money(topWaiter.total_revenue_cents)}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {!loading && rows.length === 0 && !error && (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-10 text-center text-slate-400">
          No waiter activity found for the selected period.
        </div>
      )}
    </div>
  );
}

function Th({ children }) {
  return <th className="px-4 py-3 text-left text-xs uppercase tracking-wider text-slate-400">{children}</th>;
}
function Td({ children }) {
  return <td className="px-4 py-3">{children}</td>;
}
