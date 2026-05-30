// Admin attendance page — daily status view + live on-shift list + history.

import { useEffect, useState, useCallback } from 'react';
import { api } from '../../api/client';

function fmtTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// Role icons — focuses on manager, cleaner, waiter (others get a generic icon)
function RoleIcon({ role }) {
  const r = (role || '').toLowerCase();
  if (r === 'manager' || r === 'admin')        return <span title={role}>👔</span>;
  if (r === 'cleaner')                          return <span title={role}>🧹</span>;
  if (r === 'waiter')                           return <span title={role}>🍽️</span>;
  if (r === 'hookah_master' || r === 'hookah')  return <span title={role}>💨</span>;
  return <span title={role}>👤</span>;
}

// Small avatar: photo if available, else initials
function EmpAvatar({ name, photoUrl }) {
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name}
        className="w-7 h-7 rounded-full object-cover border border-slate-600 shrink-0"
      />
    );
  }
  const ini = (name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  return (
    <div
      className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold border border-slate-600 shrink-0"
      style={{ background: '#1e1a0e', color: '#c9a227' }}
    >
      {ini}
    </div>
  );
}

function fmtDuration(seconds) {
  if (!seconds || seconds < 0) return '—';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

const STATUS_STYLE = {
  Present:  'bg-emerald-700/40 border-emerald-500/40 text-emerald-200',
  Leave:    'bg-blue-700/40 border-blue-500/40 text-blue-200',
  'Day Off':'bg-amber-700/40 border-amber-500/40 text-amber-200',
  Absent:   'bg-rose-800/40 border-rose-600/40 text-rose-200',
};

const today = new Date().toISOString().slice(0, 10);

export default function AttendanceAdmin() {
  const [date,      setDate]      = useState(today);
  const [empFilter, setEmpFilter] = useState('');
  const [staffList, setStaffList] = useState([]);
  const [daily,     setDaily]     = useState([]);
  const [active,    setActive]    = useState([]);
  const [historyId, setHistoryId] = useState('');
  const [history,   setHistory]   = useState([]);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState(null);

  const loadActive = useCallback(() => {
    api.get('/api/attendance/active').then(setActive).catch(() => {});
  }, []);

  // Load staff list + live shift list once on mount.
  useEffect(() => {
    api.get('/api/staff').then(setStaffList).catch(() => {});
    loadActive();
  }, [loadActive]);

  // Reload daily data whenever date or employee filter changes.
  const loadDaily = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ date });
      if (empFilter) params.set('employee_id', empFilter);
      const data = await api.get(`/api/attendance/daily?${params}`);
      setDaily(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
      setDaily([]);
    } finally {
      setLoading(false);
    }
  }, [date, empFilter]);

  useEffect(() => { loadDaily(); }, [loadDaily]);

  // Load shift history when history employee selector changes.
  useEffect(() => {
    if (!historyId) { setHistory([]); return; }
    api.get(`/api/attendance/staff/${historyId}?limit=60`)
      .then(setHistory)
      .catch(() => setHistory([]));
  }, [historyId]);

  // Summary counts.
  const summary = daily.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Attendance</h1>

      {/* ── Daily status view ──────────────────────────────────────────── */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs uppercase tracking-widest text-slate-400 mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-widest text-slate-400 mb-1">Employee</label>
            <select
              value={empFilter}
              onChange={(e) => setEmpFilter(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm min-w-[180px]"
            >
              <option value="">All Employees</option>
              {staffList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <button
            onClick={loadDaily}
            className="px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-sm text-slate-200"
          >
            ↻ Refresh
          </button>
        </div>

        {/* Summary chips */}
        {daily.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {[['Present','emerald'],['Day Off','amber'],['Leave','blue'],['Absent','rose']].map(([s]) => (
              <span key={s} className={`px-3 py-1 rounded-full border text-xs font-medium ${STATUS_STYLE[s]}`}>
                {s}: <strong>{summary[s] || 0}</strong>
              </span>
            ))}
          </div>
        )}

        {error && (
          <div className="text-rose-200 bg-rose-900/40 border border-rose-700/50 rounded px-3 py-2 text-sm">{error}</div>
        )}

        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
          {loading ? (
            <div className="px-4 py-6 text-sm text-slate-400">Loading…</div>
          ) : daily.length === 0 ? (
            <div className="px-4 py-6 text-sm text-slate-400">No employee data for this date.</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-700/50">
                <tr>
                  <Th>Employee</Th>
                  <Th>Role</Th>
                  <Th>Clock In</Th>
                  <Th>Clock Out</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {daily.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-700/20 transition-colors">
                    <Td>
                      <div className="flex items-center gap-2">
                        <EmpAvatar name={row.name} photoUrl={row.photo_url} />
                        <span className="font-medium">{row.name}</span>
                      </div>
                    </Td>
                    <Td>
                      <div className="flex items-center gap-1.5">
                        <RoleIcon role={row.role} />
                        <span className="capitalize text-slate-400">{row.role?.replace('_',' ')}</span>
                      </div>
                    </Td>
                    <Td>{fmtTime(row.clock_in)}</Td>
                    <Td>
                      {row.clock_out
                        ? fmtTime(row.clock_out)
                        : row.status === 'Present'
                          ? <span className="text-amber-400 text-xs">on shift</span>
                          : '—'}
                    </Td>
                    <Td>
                      <span className={`text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full border ${STATUS_STYLE[row.status] || ''}`}>
                        {row.status}
                      </span>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* ── On shift right now ──────────────────────────────────────────── */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm uppercase tracking-widest text-slate-400">On shift right now</h2>
          <button onClick={loadActive} className="text-xs text-amber-400 hover:underline">↻ Refresh</button>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
          {active.length === 0 ? (
            <div className="px-4 py-4 text-sm text-slate-400">No one is currently clocked in.</div>
          ) : (
            <ul className="divide-y divide-slate-700">
              {active.map((s) => (
                <li key={s.id} className="px-4 py-3 flex justify-between items-center text-sm">
                  <div>
                    <span className="font-medium">{s.name}</span>
                    <span className="ml-2 text-xs text-slate-400 capitalize">· {s.role}</span>
                  </div>
                  <div className="text-xs text-slate-400">
                    Since {fmtTime(s.clocked_in_at)} · {fmtDuration(s.seconds)} so far
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* ── Shift history by employee ───────────────────────────────────── */}
      <section>
        <div className="flex items-baseline justify-between gap-3 mb-2">
          <h2 className="text-sm uppercase tracking-widest text-slate-400">Shift history</h2>
          <select
            value={historyId}
            onChange={(e) => setHistoryId(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded px-3 py-1.5 text-sm"
          >
            <option value="">— Choose an employee —</option>
            {staffList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
          {history.length === 0 ? (
            <div className="px-4 py-4 text-sm text-slate-400">Pick an employee to view their shift history.</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-slate-400 text-left bg-slate-700/40">
                <tr>
                  <th className="px-4 py-2">Clock-in</th>
                  <th className="px-4 py-2">Clock-out</th>
                  <th className="px-4 py-2">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {history.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-700/20">
                    <td className="px-4 py-2">{new Date(h.clocked_in_at).toLocaleString()}</td>
                    <td className="px-4 py-2">
                      {h.clocked_out_at
                        ? new Date(h.clocked_out_at).toLocaleString()
                        : <span className="text-amber-400">on shift</span>}
                    </td>
                    <td className="px-4 py-2">{fmtDuration(h.seconds)}</td>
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

function Th({ children }) {
  return <th className="px-4 py-3 text-left text-xs uppercase tracking-wider text-slate-400">{children}</th>;
}
function Td({ children }) {
  return <td className="px-4 py-3">{children}</td>;
}
