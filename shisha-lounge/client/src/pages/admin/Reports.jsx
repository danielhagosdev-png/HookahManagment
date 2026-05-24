// Reports — revenue line, top items bar, server performance table.
// Reuses the existing /api/reports/* endpoints we built earlier.

import { useEffect, useState, useCallback } from 'react';
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { api } from '../../api/client';

const WINDOWS = [
  { key: 'today', label: 'Today' },
  { key: 'week',  label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: 'all',   label: 'All time' },
];

function money(cents) { return `$${((cents || 0) / 100).toFixed(2)}`; }
function fmtDay(d) { if (!d) return ''; return new Date(d + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }); }

export default function Reports() {
  const [window, setWindow] = useState('week');
  const [summary, setSummary]   = useState(null);
  const [byServer, setByServer] = useState([]);
  const [topItems, setTopItems] = useState([]);
  const [chart, setChart]       = useState([]);

  const refresh = useCallback(async () => {
    try {
      const [s, b, t, d] = await Promise.all([
        api.get(`/api/reports/summary?window=${window}`),
        api.get(`/api/reports/by-server?window=${window}`),
        api.get(`/api/reports/top-items?window=${window}&limit=10`),
        api.get('/api/dashboard'),
      ]);
      setSummary(s);
      setByServer(b.rows);
      setTopItems(t.rows);
      setChart((d.revenue_7_days || []).map((r) => ({ day: fmtDay(r.day), revenue: r.total_cents / 100 })));
    } catch (e) { alert(e.message); }
  }, [window]);
  useEffect(() => { refresh(); }, [refresh]);

  return (
    <div className="space-y-6">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-2xl font-semibold">Reports</h1>
        <div className="flex gap-1 bg-slate-800 rounded-lg p-1 border border-slate-700">
          {WINDOWS.map((w) => (
            <button
              key={w.key}
              onClick={() => setWindow(w.key)}
              className={`px-3 py-1.5 rounded-md text-sm ${
                window === w.key ? 'bg-amber-500 text-slate-900 font-semibold' : 'text-slate-200 hover:bg-slate-700'
              }`}
            >{w.label}</button>
          ))}
        </div>
      </div>

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <Stat label="Revenue" value={money(summary.total_cents)} accent />
          <Stat label="Subtotal" value={money(summary.subtotal_cents)} />
          <Stat label="Tax collected" value={money(summary.tax_cents)} />
          <Stat label="Tabs closed" value={summary.closed_tabs} />
        </div>
      )}

      <section className="bg-slate-800 border border-slate-700 rounded-xl p-4">
        <h2 className="text-sm uppercase tracking-widest text-slate-400 mb-3">Revenue · last 7 days</h2>
        <div style={{ width: '100%', height: 260 }}>
          <ResponsiveContainer>
            <LineChart data={chart}>
              <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
              <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} tickFormatter={(v) => `$${v}`} />
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: 8 }} formatter={(v) => `$${Number(v).toFixed(2)}`} />
              <Line type="monotone" dataKey="revenue" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="bg-slate-800 border border-slate-700 rounded-xl p-4">
        <h2 className="text-sm uppercase tracking-widest text-slate-400 mb-3">Top items</h2>
        <div style={{ width: '100%', height: 280 }}>
          <ResponsiveContainer>
            <BarChart data={topItems.map((t) => ({ name: t.name, qty: t.quantity_sold, revenue: t.revenue_cents / 100 }))}>
              <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} angle={-20} textAnchor="end" interval={0} height={70} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: 8 }} />
              <Bar dataKey="qty" fill="#f59e0b" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section>
        <h2 className="text-sm uppercase tracking-widest text-slate-400 mb-2">Employee performance</h2>
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="text-slate-400 text-left">
              <tr>
                <th className="px-4 py-2">Employee</th><th>Role</th>
                <th>Closed tabs</th><th>Subtotal</th><th>Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700">
              {byServer.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-2 font-medium">{s.name}</td>
                  <td className="text-xs capitalize text-slate-400">{s.role}</td>
                  <td>{s.closed_tabs}</td>
                  <td>{money(s.subtotal_cents)}</td>
                  <td className="font-semibold text-amber-300">{money(s.total_cents)}</td>
                </tr>
              ))}
              {byServer.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-4 text-slate-400">No data in this window.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value, accent }) {
  const cls = accent ? 'bg-amber-500/10 border-amber-500/40 text-amber-300' : 'bg-slate-800 border-slate-700';
  return (
    <div className={`rounded-xl border p-4 ${cls}`}>
      <div className="text-xs uppercase tracking-widest text-slate-400">{label}</div>
      <div className="text-2xl font-semibold mt-1">{value}</div>
    </div>
  );
}
