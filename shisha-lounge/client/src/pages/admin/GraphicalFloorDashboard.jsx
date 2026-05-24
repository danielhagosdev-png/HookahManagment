// Graphical Floor Dashboard — real-time visual control panel for the lounge.
// Shows areas → zones → table icons with live status colours, waiter assignments,
// occupancy bars, and socket-driven updates.

import { useEffect, useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { getSocket } from '../../api/socket';

// ── Status config ────────────────────────────────────────────────────────────

const STATUS = {
  available: { bg: '#16a34a22', border: '#16a34a', dot: '#22c55e', label: 'Available',   text: '#86efac' },
  occupied:  { bg: '#92400e22', border: '#f59e0b', dot: '#f59e0b', label: 'Occupied',    text: '#fcd34d' },
  cleaning:  { bg: '#0369a122', border: '#38bdf8', dot: '#38bdf8', label: 'Cleaning',    text: '#7dd3fc' },
  reserved:  { bg: '#33333322', border: '#6b7280', dot: '#9ca3af', label: 'Reserved',    text: '#9ca3af' },
};

const OCCUPANCY_COLOR = (pct) =>
  pct >= 80 ? '#ef4444' : pct >= 50 ? '#f59e0b' : '#22c55e';

// ── Tooltip ──────────────────────────────────────────────────────────────────

function TableTooltip({ table, onClose, onAction }) {
  const cfg = STATUS[table.status] || STATUS.available;
  const mins = table.session_minutes;
  const h = mins != null ? Math.floor(mins / 60) : 0;
  const m = mins != null ? mins % 60 : 0;
  const elapsed = mins != null ? (h > 0 ? `${h}h ${m}m` : `${m}m`) : null;

  return (
    <div
      className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-52 rounded-xl border shadow-2xl"
      style={{ background: '#1a1a1a', borderColor: cfg.border + '80' }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="px-3 py-2 border-b border-slate-700 flex items-center justify-between">
        <span className="font-bold text-sm" style={{ color: cfg.text }}>{table.label}</span>
        <button onClick={onClose} className="text-slate-500 hover:text-slate-300 text-xs">✕</button>
      </div>
      <div className="px-3 py-2 space-y-1 text-xs text-slate-300">
        <div className="flex justify-between">
          <span className="text-slate-500">Status</span>
          <span style={{ color: cfg.text }}>{cfg.label}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Seats</span>
          <span>{table.seats}</span>
        </div>
        {table.waiter_name && (
          <div className="flex justify-between">
            <span className="text-slate-500">Waiter</span>
            <span>{table.waiter_name}</span>
          </div>
        )}
        {elapsed && (
          <div className="flex justify-between">
            <span className="text-slate-500">Open for</span>
            <span className="text-amber-300">{elapsed}</span>
          </div>
        )}
      </div>
      <div className="px-3 py-2 border-t border-slate-700 flex gap-1.5">
        {table.status === 'available' && (
          <button
            onClick={() => onAction('start', table)}
            className="flex-1 py-1.5 rounded-lg text-xs font-semibold text-slate-900"
            style={{ background: '#22c55e' }}
          >Start Session</button>
        )}
        {table.status === 'occupied' && (
          <button
            onClick={() => onAction('view', table)}
            className="flex-1 py-1.5 rounded-lg text-xs font-semibold"
            style={{ background: '#f59e0b22', color: '#fcd34d', border: '1px solid #f59e0b66' }}
          >View Session</button>
        )}
        {table.status === 'cleaning' && (
          <button
            onClick={() => onAction('clean', table)}
            className="flex-1 py-1.5 rounded-lg text-xs font-semibold"
            style={{ background: '#38bdf822', color: '#7dd3fc', border: '1px solid #38bdf866' }}
          >Mark Available</button>
        )}
      </div>
    </div>
  );
}

// ── Table icon ───────────────────────────────────────────────────────────────

function initials(name) {
  if (!name) return '?';
  return name.split(/\s+/).map((w) => w[0]).join('').toUpperCase().slice(0, 2);
}

function TableIcon({ table, onAction, selectable, selected, onSelect }) {
  const [showTip, setShowTip] = useState(false);
  const cfg = STATUS[table.status] || STATUS.available;
  const isOccupied = table.status === 'occupied';
  // Support both old single-name (legacy) and new array format.
  const assignedNames = table.assigned_waiter_names?.length
    ? table.assigned_waiter_names
    : table.assigned_waiter_name ? [table.assigned_waiter_name] : [];
  const assignedWaiter = assignedNames[0] || null;

  return (
    <div className="relative flex flex-col items-center" style={{ width: 60 }}>
      {selectable && (
        <input
          type="checkbox"
          checked={!!selected}
          onChange={onSelect}
          className="absolute -top-1 -left-1 z-10 accent-amber-500 w-3.5 h-3.5 cursor-pointer"
          onClick={(e) => e.stopPropagation()}
        />
      )}
      <button
        onClick={() => selectable ? onSelect?.() : setShowTip((v) => !v)}
        className="relative flex flex-col items-center justify-center rounded-xl font-bold text-sm transition-transform hover:scale-110 active:scale-95"
        style={{
          width: 52, height: 52,
          background: selected ? '#c9a22733' : cfg.bg,
          border: `2px solid ${selected ? '#c9a227' : cfg.border}${isOccupied ? 'cc' : '88'}`,
          color: cfg.text,
          boxShadow: isOccupied ? `0 0 12px ${cfg.border}44` : 'none',
          animation: isOccupied ? 'occupied-pulse 2.4s ease-in-out infinite' : 'none',
        }}
      >
        {table.label}
        {table.status === 'occupied' && (
          <span
            className="absolute -top-1 -right-1 w-3 h-3 rounded-full border-2"
            style={{ background: cfg.dot, borderColor: '#0d0d0d' }}
          />
        )}
        {/* Waiter assignment badge — shows count if multiple */}
        {assignedWaiter && !isOccupied && (
          <span
            title={assignedNames.join(', ')}
            className="absolute -bottom-1 -right-1 min-w-4 h-4 px-0.5 rounded-full flex items-center justify-center text-[8px] font-bold border"
            style={{ background: '#7c3aed', borderColor: '#0d0d0d', color: '#fff' }}
          >
            {assignedNames.length > 1 ? assignedNames.length : initials(assignedWaiter)}
          </span>
        )}
      </button>
      {!selectable && showTip && (
        <TableTooltip
          table={table}
          onClose={() => setShowTip(false)}
          onAction={(type, t) => { setShowTip(false); onAction(type, t); }}
        />
      )}
    </div>
  );
}

// ── Zone assign panel (modal) ─────────────────────────────────────────────────
// Supports multiple waiters per table (peak hours). Assignments are ADDITIVE —
// assigning a new waiter never removes existing ones. Each assigned waiter can
// be individually removed with the ✕ button on their badge.

function ZoneAssignPanel({ zone, staffList, onClose, onDone }) {
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [waiterId,    setWaiterId]    = useState('');
  const [busy,        setBusy]        = useState(false);
  const [msg,         setMsg]         = useState(null);
  // Local copy of tables so we can update assignments without re-fetching areas.
  const [tables, setTables] = useState(zone.tables || []);

  // Refresh assignments for this zone from the assignments endpoint.
  const refreshAssignments = async () => {
    try {
      const rows = await api.get(`/api/waiter-tables?zone_id=${zone.id}`);
      // rows: [{id, staff_id, table_id, zone_id, staff_name, table_label}]
      // Rebuild assigned_waiter_names per table.
      const byTable = {};
      for (const r of rows) {
        if (!byTable[r.table_id]) byTable[r.table_id] = [];
        byTable[r.table_id].push({ id: r.id, staff_id: r.staff_id, name: r.staff_name });
      }
      setTables((prev) => prev.map((t) => ({
        ...t,
        assigned_waiter_names: (byTable[t.id] || []).map((w) => w.name),
        assigned_waiter_ids:   (byTable[t.id] || []).map((w) => w.staff_id),
        _assignments:          byTable[t.id] || [],
      })));
    } catch { /* non-fatal */ }
  };

  useEffect(() => { refreshAssignments(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const flash = (type, text) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 3500);
  };

  const allIds = tables.map((t) => t.id);
  const allSelected = allIds.length > 0 && allIds.every((id) => selectedIds.has(id));
  const toggleAll = () => setSelectedIds(allSelected ? new Set() : new Set(allIds));
  const toggleOne = (id) => setSelectedIds((prev) => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  // Add a waiter to selected tables (additive — never clears others).
  const assignSelected = async () => {
    if (!waiterId)           { flash('err', 'Pick a waiter first.'); return; }
    if (selectedIds.size === 0) { flash('err', 'Select at least one table.'); return; }
    setBusy(true);
    try {
      await api.post('/api/waiter-tables/bulk', {
        staff_id:  parseInt(waiterId, 10),
        table_ids: [...selectedIds],
        zone_id:   zone.id,
      });
      flash('ok', `Added waiter to ${selectedIds.size} table(s).`);
      setSelectedIds(new Set());
      await refreshAssignments();
      onDone();
    } catch (err) { flash('err', err.message); }
    finally { setBusy(false); }
  };

  // Add a waiter to ALL tables in the zone.
  const assignAll = async () => {
    if (!waiterId) { flash('err', 'Pick a waiter first.'); return; }
    setBusy(true);
    try {
      await api.post('/api/waiter-tables/bulk', {
        staff_id:  parseInt(waiterId, 10),
        table_ids: [],   // empty → backend assigns all tables in zone
        zone_id:   zone.id,
      });
      flash('ok', `Waiter added to all ${tables.length} tables.`);
      setSelectedIds(new Set());
      await refreshAssignments();
      onDone();
    } catch (err) { flash('err', err.message); }
    finally { setBusy(false); }
  };

  // Remove ONE specific waiter from ONE table.
  const removeWaiter = async (staffId, tableId) => {
    setBusy(true);
    try {
      await api.delete('/api/waiter-tables/unassign', { staff_id: staffId, table_id: tableId });
      await refreshAssignments();
      onDone();
    } catch (err) { flash('err', err.message); }
    finally { setBusy(false); }
  };

  // Remove ALL assignments for a specific waiter across this entire zone.
  const removeWaiterFromZone = async (staffId, staffName) => {
    if (!window.confirm(`Remove ${staffName} from all tables in "${zone.name}"?`)) return;
    setBusy(true);
    try {
      const tableIds = tables.map((t) => t.id);
      await api.delete('/api/waiter-tables/bulk', { table_ids: tableIds, zone_id: zone.id, staff_id: staffId });
      // If bulk delete by staff_id isn't supported, fall back to individual removes:
      // await Promise.all(tableIds.map((tid) => api.delete('/api/waiter-tables/unassign', { staff_id: staffId, table_id: tid }).catch(() => {})));
      await refreshAssignments();
      flash('ok', `${staffName} removed from zone.`);
      onDone();
    } catch {
      // Fallback: remove one by one
      await Promise.all(
        tables.map((t) =>
          api.delete('/api/waiter-tables/unassign', { staff_id: staffId, table_id: t.id }).catch(() => {}),
        ),
      );
      await refreshAssignments();
      onDone();
    } finally { setBusy(false); }
  };

  // Clear every assignment in this zone.
  const clearAll = async () => {
    if (!window.confirm(`Remove ALL waiter assignments in "${zone.name}"?`)) return;
    setBusy(true);
    try {
      await api.delete(`/api/waiter-tables/clear?zone_id=${zone.id}`);
      flash('ok', 'All assignments cleared.');
      await refreshAssignments();
      onDone();
    } catch (err) { flash('err', err.message); }
    finally { setBusy(false); }
  };

  const s = zone.zone_stats || {};
  const pct = s.occupancy_percent ?? 0;
  const barColor = OCCUPANCY_COLOR(pct);

  // Build per-zone summary: which waiters are assigned (unique) and how many tables each.
  const waiterSummary = {};
  for (const t of tables) {
    for (const a of (t._assignments || [])) {
      if (!waiterSummary[a.staff_id]) waiterSummary[a.staff_id] = { name: a.name, count: 0 };
      waiterSummary[a.staff_id].count++;
    }
  }
  const assignedWaiters = Object.entries(waiterSummary).map(([id, v]) => ({ staff_id: parseInt(id), ...v }));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.85)' }}
      onClick={onClose}
    >
      <div
        className="rounded-2xl border flex flex-col"
        style={{ background: '#111', borderColor: '#2a2a2a', width: '90vw', maxWidth: 680, maxHeight: '90vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: '#1e1e1e' }}>
          <div>
            <div className="font-bold text-base" style={{ color: '#c9a227' }}>
              Assign Waiters — {zone.name}
            </div>
            <div className="text-xs mt-0.5" style={{ color: '#666' }}>
              Assignments are additive — multiple waiters can share tables for peak hours.
            </div>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 text-lg leading-none">✕</button>
        </div>

        {/* Stats + current waiters strip */}
        <div className="px-5 py-3 border-b space-y-2" style={{ borderColor: '#1e1e1e' }}>
          <div className="flex items-center gap-4 text-xs" style={{ color: '#888' }}>
            <div className="flex items-center gap-2">
              <div className="h-1.5 rounded-full" style={{ background: '#222', width: 100 }}>
                <div className="h-1.5 rounded-full" style={{ width: `${pct}%`, background: barColor }} />
              </div>
              <span style={{ color: barColor }}>{pct}%</span>
            </div>
            <span>{s.occupied ?? 0} occupied · {s.available ?? 0} available · {s.total_tables ?? 0} tables</span>
          </div>

          {/* Current waiter assignment summary */}
          {assignedWaiters.length > 0 ? (
            <div className="flex flex-wrap gap-2 items-center">
              <span className="text-xs" style={{ color: '#666' }}>Assigned:</span>
              {assignedWaiters.map((w) => (
                <span
                  key={w.staff_id}
                  className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full"
                  style={{ background: '#7c3aed22', border: '1px solid #7c3aed44', color: '#c4b5fd' }}
                >
                  {w.name}
                  <span style={{ color: '#888' }}>({w.count} tables)</span>
                  <button
                    onClick={() => removeWaiterFromZone(w.staff_id, w.name)}
                    style={{ color: '#888', marginLeft: 2 }}
                    className="hover:text-red-400 transition-colors leading-none"
                    title={`Remove ${w.name} from all tables in this zone`}
                    disabled={busy}
                  >✕</button>
                </span>
              ))}
            </div>
          ) : (
            <div className="text-xs" style={{ color: '#555' }}>No waiters assigned to this zone yet.</div>
          )}
        </div>

        {/* Table grid */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="flex items-center gap-2 mb-3">
            <label className="flex items-center gap-2 cursor-pointer text-sm select-none" style={{ color: '#ccc' }}>
              <input
                type="checkbox" checked={allSelected} onChange={toggleAll}
                className="accent-amber-500 w-4 h-4"
              />
              Select all ({allIds.length})
            </label>
            {selectedIds.size > 0 && (
              <span className="text-xs ml-2" style={{ color: '#c9a227' }}>{selectedIds.size} selected</span>
            )}
          </div>

          {tables.length === 0 ? (
            <div className="text-sm py-6 text-center" style={{ color: '#555' }}>No tables in this zone.</div>
          ) : (
            <div className="flex flex-wrap gap-3">
              {tables.map((t) => {
                const assignments = t._assignments || [];
                return (
                  <div key={t.id} className="flex flex-col items-center gap-1" style={{ minWidth: 70 }}>
                    <TableIcon
                      table={t} onAction={() => {}}
                      selectable selected={selectedIds.has(t.id)}
                      onSelect={() => toggleOne(t.id)}
                    />
                    {/* All assigned waiters with individual remove */}
                    <div className="flex flex-col gap-0.5 w-full items-center">
                      {assignments.map((a) => (
                        <span
                          key={a.staff_id}
                          className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full w-full justify-center"
                          style={{ background: '#7c3aed22', color: '#a78bfa', maxWidth: 70 }}
                          title={a.name}
                        >
                          <span className="truncate">{a.name.split(' ')[0]}</span>
                          <button
                            onClick={() => removeWaiter(a.staff_id, t.id)}
                            className="hover:text-red-400 shrink-0"
                            style={{ color: '#666', lineHeight: 1 }}
                            disabled={busy}
                            title={`Remove ${a.name} from this table`}
                          >✕</button>
                        </span>
                      ))}
                      {assignments.length === 0 && (
                        <span className="text-[10px]" style={{ color: '#444' }}>unassigned</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t space-y-3" style={{ borderColor: '#1e1e1e' }}>
          {msg && (
            <div
              className="text-xs px-3 py-2 rounded-lg"
              style={{
                background: msg.type === 'ok' ? '#16a34a22' : '#dc262622',
                color:      msg.type === 'ok' ? '#86efac'   : '#fca5a5',
                border: `1px solid ${msg.type === 'ok' ? '#16a34a44' : '#dc262644'}`,
              }}
            >{msg.text}</div>
          )}

          {/* Waiter picker */}
          <div className="flex items-center gap-2">
            <label className="text-xs shrink-0" style={{ color: '#888' }}>Add waiter</label>
            <select
              value={waiterId}
              onChange={(e) => setWaiterId(e.target.value)}
              className="flex-1 rounded-lg px-3 py-1.5 text-sm outline-none"
              style={{ background: '#1a1a1a', border: '1px solid #333', color: '#f0f0f0' }}
            >
              <option value="">— select waiter —</option>
              {staffList.map((w) => (
                <option key={w.id} value={w.id}>{w.name} ({w.role})</option>
              ))}
            </select>
          </div>

          {/* Action buttons */}
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={assignSelected}
              disabled={busy || selectedIds.size === 0 || !waiterId}
              className="flex-1 py-2 rounded-xl text-sm font-semibold disabled:opacity-40"
              style={{ background: '#c9a22722', color: '#c9a227', border: '1px solid #c9a22744' }}
            >
              + Add to Selected ({selectedIds.size})
            </button>
            <button
              onClick={assignAll}
              disabled={busy || !waiterId || tables.length === 0}
              className="flex-1 py-2 rounded-xl text-sm font-semibold disabled:opacity-40"
              style={{ background: '#16a34a22', color: '#86efac', border: '1px solid #16a34a44' }}
            >
              + Add to All Tables
            </button>
            <button
              onClick={clearAll}
              disabled={busy || tables.length === 0}
              className="py-2 px-4 rounded-xl text-sm font-semibold disabled:opacity-40"
              style={{ background: '#dc262622', color: '#fca5a5', border: '1px solid #dc262644' }}
            >
              Clear Zone
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Zone card ────────────────────────────────────────────────────────────────

function ZoneCard({ zone, onAction, onOpenAssign }) {
  const s = zone.zone_stats || {};
  const pct = s.occupancy_percent ?? 0;
  const barColor = OCCUPANCY_COLOR(pct);
  const waiters  = s.assigned_waiters || [];

  return (
    <div
      className="rounded-2xl border flex flex-col"
      style={{ background: '#111111', borderColor: '#2a2a2a', minWidth: 200 }}
    >
      {/* Zone header */}
      <div className="px-4 py-3 flex items-center justify-between border-b" style={{ borderColor: '#1e1e1e' }}>
        <div>
          <span className="font-bold text-sm" style={{ color: '#c9a227' }}>Area {zone.name}</span>
          {(zone.description || zone.zone_stats?.description) && (
            <div className="text-xs mt-0.5" style={{ color: '#888' }}>
              {zone.description || zone.zone_stats?.description}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs" style={{ color: '#888' }}>
            {s.occupied ?? 0}/{s.total_tables ?? 0}
          </span>
          <button
            onClick={() => onOpenAssign(zone)}
            title="Assign / manage waiters for this zone"
            className="text-xs px-2 py-0.5 rounded-lg transition-colors"
            style={{ background: '#7c3aed22', color: '#a78bfa', border: '1px solid #7c3aed44' }}
          >
            👤 {waiters.length > 0 ? `${waiters.length} waiter${waiters.length > 1 ? 's' : ''}` : 'Assign'}
          </button>
        </div>
      </div>

      {/* Occupancy bar */}
      <div className="px-4 pt-2 pb-1">
        <div className="flex items-center gap-2">
          <div className="flex-1 h-1.5 rounded-full" style={{ background: '#222' }}>
            <div
              className="h-1.5 rounded-full transition-all duration-700"
              style={{ width: `${pct}%`, background: barColor }}
            />
          </div>
          <span className="text-xs font-semibold" style={{ color: barColor, minWidth: 34 }}>
            {pct}%
          </span>
        </div>
      </div>

      {/* Table grid */}
      <div className="px-3 py-3 flex flex-wrap gap-3 flex-1">
        {zone.tables.length === 0 ? (
          <span className="text-xs" style={{ color: '#555' }}>No tables</span>
        ) : (
          zone.tables.map((t) => (
            <TableIcon key={t.id} table={t} onAction={onAction} />
          ))
        )}
      </div>

      {/* Zone footer: status counts + waiters */}
      <div className="px-4 py-2 border-t flex items-center justify-between" style={{ borderColor: '#1e1e1e' }}>
        <div className="flex gap-2">
          {[
            { key: 'available',      color: '#22c55e' },
            { key: 'occupied',       color: '#f59e0b' },
            { key: 'cleaning',       color: '#38bdf8' },
            { key: 'reserved',       color: '#6b7280' },
          ].filter((x) => (s[x.key] || 0) > 0).map((x) => (
            <span key={x.key} className="flex items-center gap-1 text-xs" style={{ color: x.color }}>
              <span className="w-2 h-2 rounded-full inline-block" style={{ background: x.color }} />
              {s[x.key]}
            </span>
          ))}
        </div>
        {waiters.length > 0 && (
          <div className="flex items-center gap-1 text-xs" style={{ color: '#888' }}>
            <span>👤</span>
            <span>{waiters[0]}</span>
            {waiters.length > 1 && (
              <span style={{ color: '#c9a227' }}>+{waiters.length - 1}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Area panel ───────────────────────────────────────────────────────────────

function AreaPanel({ area, onAction, onOpenAssign }) {
  const totalTables    = area.zones.reduce((s, z) => s + (z.zone_stats?.total_tables ?? 0), 0);
  const totalOccupied  = area.zones.reduce((s, z) => s + (z.zone_stats?.occupied     ?? 0), 0);
  const areaPct        = totalTables > 0 ? Math.round((totalOccupied / totalTables) * 100) : 0;
  const barColor       = OCCUPANCY_COLOR(areaPct);

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: '#0d0d0d', borderColor: '#1e1e1e' }}>
      {/* Area title bar */}
      <div
        className="px-5 py-3 flex items-center justify-between"
        style={{ background: '#161616', borderBottom: '1px solid #1e1e1e' }}
      >
        <span className="font-semibold text-base" style={{ color: '#f0f0f0' }}>{area.name}</span>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-28 h-1.5 rounded-full" style={{ background: '#222' }}>
              <div
                className="h-1.5 rounded-full transition-all duration-700"
                style={{ width: `${areaPct}%`, background: barColor }}
              />
            </div>
            <span className="text-xs font-semibold" style={{ color: barColor }}>
              {totalOccupied}/{totalTables} occupied
            </span>
          </div>
          {/* Status legend */}
          <div className="hidden sm:flex items-center gap-2 text-xs" style={{ color: '#666' }}>
            {Object.entries(STATUS).map(([k, v]) => (
              <span key={k} className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full inline-block" style={{ background: v.dot }} />
                {v.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Zones */}
      {area.zones.length === 0 ? (
        <div className="px-5 py-6 text-sm" style={{ color: '#555' }}>No areas in this category.</div>
      ) : (
        <div className="p-4 flex flex-wrap gap-4">
          {area.zones.map((zone) => (
            <ZoneCard key={zone.id} zone={zone} onAction={onAction} onOpenAssign={onOpenAssign} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Confirmation modal ───────────────────────────────────────────────────────

function ConfirmModal({ table, onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.8)' }}>
      <div className="rounded-2xl border p-6 w-80 space-y-4" style={{ background: '#1a1a1a', borderColor: '#2a2a2a' }}>
        <div className="text-lg font-bold" style={{ color: '#c9a227' }}>Start Session</div>
        <div className="text-sm" style={{ color: '#ccc' }}>
          Start a new session for <strong style={{ color: '#fff' }}>{table.label}</strong>?
        </div>
        <div className="flex gap-2 pt-1">
          <button onClick={onCancel}
            className="flex-1 py-2 rounded-xl text-sm"
            style={{ background: '#222', color: '#888', border: '1px solid #333' }}>
            Cancel
          </button>
          <button onClick={onConfirm}
            className="flex-1 py-2 rounded-xl text-sm font-semibold"
            style={{ background: '#22c55e', color: '#0d0d0d' }}>
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

export default function GraphicalFloorDashboard({ onEditLayout }) {
  const [areas,       setAreas]       = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState(null);
  const [startTarget, setStartTarget] = useState(null);   // table awaiting confirm
  const [fullscreen,  setFullscreen]  = useState(false);
  const [assignZone,  setAssignZone]  = useState(null);   // zone whose assign panel is open
  const [staffList,   setStaffList]   = useState([]);
  const navigate  = useNavigate();
  const areaRef   = useRef(null);

  const loadAreas = useCallback(async () => {
    try {
      const data = await api.get('/api/areas');
      setAreas(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAreas(); }, [loadAreas]);

  // Load staff list once for the assign panel waiter dropdown.
  useEffect(() => {
    api.get('/api/staff').then((data) => {
      setStaffList(Array.isArray(data) ? data : []);
    }).catch(() => {});
  }, []);

  // ── Socket: live table updates ────────────────────────────────────────────

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const onTableUpdated = ({ table: updated }) => {
      if (!updated) return;
      setAreas((prev) => prev.map((area) => ({
        ...area,
        zones: area.zones.map((zone) => {
          const newTables = zone.tables.map((t) =>
            t.id === updated.id ? { ...t, ...updated } : t,
          );
          // Recompute zone_stats inline.
          const counts = { available: 0, occupied: 0, cleaning: 0, reserved: 0 };
          newTables.forEach((t) => { if (counts[t.status] !== undefined) counts[t.status]++; });
          const total = newTables.length;
          return {
            ...zone,
            tables: newTables,
            zone_stats: {
              ...zone.zone_stats,
              ...counts,
              total_tables: total,
              occupancy_percent: total > 0 ? Math.round((counts.occupied / total) * 100) : 0,
            },
          };
        }),
      })));
    };

    socket.on('table_updated',  onTableUpdated);
    socket.on('tables:updated', onTableUpdated);
    return () => {
      socket.off('table_updated',  onTableUpdated);
      socket.off('tables:updated', onTableUpdated);
    };
  }, []);

  // ── Table actions ─────────────────────────────────────────────────────────

  const handleAction = async (type, table) => {
    if (type === 'start') {
      setStartTarget(table);
    } else if (type === 'view') {
      const orderId = table.order_id;
      if (orderId) navigate(`/staff/tables/${table.id}`);
    } else if (type === 'clean') {
      try {
        await api.patch(`/api/tables/${table.id}/status`, { status: 'available' });
        loadAreas();
      } catch (err) { alert(err.message); }
    }
  };

  const confirmStart = async () => {
    if (!startTarget) return;
    try {
      await api.post('/api/orders', { table_id: startTarget.id });
      setStartTarget(null);
      loadAreas();
    } catch (err) { alert(err.message); setStartTarget(null); }
  };

  // When assignments change, re-fetch areas so badges update.
  const handleAssignDone = () => {
    loadAreas();
  };

  // ── Fullscreen ────────────────────────────────────────────────────────────

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      areaRef.current?.requestFullscreen?.();
      setFullscreen(true);
    } else {
      document.exitFullscreen?.();
      setFullscreen(false);
    }
  };

  useEffect(() => {
    const handler = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div
      ref={areaRef}
      className="flex flex-col gap-4"
      style={{ background: fullscreen ? '#0d0d0d' : 'transparent', padding: fullscreen ? '16px' : 0, minHeight: fullscreen ? '100vh' : 0 }}
    >
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-xl font-bold" style={{ color: '#c9a227' }}>🗺 Floor Dashboard</span>
          {loading && <span className="text-xs" style={{ color: '#888' }}>Loading…</span>}
          {error  && <span className="text-xs" style={{ color: '#f87171' }}>{error}</span>}
        </div>
        <div className="flex items-center gap-2">
          {/* Status legend summary */}
          <div className="hidden md:flex gap-3 text-xs mr-2" style={{ color: '#666' }}>
            {Object.entries(STATUS).map(([k, v]) => (
              <span key={k} className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: v.dot }} />
                {v.label}
              </span>
            ))}
          </div>
          <button
            onClick={loadAreas}
            className="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
            style={{ background: '#1a1a1a', color: '#c9a227', border: '1px solid #2a2a2a' }}
            title="Refresh"
          >↻ Refresh</button>
          <button
            onClick={onEditLayout}
            className="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
            style={{ background: '#1a1a1a', color: '#c9a227', border: '1px solid #2a2a2a' }}
          >✏ Edit Layout</button>
          <button
            onClick={toggleFullscreen}
            className="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
            style={{ background: '#1a1a1a', color: '#c9a227', border: '1px solid #2a2a2a' }}
            title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          >{fullscreen ? '⊡' : '⛶'}</button>
        </div>
      </div>

      {/* Areas */}
      {!loading && areas.length === 0 && (
        <div className="rounded-2xl border p-10 text-center text-sm"
          style={{ background: '#111', borderColor: '#1e1e1e', color: '#555' }}>
          No categories configured yet.{' '}
          <button onClick={onEditLayout} style={{ color: '#c9a227' }}>Set up floor layout →</button>
        </div>
      )}
      {areas.map((area) => (
        <AreaPanel key={area.id} area={area} onAction={handleAction} onOpenAssign={setAssignZone} />
      ))}

      {/* Start session confirm modal */}
      {startTarget && (
        <ConfirmModal
          table={startTarget}
          onConfirm={confirmStart}
          onCancel={() => setStartTarget(null)}
        />
      )}

      {/* Zone assign panel */}
      {assignZone && (
        <ZoneAssignPanel
          zone={assignZone}
          staffList={staffList}
          onClose={() => setAssignZone(null)}
          onDone={handleAssignDone}
        />
      )}

      {/* Pulse animation */}
      <style>{`
        @keyframes occupied-pulse {
          0%, 100% { box-shadow: 0 0 8px #f59e0b44; }
          50%       { box-shadow: 0 0 18px #f59e0b88; }
        }
      `}</style>
    </div>
  );
}
