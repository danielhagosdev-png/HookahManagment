// Washroom Cleaning Module — Dashboard, Assignments, and Logs in one page.

import { useEffect, useState, useCallback } from 'react';
import { api } from '../../api/client';
import { getSocket } from '../../api/socket';

// ── Helpers ───────────────────────────────────────────────────────────────────

function StatusBadge({ status }) {
  const cfg = {
    clean:   { bg: 'bg-emerald-900/40', border: 'border-emerald-500/40', text: 'text-emerald-200', dot: 'bg-emerald-500', label: 'Clean' },
    warning: { bg: 'bg-amber-900/40',   border: 'border-amber-500/40',   text: 'text-amber-200',   dot: 'bg-amber-400',  label: 'Due Soon' },
    dirty:   { bg: 'bg-rose-900/40',    border: 'border-rose-500/40',    text: 'text-rose-200',    dot: 'bg-rose-500',   label: 'Overdue' },
  }[status] || { bg: 'bg-slate-700', border: 'border-slate-600', text: 'text-slate-300', dot: 'bg-slate-400', label: status };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-xs font-medium ${cfg.bg} ${cfg.border} ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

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

function fmtTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// ── Checklist Modal ───────────────────────────────────────────────────────────

function ChecklistModal({ washroom, checklist, onClose, onDone }) {
  const [checked, setChecked] = useState(new Set());
  const [notes,   setNotes]   = useState('');
  const [busy,    setBusy]    = useState(false);
  const [err,     setErr]     = useState(null);

  const toggle = (item) => setChecked((p) => {
    const s = new Set(p); s.has(item) ? s.delete(item) : s.add(item); return s;
  });

  const submit = async () => {
    setBusy(true); setErr(null);
    try {
      await api.post('/api/washroom-cleaning-logs', {
        washroom_id:     washroom.id,
        checklist_items: Array.from(checked),
        notes:           notes.trim() || undefined,
      });
      onDone();
      onClose();
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-sm p-6 space-y-4">
        <h2 className="text-lg font-semibold">Mark Cleaned: <span className="text-amber-400">{washroom.name}</span></h2>
        {err && <div className="text-rose-300 bg-rose-900/30 border border-rose-700/40 rounded px-3 py-2 text-sm">{err}</div>}
        <div className="space-y-2">
          {checklist.map((item) => (
            <label key={item} className={`flex items-center gap-3 px-3 py-2 rounded-lg border cursor-pointer text-sm transition-colors ${
              checked.has(item) ? 'bg-emerald-900/20 border-emerald-600/40 text-emerald-200' : 'bg-slate-900 border-slate-700 text-slate-300'
            }`}>
              <input type="checkbox" className="accent-amber-500"
                checked={checked.has(item)} onChange={() => toggle(item)} />
              {item}
            </label>
          ))}
        </div>
        <textarea
          className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm resize-none"
          rows={2} placeholder="Notes (optional)" value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 py-2 rounded-lg bg-slate-700 text-sm hover:bg-slate-600">Cancel</button>
          <button onClick={submit} disabled={busy}
            className="flex-1 py-2 rounded-lg bg-amber-500 text-slate-900 font-semibold text-sm hover:bg-amber-400 disabled:opacity-50">
            {busy ? 'Saving…' : `Log Cleaning (${checked.size}/${checklist.length})`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Dashboard tab ─────────────────────────────────────────────────────────────

function DashboardTab() {
  const [statuses,   setStatuses]   = useState([]);
  const [checklist,  setChecklist]  = useState([]);
  const [cleaning,   setCleaning]   = useState(null);
  const [loading,    setLoading]    = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, settings] = await Promise.all([
        api.get('/api/washrooms/status'),
        api.get('/api/settings'),
      ]);
      setStatuses(s);
      try { setChecklist(JSON.parse(settings.washroom_checklist || '[]')); } catch { setChecklist([]); }
    } catch (e) { /* non-fatal */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Socket live updates.
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onCleaned = () => load();
    socket.on('washroom_cleaned', onCleaned);
    return () => socket.off('washroom_cleaned', onCleaned);
  }, [load]);

  if (loading) return <div className="text-slate-400 py-8 text-center">Loading…</div>;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {statuses.map((w) => (
        <div key={w.id} className={`rounded-xl border p-5 space-y-3 ${
          w.status === 'dirty'   ? 'bg-rose-900/10 border-rose-700/40' :
          w.status === 'warning' ? 'bg-amber-900/10 border-amber-700/40' :
          'bg-slate-800 border-slate-700'
        }`}>
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-bold text-lg">{w.name}</h3>
              {w.location && <div className="text-xs text-slate-500">{w.location}</div>}
            </div>
            <StatusBadge status={w.status} />
          </div>

          <div className="text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-400">Last cleaned</span>
              <span>{fmtShiftCleaned(w.last_cleaned_at)}{w.last_cleaned_by ? ` by ${w.last_cleaned_by}` : ''}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Next due</span>
              <span className={w.status === 'dirty' ? 'text-rose-300 font-semibold' : ''}>{fmtTime(w.next_clean_due_at)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Assigned today</span>
              <span>{w.assigned_employees_today.length > 0 ? w.assigned_employees_today.join(', ') : '—'}</span>
            </div>
          </div>

          <button
            onClick={() => setCleaning(w)}
            className="w-full py-2 rounded-lg bg-amber-500 text-slate-900 font-semibold text-sm hover:bg-amber-400"
          >✓ Mark as Cleaned</button>
        </div>
      ))}

      {cleaning && (
        <ChecklistModal
          washroom={cleaning}
          checklist={checklist}
          onClose={() => setCleaning(null)}
          onDone={load}
        />
      )}
    </div>
  );
}

// ── Assignments tab ───────────────────────────────────────────────────────────

function AssignmentsTab() {
  const today = new Date().toISOString().slice(0, 10);
  const [date,        setDate]        = useState(today);
  const [assignments, setAssignments] = useState([]);
  const [washrooms,   setWashrooms]   = useState([]);
  const [staff,       setStaff]       = useState([]);
  const [selStaff,    setSelStaff]    = useState('');
  const [selWashroom, setSelWashroom] = useState('');
  const [busy,        setBusy]        = useState(false);
  const [err,         setErr]         = useState(null);

  const load = useCallback(async () => {
    try {
      const [a, w, s] = await Promise.all([
        api.get(`/api/washroom-assignments?date=${date}`),
        api.get('/api/washrooms'),
        api.get('/api/staff'),
      ]);
      setAssignments(a);
      setWashrooms(w);
      setStaff(s.filter((x) => x.is_active));
    } catch (e) { setErr(e.message); }
  }, [date]);

  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!selStaff || !selWashroom) return;
    setBusy(true); setErr(null);
    try {
      await api.post('/api/washroom-assignments', {
        staff_id: Number(selStaff), washroom_id: Number(selWashroom), shift_date: date,
      });
      setSelStaff(''); setSelWashroom(''); await load();
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  };

  const remove = async (id) => {
    try { await api.del(`/api/washroom-assignments/${id}`); await load(); }
    catch (e) { setErr(e.message); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs text-slate-400 uppercase tracking-wider mb-1">Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm" />
        </div>
      </div>

      {err && <div className="text-rose-300 text-sm">{err}</div>}

      {/* Add form */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[140px]">
          <label className="block text-xs text-slate-400 uppercase tracking-wider mb-1">Employee</label>
          <select value={selStaff} onChange={(e) => setSelStaff(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm">
            <option value="">Select employee…</option>
            {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="flex-1 min-w-[140px]">
          <label className="block text-xs text-slate-400 uppercase tracking-wider mb-1">Washroom</label>
          <select value={selWashroom} onChange={(e) => setSelWashroom(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm">
            <option value="">Select washroom…</option>
            {washrooms.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </div>
        <button onClick={add} disabled={busy || !selStaff || !selWashroom}
          className="px-4 py-2 rounded bg-amber-500 text-slate-900 font-semibold text-sm hover:bg-amber-400 disabled:opacity-50">
          Assign
        </button>
      </div>

      {/* Assignments list */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
        {assignments.length === 0
          ? <div className="px-4 py-6 text-sm text-slate-400">No assignments for this date.</div>
          : (
            <table className="w-full text-sm">
              <thead className="bg-slate-700/50">
                <tr>
                  <th className="px-4 py-2 text-left text-xs uppercase tracking-wider text-slate-400">Employee</th>
                  <th className="px-4 py-2 text-left text-xs uppercase tracking-wider text-slate-400">Washroom</th>
                  <th className="px-4 py-2 text-left text-xs uppercase tracking-wider text-slate-400">Date</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {assignments.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-700/20">
                    <td className="px-4 py-2">{a.staff_name}</td>
                    <td className="px-4 py-2">{a.washroom_name}</td>
                    <td className="px-4 py-2 text-slate-400">{a.shift_date.slice(0, 10)}</td>
                    <td className="px-4 py-2 text-right">
                      <button onClick={() => remove(a.id)}
                        className="text-xs text-rose-400 hover:text-rose-300">Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        }
      </div>
    </div>
  );
}

// ── Logs tab ──────────────────────────────────────────────────────────────────

function LogsTab() {
  const today = new Date().toISOString().slice(0, 10);
  const [date,      setDate]      = useState(today);
  const [washroomF, setWashroomF] = useState('');
  const [logs,      setLogs]      = useState([]);
  const [washrooms, setWashrooms] = useState([]);
  const [loading,   setLoading]   = useState(false);

  useEffect(() => {
    api.get('/api/washrooms').then(setWashrooms).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ date });
      if (washroomF) params.set('washroom_id', washroomF);
      setLogs(await api.get(`/api/washroom-cleaning-logs?${params}`));
    } catch { setLogs([]); }
    finally { setLoading(false); }
  }, [date, washroomF]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs text-slate-400 uppercase tracking-wider mb-1">Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 uppercase tracking-wider mb-1">Washroom</label>
          <select value={washroomF} onChange={(e) => setWashroomF(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm">
            <option value="">All</option>
            {washrooms.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </div>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
        {loading ? (
          <div className="px-4 py-6 text-sm text-slate-400">Loading…</div>
        ) : logs.length === 0 ? (
          <div className="px-4 py-6 text-sm text-slate-400">No cleaning logs found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-700/50">
              <tr>
                <th className="px-4 py-2 text-left text-xs uppercase tracking-wider text-slate-400">Time</th>
                <th className="px-4 py-2 text-left text-xs uppercase tracking-wider text-slate-400">Washroom</th>
                <th className="px-4 py-2 text-left text-xs uppercase tracking-wider text-slate-400">Employee</th>
                <th className="px-4 py-2 text-left text-xs uppercase tracking-wider text-slate-400">Tasks done</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700">
              {logs.map((l) => (
                <tr key={l.id} className="hover:bg-slate-700/20">
                  <td className="px-4 py-2 text-slate-400">{new Date(l.cleaned_at).toLocaleString()}</td>
                  <td className="px-4 py-2 font-medium">{l.washroom_name}</td>
                  <td className="px-4 py-2">{l.staff_name || '—'}</td>
                  <td className="px-4 py-2 text-slate-400">
                    {Array.isArray(l.checklist_items) ? l.checklist_items.join(', ') : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function Washrooms() {
  const [tab, setTab] = useState('dashboard');

  const TABS = [
    { id: 'dashboard',   label: '🚽 Dashboard'   },
    { id: 'assignments', label: '👤 Assignments'  },
    { id: 'logs',        label: '📋 Logs'         },
  ];

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Washroom Cleaning</h1>

      <div className="flex gap-1 border-b border-slate-700">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 ${
              tab === t.id
                ? 'border-amber-500 text-amber-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >{t.label}</button>
        ))}
      </div>

      {tab === 'dashboard'   && <DashboardTab />}
      {tab === 'assignments' && <AssignmentsTab />}
      {tab === 'logs'        && <LogsTab />}
    </div>
  );
}
