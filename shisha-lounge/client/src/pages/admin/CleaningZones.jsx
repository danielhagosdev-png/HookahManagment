// Cleaning Zones Control Center — graphical dashboard, assignments, manage zones, logs.

import { useEffect, useState, useCallback } from 'react';
import { api } from '../../api/client';
import { getSocket } from '../../api/socket';

// ── Helpers ───────────────────────────────────────────────────────────────────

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

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function initials(name) {
  if (!name) return '?';
  return name.split(/\s+/).map((w) => w[0]).join('').toUpperCase().slice(0, 2);
}

// Display-layer name fix: rename legacy "Washroom 1/2" to gendered names
function displayName(name) {
  if (!name) return name;
  const t = name.trim().toLowerCase();
  if (t === 'washroom 1' || t === 'washroom1') return 'Washroom Gents';
  if (t === 'washroom 2' || t === 'washroom2') return 'Washroom Ladies';
  return name;
}

const STATUS_CFG = {
  clean:   { color: '#22c55e', label: 'Clean',    ring: '#22c55e', pulse: false },
  warning: { color: '#f59e0b', label: 'Due Soon', ring: '#f59e0b', pulse: false },
  overdue: { color: '#ef4444', label: 'Overdue',  ring: '#ef4444', pulse: true  },
};

// ── Status Ring (SVG circular progress) ──────────────────────────────────────

function StatusRing({ zone, intervalMins = 120, size = 80 }) {
  const cfg    = STATUS_CFG[zone.status] || STATUS_CFG.overdue;
  const mins   = zone.minutes_since_last_clean;
  const pct    = mins == null ? 100 : Math.min(100, Math.round((mins / intervalMins) * 100));
  const r      = (size / 2) - 6;
  const circ   = 2 * Math.PI * r;
  const offset = circ * (1 - pct / 100);

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#222" strokeWidth={5} />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none"
          stroke={cfg.ring}
          strokeWidth={5}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.8s ease, stroke 0.4s' }}
        />
      </svg>
      <div className="absolute flex flex-col items-center" style={{ transform: 'rotate(0deg)' }}>
        <span className="text-[10px] font-bold" style={{ color: cfg.color }}>
          {mins == null ? 'Never' : `${mins}m`}
        </span>
        <span className="text-[8px]" style={{ color: '#666' }}>since clean</span>
      </div>
    </div>
  );
}

// ── Checklist Modal ───────────────────────────────────────────────────────────

function ChecklistModal({ zone, staffList, onClose, onDone }) {
  const [checked,    setChecked]    = useState(new Set());
  const [notes,      setNotes]      = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [busy,       setBusy]       = useState(false);
  const [err,        setErr]        = useState(null);

  const toggle = (item) => setChecked((p) => {
    const s = new Set(p); s.has(item) ? s.delete(item) : s.add(item); return s;
  });

  const checkAll = () => setChecked(new Set(zone.checklist));

  const submit = async () => {
    setBusy(true); setErr(null);
    try {
      const body = {
        zone_id:         zone.id,
        completed_tasks: Array.from(checked),
        notes:           notes.trim() || undefined,
      };
      // If a specific staff member was selected (manager logging for someone), include it.
      // The API uses JWT user by default; this is informational only on the frontend.
      if (selectedId) body.staff_id = parseInt(selectedId, 10);
      await api.post('/api/cleaning-logs', body);
      onDone();
      onClose();
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  };

  const cfg = STATUS_CFG[zone.status] || STATUS_CFG.clean;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.85)' }} onClick={onClose}>
      <div
        className="rounded-2xl border w-full max-w-md flex flex-col"
        style={{ background: '#111', borderColor: '#2a2a2a', maxHeight: '88vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b flex items-center gap-3" style={{ borderColor: '#1e1e1e' }}>
          <span className="text-2xl">{zone.icon}</span>
          <div className="flex-1">
            <div className="font-bold text-base" style={{ color: cfg.color }}>Mark as Cleaned</div>
            <div className="text-sm" style={{ color: '#ccc' }}>{zone.name}</div>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 text-lg">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {err && (
            <div className="text-xs px-3 py-2 rounded-lg" style={{ background: '#dc262622', color: '#fca5a5', border: '1px solid #dc262644' }}>{err}</div>
          )}

          {/* Quick select all */}
          {zone.checklist.length > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-xs" style={{ color: '#888' }}>Checklist ({zone.checklist.length} tasks)</span>
              <button onClick={checkAll} className="text-xs" style={{ color: '#c9a227' }}>Select All</button>
            </div>
          )}

          {/* Tasks */}
          <div className="space-y-2">
            {zone.checklist.length === 0 ? (
              <div className="text-sm py-4 text-center" style={{ color: '#555' }}>No checklist tasks defined.</div>
            ) : zone.checklist.map((item) => (
              <label
                key={item}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl border cursor-pointer text-sm transition-colors select-none"
                style={{
                  background:    checked.has(item) ? '#16a34a1a' : '#1a1a1a',
                  borderColor:   checked.has(item) ? '#16a34a44' : '#2a2a2a',
                  color:         checked.has(item) ? '#86efac'   : '#ccc',
                }}
              >
                <input type="checkbox" className="accent-emerald-500 shrink-0"
                  checked={checked.has(item)} onChange={() => toggle(item)} />
                {item}
              </label>
            ))}
          </div>

          {/* Employee selector (optional — managers can pick who logged it) */}
          {staffList.length > 0 && (
            <div>
              <label className="block text-xs mb-1.5" style={{ color: '#888' }}>Logged by (optional)</label>
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                style={{ background: '#1a1a1a', border: '1px solid #333', color: '#f0f0f0' }}
              >
                <option value="">— my account (default) —</option>
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Notes */}
          <textarea
            className="w-full rounded-xl px-3 py-2.5 text-sm resize-none outline-none"
            style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', color: '#f0f0f0' }}
            rows={2}
            placeholder="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t flex gap-2" style={{ borderColor: '#1e1e1e' }}>
          <button onClick={onClose} className="py-2.5 px-4 rounded-xl text-sm" style={{ background: '#1a1a1a', color: '#888', border: '1px solid #2a2a2a' }}>
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={busy}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-40"
            style={{ background: '#22c55e', color: '#0d0d0d' }}
          >
            {busy ? 'Saving…' : `Submit Cleaning (${checked.size}/${zone.checklist.length})`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Zone Card ─────────────────────────────────────────────────────────────────

function ZoneCard({ zone, intervalMins, onMarkCleaned, onViewRequests, justCleaned }) {
  const cfg       = STATUS_CFG[zone.status] || STATUS_CFG.clean;
  const isOverdue = zone.status === 'overdue';
  const isClean   = zone.status === 'clean';

  return (
    <div
      className="rounded-2xl border flex flex-col relative overflow-hidden"
      style={{
        background:  '#111',
        borderColor:  justCleaned ? '#22c55eaa' : isOverdue ? cfg.color + '66' : '#1e1e1e',
        boxShadow:    justCleaned ? '0 0 24px #22c55e44' : isOverdue ? `0 0 20px ${cfg.color}22` : 'none',
        animation:    justCleaned ? 'none' : isOverdue ? 'overdue-glow 2.5s ease-in-out infinite' : 'none',
        transition:   'border-color 0.6s, box-shadow 0.6s',
      }}
    >
      {/* Large icon watermark */}
      <div className="absolute right-3 top-3 text-5xl select-none pointer-events-none" style={{ opacity: 0.07 }}>
        {zone.icon}
      </div>

      {/* Card header */}
      <div className="px-4 pt-4 pb-2 flex items-start gap-3">
        <div className="text-2xl shrink-0">{zone.icon}</div>
        <div className="flex-1 min-w-0">
          <div className="font-bold text-base truncate" style={{ color: zone.color }}>{displayName(zone.name)}</div>
          {zone.location && (
            <div className="text-xs truncate mt-0.5" style={{ color: '#666' }}>{zone.location}</div>
          )}
        </div>
        {/* Status badge */}
        <span
          className="shrink-0 text-xs px-2 py-0.5 rounded-full font-semibold"
          style={{ background: cfg.color + '22', color: cfg.color, border: `1px solid ${cfg.color}44` }}
        >
          {cfg.label}
        </span>
      </div>

      {/* Status ring + info */}
      <div className="px-4 py-3 flex items-center gap-4">
        <StatusRing zone={zone} intervalMins={intervalMins} size={72} />
        <div className="flex-1 space-y-1.5 text-xs">
          <div>
            <div style={{ color: '#666' }}>Last cleaned</div>
            <div style={{ color: '#ccc', fontWeight: zone.status === 'clean' ? 600 : 400 }}>
              {zone.last_cleaned_relative || fmtShiftCleaned(zone.last_cleaned_at)}
            </div>
          </div>
          <div>
            <div style={{ color: '#666' }}>By</div>
            <div style={{ color: '#ccc' }}>{zone.last_cleaned_by || '—'}</div>
          </div>
          <div>
            <div style={{ color: '#666' }}>Next due</div>
            <div style={{ color: cfg.color }}>{zone.next_clean_due_at ? fmtTime(zone.next_clean_due_at) : 'ASAP'}</div>
          </div>
        </div>
      </div>

      {/* Assigned today */}
      <div className="px-4 pb-3">
        <div className="text-[11px] mb-1.5" style={{ color: '#666' }}>Assigned today</div>
        {zone.assigned_employees_today.length === 0 ? (
          <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: '#ef444422', color: '#fca5a5', border: '1px solid #ef444444' }}>
            Unassigned
          </span>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {zone.assigned_employees_today.map((e) => (
              <span
                key={e.id}
                title={e.name}
                className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold border"
                style={{ background: zone.color + '22', borderColor: zone.color + '55', color: zone.color }}
              >
                {initials(e.name)}
              </span>
            ))}
            <span className="text-xs self-center ml-1" style={{ color: '#888' }}>
              {zone.assigned_employees_today.map((e) => e.name.split(' ')[0]).join(', ')}
            </span>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="px-4 pb-4 flex gap-2 mt-auto">
        <button
          onClick={() => onMarkCleaned(zone)}
          className="flex-1 py-2.5 rounded-xl text-sm font-bold"
          style={{ background: '#c9a227', color: '#0d0d0d' }}
        >
          🧹 Mark Cleaned
        </button>
        <button
          onClick={() => onViewRequests(zone)}
          className="py-2.5 px-3 rounded-xl text-sm"
          style={{ background: '#1a1a1a', color: '#888', border: '1px solid #2a2a2a' }}
          title="View customer requests"
        >
          📋
        </button>
      </div>
    </div>
  );
}

// ── Requests Mini-Panel ───────────────────────────────────────────────────────

function RequestsPanel({ zone, onClose }) {
  const [requests, setRequests] = useState([]);
  const [loading,  setLoading]  = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await api.get('/api/cleaning-requests');
      setRequests((Array.isArray(data) ? data : []).filter((r) => r.zone_id === zone.id));
    } catch { /* no-op */ }
    finally { setLoading(false); }
  }, [zone.id]);

  useEffect(() => { load(); }, [load]);

  const updateStatus = async (id, status) => {
    try {
      await api.put(`/api/cleaning-requests/${id}`, { status });
      load();
    } catch (e) { alert(e.message); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.85)' }} onClick={onClose}>
      <div
        className="rounded-2xl border w-full max-w-md flex flex-col"
        style={{ background: '#111', borderColor: '#2a2a2a', maxHeight: '80vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: '#1e1e1e' }}>
          <div>
            <div className="font-bold" style={{ color: '#c9a227' }}>Customer Requests</div>
            <div className="text-xs" style={{ color: '#888' }}>{zone.name}</div>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 text-lg">✕</button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {loading ? (
            <div className="text-center py-4 text-sm" style={{ color: '#888' }}>Loading…</div>
          ) : requests.length === 0 ? (
            <div className="text-center py-4 text-sm" style={{ color: '#555' }}>No requests for this zone.</div>
          ) : requests.map((r) => (
            <div key={r.id} className="rounded-xl border p-3 space-y-2" style={{ background: '#1a1a1a', borderColor: '#2a2a2a' }}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold" style={{ color: r.status === 'pending' ? '#f59e0b' : r.status === 'completed' ? '#22c55e' : '#888' }}>
                  {r.status.toUpperCase()}
                </span>
                <span className="text-xs" style={{ color: '#666' }}>{fmtDate(r.created_at)}</span>
              </div>
              {r.table_number && <div className="text-xs" style={{ color: '#888' }}>Table: {r.table_number}</div>}
              {r.message && <div className="text-sm" style={{ color: '#ccc' }}>{r.message}</div>}
              {r.status !== 'completed' && (
                <div className="flex gap-2">
                  {r.status === 'pending' && (
                    <button onClick={() => updateStatus(r.id, 'acknowledged')}
                      className="text-xs px-3 py-1 rounded-lg" style={{ background: '#f59e0b22', color: '#fcd34d', border: '1px solid #f59e0b44' }}>
                      Acknowledge
                    </button>
                  )}
                  <button onClick={() => updateStatus(r.id, 'completed')}
                    className="text-xs px-3 py-1 rounded-lg" style={{ background: '#16a34a22', color: '#86efac', border: '1px solid #16a34a44' }}>
                    Complete
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Dashboard Tab ─────────────────────────────────────────────────────────────

function DashboardTab({ zones, intervalMins, onRefresh, staffList }) {
  const [cleanTarget,   setCleanTarget]   = useState(null);
  const [requestTarget, setRequestTarget] = useState(null);
  const [flashId,       setFlashId]       = useState(null);

  // Flash the card green for 3 seconds when a zone is freshly cleaned.
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onCleaned = ({ zone }) => {
      if (zone?.id) {
        setFlashId(zone.id);
        setTimeout(() => setFlashId(null), 3000);
      }
    };
    socket.on('cleaning_logged', onCleaned);
    return () => socket.off('cleaning_logged', onCleaned);
  }, []);

  const overdueCount = zones.filter((z) => z.status === 'overdue').length;

  return (
    <>
      {overdueCount > 0 && (
        <div
          className="rounded-xl px-4 py-3 flex items-center gap-3 text-sm mb-4"
          style={{ background: '#ef444422', border: '1px solid #ef444444', color: '#fca5a5' }}
        >
          <span className="text-lg">⚠️</span>
          <strong>{overdueCount} zone{overdueCount > 1 ? 's' : ''} overdue</strong>
          <span style={{ color: '#f87171' }}>— cleaning required</span>
        </div>
      )}

      <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
        {zones.map((z) => (
          <ZoneCard
            key={z.id}
            zone={z}
            intervalMins={intervalMins}
            onMarkCleaned={setCleanTarget}
            onViewRequests={setRequestTarget}
            justCleaned={flashId === z.id}
          />
        ))}
        {zones.length === 0 && (
          <div className="col-span-3 rounded-2xl border p-10 text-center text-sm" style={{ background: '#111', borderColor: '#1e1e1e', color: '#555' }}>
            No active cleaning zones configured.
          </div>
        )}
      </div>

      {cleanTarget && (
        <ChecklistModal
          zone={cleanTarget}
          staffList={staffList}
          onClose={() => setCleanTarget(null)}
          onDone={onRefresh}
        />
      )}
      {requestTarget && (
        <RequestsPanel
          zone={requestTarget}
          onClose={() => setRequestTarget(null)}
        />
      )}
    </>
  );
}

// ── Assignments Tab ───────────────────────────────────────────────────────────

function AssignmentsTab({ zones, staffList }) {
  const today   = new Date().toISOString().slice(0, 10);
  const [date,  setDate]   = useState(today);
  const [assign, setAssign] = useState({});   // { zone_id: [staff_id,...] }
  const [saved,  setSaved]  = useState({});   // { zone_id: boolean }
  const [busy,   setBusy]   = useState({});
  const [msg,    setMsg]    = useState(null);

  const loadAssignments = useCallback(async () => {
    try {
      const data = await api.get(`/api/cleaning-assignments?date=${date}`);
      const map = {};
      for (const a of (Array.isArray(data) ? data : [])) {
        if (!map[a.zone_id]) map[a.zone_id] = [];
        if (!map[a.zone_id].includes(a.staff_id)) map[a.zone_id].push(a.staff_id);
      }
      setAssign(map);
    } catch { /* no-op */ }
  }, [date]);

  useEffect(() => { loadAssignments(); }, [loadAssignments]);

  const toggleEmployee = (zoneId, staffId) => {
    setAssign((prev) => {
      const cur = prev[zoneId] || [];
      const next = cur.includes(staffId) ? cur.filter((s) => s !== staffId) : [...cur, staffId];
      return { ...prev, [zoneId]: next };
    });
    setSaved((p) => ({ ...p, [zoneId]: false }));
  };

  const saveZone = async (zoneId) => {
    setBusy((p) => ({ ...p, [zoneId]: true }));
    try {
      await api.post('/api/cleaning-assignments/bulk', {
        zone_id:    zoneId,
        shift_date: date,
        staff_ids:  assign[zoneId] || [],
      });
      setSaved((p) => ({ ...p, [zoneId]: true }));
      setMsg({ type: 'ok', text: 'Saved!' });
      setTimeout(() => setMsg(null), 2000);
    } catch (e) { setMsg({ type: 'err', text: e.message }); }
    finally { setBusy((p) => ({ ...p, [zoneId]: false })); }
  };

  // Save All — bulk-saves every zone at once
  const saveAll = async () => {
    setMsg(null);
    let failed = 0;
    for (const zone of zones) {
      setBusy((p) => ({ ...p, [zone.id]: true }));
      try {
        await api.post('/api/cleaning-assignments/bulk', {
          zone_id:    zone.id,
          shift_date: date,
          staff_ids:  assign[zone.id] || [],
        });
        setSaved((p) => ({ ...p, [zone.id]: true }));
      } catch { failed++; }
      finally { setBusy((p) => ({ ...p, [zone.id]: false })); }
    }
    setMsg(
      failed === 0
        ? { type: 'ok',  text: `All ${zones.length} zones saved!` }
        : { type: 'err', text: `${failed} zone(s) failed to save` },
    );
    setTimeout(() => setMsg(null), 3000);
  };

  return (
    <div className="space-y-4">
      {/* Date picker + Save All */}
      <div className="flex items-center gap-3 flex-wrap">
        <label className="text-sm" style={{ color: '#888' }}>Date</label>
        <input
          type="date"
          value={date}
          onChange={(e) => { setDate(e.target.value); setSaved({}); }}
          className="rounded-lg px-3 py-1.5 text-sm outline-none"
          style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', color: '#f0f0f0' }}
        />
        {date === today && <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: '#c9a22722', color: '#c9a227' }}>Today</span>}

        {/* Save All button */}
        <button
          onClick={saveAll}
          disabled={zones.length === 0}
          className="ml-auto text-xs px-4 py-2 rounded-xl font-semibold disabled:opacity-40 transition-all"
          style={{ background: '#c9a227', color: '#0d0d0d' }}
        >
          💾 Save All
        </button>

        {msg && (
          <span className="text-xs px-2 py-1 rounded-lg" style={{ background: msg.type === 'ok' ? '#16a34a22' : '#dc262622', color: msg.type === 'ok' ? '#86efac' : '#fca5a5' }}>
            {msg.text}
          </span>
        )}
      </div>

      {/* Zone rows */}
      {zones.map((zone) => {
        const selected = assign[zone.id] || [];
        const isSaved  = saved[zone.id];
        const isBusy   = busy[zone.id];

        return (
          <div key={zone.id} className="rounded-2xl border p-4 space-y-3" style={{ background: '#111', borderColor: '#1e1e1e' }}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">{zone.icon}</span>
                <div>
                  <div className="font-semibold text-sm" style={{ color: zone.color }}>{displayName(zone.name)}</div>
                  {zone.location && <div className="text-xs" style={{ color: '#666' }}>{zone.location}</div>}
                </div>
              </div>
              <button
                onClick={() => saveZone(zone.id)}
                disabled={isBusy || isSaved}
                className="text-xs px-4 py-2 rounded-xl font-semibold disabled:opacity-40"
                style={{ background: isSaved ? '#16a34a22' : '#c9a22722', color: isSaved ? '#86efac' : '#c9a227', border: `1px solid ${isSaved ? '#16a34a44' : '#c9a22744'}` }}
              >
                {isBusy ? 'Saving…' : isSaved ? '✓ Saved' : 'Save'}
              </button>
            </div>

            {/* Employee chips — shows real photo if available, else first+last initials */}
            <div className="flex flex-wrap gap-2">
              {staffList.map((s) => {
                const on  = selected.includes(s.id);
                const ini = initials(s.name); // already uses first+last letters
                return (
                  <button
                    key={s.id}
                    onClick={() => toggleEmployee(zone.id, s.id)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-all border"
                    style={{
                      background:  on ? zone.color + '22' : '#1a1a1a',
                      borderColor: on ? zone.color + '66' : '#2a2a2a',
                      color:       on ? zone.color        : '#888',
                    }}
                  >
                    {s.photo_url ? (
                      <img
                        src={s.photo_url}
                        alt={s.name}
                        className="w-5 h-5 rounded-full object-cover shrink-0"
                        style={{ border: `1px solid ${on ? zone.color + '88' : '#444'}` }}
                      />
                    ) : (
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0"
                        style={{ background: on ? zone.color : '#333', color: on ? '#0d0d0d' : '#666' }}
                      >
                        {ini}
                      </span>
                    )}
                    {s.name}
                  </button>
                );
              })}
            </div>
            {selected.length === 0 && (
              <div className="text-xs" style={{ color: '#555' }}>No employees assigned for this date.</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Manage Zones Tab ──────────────────────────────────────────────────────────

const PRESET_ICONS = ['🧹', '🚽', '🍳', '🍹', '🛋️', '🧴', '🪣', '♻️', '🚿', '🗑️'];
const PRESET_COLORS = ['#c9a227', '#e74c3c', '#3498db', '#2ecc71', '#9b59b6', '#e67e22', '#1abc9c', '#e91e63'];

function ZoneEditModal({ zone, onClose, onDone }) {
  const isNew = !zone.id;
  const [form, setForm] = useState({
    name:     zone.name     || '',
    location: zone.location || '',
    icon:     zone.icon     || '🧹',
    color:    zone.color    || '#c9a227',
  });
  const [busy, setBusy] = useState(false);
  const [err,  setErr]  = useState(null);
  const [checklist,  setChecklist]  = useState([]);
  const [newTask,    setNewTask]    = useState('');
  const [taskBusy,   setTaskBusy]  = useState(false);

  const loadChecklist = useCallback(async () => {
    if (!zone.id) return;
    try {
      const data = await api.get(`/api/cleaning-zones/${zone.id}/checklist`);
      setChecklist(Array.isArray(data) ? data : []);
    } catch { /* no-op */ }
  }, [zone.id]);

  useEffect(() => { loadChecklist(); }, [loadChecklist]);

  const save = async () => {
    setBusy(true); setErr(null);
    try {
      if (isNew) {
        await api.post('/api/cleaning-zones', form);
      } else {
        await api.put(`/api/cleaning-zones/${zone.id}`, form);
      }
      onDone();
      onClose();
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  };

  const addTask = async () => {
    if (!newTask.trim() || !zone.id) return;
    setTaskBusy(true);
    try {
      await api.post(`/api/cleaning-zones/${zone.id}/checklist`, { task_description: newTask.trim() });
      setNewTask('');
      loadChecklist();
    } catch (e) { alert(e.message); }
    finally { setTaskBusy(false); }
  };

  const removeTask = async (taskId) => {
    try {
      await api.delete(`/api/cleaning-zones/${zone.id}/checklist/${taskId}`);
      loadChecklist();
    } catch (e) { alert(e.message); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.85)' }} onClick={onClose}>
      <div
        className="rounded-2xl border w-full max-w-lg flex flex-col"
        style={{ background: '#111', borderColor: '#2a2a2a', maxHeight: '90vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: '#1e1e1e' }}>
          <div className="font-bold text-base" style={{ color: '#c9a227' }}>{isNew ? 'New Zone' : 'Edit Zone'}</div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 text-lg">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {err && <div className="text-xs px-3 py-2 rounded-lg" style={{ background: '#dc262622', color: '#fca5a5', border: '1px solid #dc262644' }}>{err}</div>}

          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-xs mb-1.5" style={{ color: '#888' }}>Zone Name *</label>
              <input
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                style={{ background: '#1a1a1a', border: '1px solid #333', color: '#f0f0f0' }}
                placeholder="e.g. Kitchen, Washroom 1"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs mb-1.5" style={{ color: '#888' }}>Location</label>
              <input
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                style={{ background: '#1a1a1a', border: '1px solid #333', color: '#f0f0f0' }}
                placeholder="e.g. Back of house"
              />
            </div>
          </div>

          {/* Icon picker */}
          <div>
            <label className="block text-xs mb-1.5" style={{ color: '#888' }}>Icon</label>
            <div className="flex flex-wrap gap-2">
              {PRESET_ICONS.map((ic) => (
                <button
                  key={ic}
                  onClick={() => setForm((p) => ({ ...p, icon: ic }))}
                  className="w-9 h-9 rounded-lg text-xl flex items-center justify-center border transition-all"
                  style={{ background: form.icon === ic ? '#c9a22722' : '#1a1a1a', borderColor: form.icon === ic ? '#c9a22788' : '#2a2a2a' }}
                >
                  {ic}
                </button>
              ))}
            </div>
          </div>

          {/* Color picker */}
          <div>
            <label className="block text-xs mb-1.5" style={{ color: '#888' }}>Color</label>
            <div className="flex flex-wrap gap-2 items-center">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setForm((p) => ({ ...p, color: c }))}
                  className="w-7 h-7 rounded-full border-2 transition-all"
                  style={{ background: c, borderColor: form.color === c ? '#fff' : 'transparent' }}
                />
              ))}
              <input
                type="color"
                value={form.color}
                onChange={(e) => setForm((p) => ({ ...p, color: e.target.value }))}
                className="w-8 h-8 rounded cursor-pointer border-0"
                title="Custom color"
              />
            </div>
          </div>

          {/* Checklist editor (only for existing zones) */}
          {!isNew && (
            <div>
              <div className="text-xs mb-2" style={{ color: '#888' }}>Checklist Tasks ({checklist.length})</div>
              <div className="space-y-1.5 mb-3 max-h-40 overflow-y-auto">
                {checklist.map((t) => (
                  <div key={t.id} className="flex items-center gap-2 px-3 py-2 rounded-lg border" style={{ background: '#1a1a1a', borderColor: '#2a2a2a' }}>
                    <span className="flex-1 text-sm" style={{ color: '#ccc' }}>{t.task_description}</span>
                    <button onClick={() => removeTask(t.id)} className="text-xs" style={{ color: '#666' }}>✕</button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={newTask}
                  onChange={(e) => setNewTask(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addTask()}
                  placeholder="Add task…"
                  className="flex-1 rounded-lg px-3 py-1.5 text-sm outline-none"
                  style={{ background: '#1a1a1a', border: '1px solid #333', color: '#f0f0f0' }}
                />
                <button
                  onClick={addTask}
                  disabled={!newTask.trim() || taskBusy}
                  className="px-3 py-1.5 rounded-lg text-sm disabled:opacity-40"
                  style={{ background: '#c9a22722', color: '#c9a227', border: '1px solid #c9a22744' }}
                >+</button>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t flex gap-2" style={{ borderColor: '#1e1e1e' }}>
          <button onClick={onClose} className="py-2.5 px-4 rounded-xl text-sm" style={{ background: '#1a1a1a', color: '#888', border: '1px solid #2a2a2a' }}>Cancel</button>
          <button onClick={save} disabled={busy || !form.name.trim()} className="flex-1 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-40" style={{ background: '#c9a227', color: '#0d0d0d' }}>
            {busy ? 'Saving…' : isNew ? 'Create Zone' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ManageZonesTab({ zones, onRefresh }) {
  const [editTarget, setEditTarget] = useState(null);

  const archive = async (zone) => {
    if (!window.confirm(`Archive "${zone.name}"? It will no longer appear in the dashboard.`)) return;
    try {
      await api.delete(`/api/cleaning-zones/${zone.id}`);
      onRefresh();
    } catch (e) { alert(e.message); }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          onClick={() => setEditTarget({})}
          className="px-4 py-2 rounded-xl text-sm font-semibold"
          style={{ background: '#c9a227', color: '#0d0d0d' }}
        >+ New Zone</button>
      </div>

      <div className="rounded-2xl border overflow-hidden" style={{ borderColor: '#1e1e1e' }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ background: '#161616', borderBottom: '1px solid #1e1e1e' }}>
              <th className="px-4 py-3 text-left text-xs font-semibold" style={{ color: '#666' }}>Zone</th>
              <th className="px-4 py-3 text-left text-xs font-semibold" style={{ color: '#666' }}>Location</th>
              <th className="px-4 py-3 text-center text-xs font-semibold" style={{ color: '#666' }}>Tasks</th>
              <th className="px-4 py-3 text-right text-xs font-semibold" style={{ color: '#666' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {zones.map((z, i) => (
              <tr key={z.id} style={{ borderTop: i > 0 ? '1px solid #1e1e1e' : 'none', background: '#111' }}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{z.icon}</span>
                    <div>
                      <div className="font-medium" style={{ color: z.color }}>{displayName(z.name)}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs" style={{ color: '#888' }}>{z.location || '—'}</td>
                <td className="px-4 py-3 text-center">
                  <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: '#c9a22722', color: '#c9a227' }}>{z.checklist_count ?? 0}</span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => setEditTarget(z)}
                      className="text-xs px-3 py-1.5 rounded-lg"
                      style={{ background: '#1a1a1a', color: '#c9a227', border: '1px solid #2a2a2a' }}
                    >Edit</button>
                    <button
                      onClick={() => archive(z)}
                      className="text-xs px-3 py-1.5 rounded-lg"
                      style={{ background: '#1a1a1a', color: '#888', border: '1px solid #2a2a2a' }}
                    >Archive</button>
                  </div>
                </td>
              </tr>
            ))}
            {zones.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-sm" style={{ color: '#555' }}>No zones. Create one above.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {editTarget !== null && (
        <ZoneEditModal
          zone={editTarget}
          onClose={() => setEditTarget(null)}
          onDone={() => { onRefresh(); setEditTarget(null); }}
        />
      )}
    </div>
  );
}

// ── Logs Tab ──────────────────────────────────────────────────────────────────

function LogsTab({ zones, staffList }) {
  const today = new Date().toISOString().slice(0, 10);
  const [filters, setFilters] = useState({ date: today, zone_id: '', employee_id: '' });
  const [logs,    setLogs]    = useState([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.date)        params.set('date',        filters.date);
      if (filters.zone_id)     params.set('zone_id',     filters.zone_id);
      if (filters.employee_id) params.set('employee_id', filters.employee_id);
      const data = await api.get(`/api/cleaning-logs?${params}`);
      setLogs(Array.isArray(data) ? data : []);
    } catch { /* no-op */ }
    finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  const setF = (key, val) => setFilters((p) => ({ ...p, [key]: val }));

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs mb-1" style={{ color: '#888' }}>Date</label>
          <input type="date" value={filters.date} onChange={(e) => setF('date', e.target.value)}
            className="rounded-lg px-3 py-1.5 text-sm outline-none"
            style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', color: '#f0f0f0' }} />
        </div>
        <div>
          <label className="block text-xs mb-1" style={{ color: '#888' }}>Zone</label>
          <select value={filters.zone_id} onChange={(e) => setF('zone_id', e.target.value)}
            className="rounded-lg px-3 py-1.5 text-sm outline-none"
            style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', color: '#f0f0f0' }}>
            <option value="">All Zones</option>
            {zones.map((z) => <option key={z.id} value={z.id}>{z.icon} {displayName(z.name)}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs mb-1" style={{ color: '#888' }}>Employee</label>
          <select value={filters.employee_id} onChange={(e) => setF('employee_id', e.target.value)}
            className="rounded-lg px-3 py-1.5 text-sm outline-none"
            style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', color: '#f0f0f0' }}>
            <option value="">All Employees</option>
            {staffList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <button onClick={load} className="px-3 py-1.5 rounded-lg text-sm" style={{ background: '#1a1a1a', color: '#c9a227', border: '1px solid #2a2a2a' }}>↻ Refresh</button>
      </div>

      {/* Logs table */}
      <div className="rounded-2xl border overflow-hidden" style={{ borderColor: '#1e1e1e' }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ background: '#161616', borderBottom: '1px solid #1e1e1e' }}>
              {['Time','Zone','Employee','Tasks Done','Notes'].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold" style={{ color: '#666' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-sm" style={{ color: '#888' }}>Loading…</td></tr>
            ) : logs.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-sm" style={{ color: '#555' }}>No cleaning logs for this filter.</td></tr>
            ) : logs.map((log, i) => (
              <tr key={log.id} style={{ borderTop: i > 0 ? '1px solid #1e1e1e' : 'none', background: '#111' }}>
                <td className="px-4 py-3 text-xs" style={{ color: '#888', whiteSpace: 'nowrap' }}>
                  {fmtDate(log.cleaned_at)}
                </td>
                <td className="px-4 py-3">
                  <span className="flex items-center gap-1.5 text-xs">
                    <span>{log.icon}</span>
                    <span style={{ color: log.color || '#c9a227' }}>{log.zone_name}</span>
                  </span>
                </td>
                <td className="px-4 py-3 text-xs" style={{ color: '#ccc' }}>{log.staff_name || '—'}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {(Array.isArray(log.completed_tasks) ? log.completed_tasks : []).map((t) => (
                      <span key={t} className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: '#16a34a22', color: '#86efac' }}>{t}</span>
                    ))}
                    {(!log.completed_tasks || log.completed_tasks.length === 0) && (
                      <span className="text-xs" style={{ color: '#555' }}>—</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs" style={{ color: '#888' }}>{log.notes || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

const TABS = [
  { id: 'dashboard',   label: '🗺 Dashboard' },
  { id: 'assignments', label: '📋 Assignments' },
  { id: 'manage',      label: '⚙️ Manage Zones' },
  { id: 'logs',        label: '📝 Logs' },
];

export default function CleaningZones() {
  const [tab,          setTab]          = useState('dashboard');
  const [zones,        setZones]        = useState([]);     // status array
  const [allZones,     setAllZones]     = useState([]);     // management array (with checklist_count)
  const [staffList,    setStaffList]    = useState([]);
  const [intervalMins, setIntervalMins] = useState(120);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState(null);

  const loadStatus = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const [status, all, staff] = await Promise.all([
        api.get('/api/cleaning-zones/status'),
        api.get('/api/cleaning-zones'),
        api.get('/api/staff').catch(() => []),
      ]);
      setZones(Array.isArray(status) ? status : []);
      setAllZones(Array.isArray(all) ? all : []);
      setStaffList(Array.isArray(staff) ? staff : []);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load interval setting separately.
  useEffect(() => {
    api.get('/api/settings').then((obj) => {
      if (obj && obj.cleaning_default_interval_minutes) {
        setIntervalMins(parseInt(obj.cleaning_default_interval_minutes, 10) || 120);
      }
    }).catch(() => {});
  }, []);

  useEffect(() => { loadStatus(true); }, [loadStatus]);

  // Auto-refresh every 3 minutes (full reload from server).
  useEffect(() => {
    const id = setInterval(loadStatus, 3 * 60 * 1000);
    return () => clearInterval(id);
  }, [loadStatus]);

  // Tick status every 60 seconds using fixed schedule (no server call).
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      const sd = new Date();
      if (sd.getHours() < 2) sd.setDate(sd.getDate() - 1);
      sd.setHours(12, 0, 0, 0);
      const shiftStartMs   = sd.getTime();
      const elapsedMins    = (now - shiftStartMs) / 60000;
      const slotIndex      = Math.max(0, Math.floor(elapsedMins / intervalMins));
      const currentSlotMs  = shiftStartMs + slotIndex * intervalMins * 60000;
      const nextDueMs      = shiftStartMs + (slotIndex + 1) * intervalMins * 60000;
      const minsIntoSlot   = (now - currentSlotMs) / 60000;

      setZones((prev) => prev.map((z) => {
        const lastAt = z.last_cleaned_at ? new Date(z.last_cleaned_at).getTime() : null;
        const cleanedThisSlot = lastAt && lastAt >= currentSlotMs;
        const mins = lastAt ? Math.floor((now - lastAt) / 60000) : null;
        let status;
        if (cleanedThisSlot)                        status = 'clean';
        else if (minsIntoSlot < intervalMins / 2)   status = 'warning';
        else                                         status = 'overdue';
        return {
          ...z,
          minutes_since_last_clean: mins,
          next_clean_due_at: new Date(nextDueMs).toISOString(),
          status,
        };
      }));
    }, 60 * 1000);
    return () => clearInterval(id);
  }, [intervalMins]);

  // ── Socket listeners at parent level (always active regardless of tab) ───────
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    // When any zone is marked as clean — patch that zone immediately in state.
    const onCleaned = ({ zone: updatedZone }) => {
      if (updatedZone) {
        setZones((prev) => prev.map((z) =>
          z.id === updatedZone.id ? { ...z, ...updatedZone } : z,
        ));
      }
      // Always do a silent background refresh to keep everything in sync.
      loadStatus();
    };

    const onOverdue = ({ zone: updatedZone }) => {
      if (updatedZone) {
        setZones((prev) => prev.map((z) =>
          z.id === updatedZone.id ? { ...z, ...updatedZone } : z,
        ));
      }
    };

    socket.on('cleaning_logged',   onCleaned);
    socket.on('cleaning_overdue',  onOverdue);
    socket.on('cleaning_attention', loadStatus);

    return () => {
      socket.off('cleaning_logged',   onCleaned);
      socket.off('cleaning_overdue',  onOverdue);
      socket.off('cleaning_attention', loadStatus);
    };
  }, [loadStatus]);

  const overdueCount = zones.filter((z) => z.status === 'overdue').length;

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold" style={{ color: overdueCount > 0 ? '#ef4444' : '#c9a227' }}>
            🧹 Cleaning Zones
            {overdueCount > 0 && (
              <span className="ml-2 text-sm px-2 py-0.5 rounded-full animate-pulse" style={{ background: '#ef444422', color: '#ef4444' }}>
                {overdueCount} overdue
              </span>
            )}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: '#666' }}>
            {zones.length} active zones · last updated {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
        <button
          onClick={loadStatus}
          className="px-3 py-1.5 rounded-lg text-sm font-medium"
          style={{ background: '#1a1a1a', color: '#c9a227', border: '1px solid #2a2a2a' }}
        >↻ Refresh</button>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 p-1 rounded-xl" style={{ background: '#161616' }}>
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className="flex-1 py-2 rounded-lg text-sm font-medium transition-all"
            style={{
              background: tab === t.id ? '#1a1a1a' : 'transparent',
              color:      tab === t.id ? '#c9a227' : '#666',
              border:     tab === t.id ? '1px solid #2a2a2a' : '1px solid transparent',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl px-4 py-3 text-sm" style={{ background: '#dc262622', color: '#fca5a5', border: '1px solid #dc262644' }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-sm" style={{ color: '#888' }}>Loading cleaning zones…</div>
      ) : (
        <>
          {tab === 'dashboard' && (
            <DashboardTab zones={zones} intervalMins={intervalMins} onRefresh={loadStatus} staffList={staffList} />
          )}
          {tab === 'assignments' && (
            <AssignmentsTab zones={allZones} staffList={staffList} />
          )}
          {tab === 'manage' && (
            <ManageZonesTab zones={allZones} onRefresh={loadStatus} />
          )}
          {tab === 'logs' && (
            <LogsTab zones={allZones} staffList={staffList} />
          )}
        </>
      )}

      {/* CSS animations */}
      <style>{`
        @keyframes overdue-glow {
          0%, 100% { box-shadow: 0 0 12px #ef444422; }
          50%       { box-shadow: 0 0 28px #ef444466; }
        }
        @keyframes clean-flash {
          0%   { box-shadow: 0 0 0px #22c55e00; }
          30%  { box-shadow: 0 0 32px #22c55e88; }
          100% { box-shadow: 0 0 8px  #22c55e22; }
        }
      `}</style>
    </div>
  );
}
