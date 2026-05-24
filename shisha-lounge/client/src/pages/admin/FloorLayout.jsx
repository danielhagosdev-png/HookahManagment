// Floor Layout — graphical dashboard (default) + collapsible management panel.

import { useEffect, useState, useCallback } from 'react';
import { api } from '../../api/client';
import GraphicalFloorDashboard from './GraphicalFloorDashboard.jsx';

// ── Shared atoms ──────────────────────────────────────────────────────────────

const STATUS_DOT = {
  available: 'bg-emerald-500',
  occupied:  'bg-amber-400',
  cleaning:  'bg-sky-400',
  reserved:  'bg-slate-400',
};

const inp = 'w-full bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm';

function Err({ msg }) {
  if (!msg) return null;
  return (
    <div className="text-rose-200 bg-rose-900/40 border border-rose-700/50 rounded px-3 py-2 text-sm mb-2">
      {msg}
    </div>
  );
}

function InlineEdit({ value, onSave }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(value);
  if (!editing) {
    return (
      <button className="text-left hover:text-amber-300 transition-colors" onClick={() => setEditing(true)}>
        {value}
      </button>
    );
  }
  return (
    <span className="flex gap-1">
      <input autoFocus className="bg-slate-900 border border-slate-600 rounded px-2 py-0.5 text-sm w-28"
        value={val} onChange={(e) => setVal(e.target.value)} />
      <button className="text-xs px-2 py-0.5 rounded bg-amber-500 text-slate-900 font-semibold"
        onClick={() => { onSave(val); setEditing(false); }}>✓</button>
      <button className="text-xs px-2 py-0.5 rounded bg-slate-700"
        onClick={() => { setVal(value); setEditing(false); }}>✕</button>
    </span>
  );
}

// ── Bulk Create Modal ─────────────────────────────────────────────────────────

function BulkCreateModal({ zone, onClose, onDone }) {
  const [startNum,  setStartNum]  = useState(1);
  const [count,     setCount]     = useState(4);
  const [prefix,    setPrefix]    = useState(zone?.name || '');
  const [seats,     setSeats]     = useState(4);
  const [busy,      setBusy]      = useState(false);
  const [result,    setResult]    = useState(null);
  const [err,       setErr]       = useState(null);

  const create = async () => {
    setBusy(true); setErr(null); setResult(null);
    try {
      const data = await api.post('/api/tables/bulk', {
        zone_id:      zone.id,
        start_number: Number(startNum),
        count:        Number(count),
        label_prefix: prefix.trim() || undefined,
        seats:        Number(seats),
      });
      setResult(data);
      onDone();
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-sm p-6 space-y-4">
        <h2 className="text-lg font-semibold">Bulk Create Tables</h2>
        <p className="text-xs text-slate-400">Zone: <span className="text-amber-300 font-semibold">{zone?.name}</span></p>
        <Err msg={err} />

        {result ? (
          <div className="space-y-3">
            <div className="text-emerald-300 text-sm font-semibold">
              ✓ Created {result.created.length} table{result.created.length !== 1 ? 's' : ''}.
            </div>
            {result.skipped.length > 0 && (
              <div className="text-amber-300 text-sm">
                ⚠ Skipped (already exist): {result.skipped.join(', ')}
              </div>
            )}
            <button onClick={onClose} className="w-full py-2 rounded bg-amber-500 text-slate-900 font-semibold text-sm hover:bg-amber-400">
              Close
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs text-slate-400 uppercase tracking-wider block mb-1">Label prefix</span>
                <input className={inp} value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder={zone?.name} />
              </label>
              <label className="block">
                <span className="text-xs text-slate-400 uppercase tracking-wider block mb-1">Seats per table</span>
                <input type="number" min="1" max="50" className={inp} value={seats} onChange={(e) => setSeats(e.target.value)} />
              </label>
              <label className="block">
                <span className="text-xs text-slate-400 uppercase tracking-wider block mb-1">Start number</span>
                <input type="number" min="1" className={inp} value={startNum} onChange={(e) => setStartNum(e.target.value)} />
              </label>
              <label className="block">
                <span className="text-xs text-slate-400 uppercase tracking-wider block mb-1">Count (max 100)</span>
                <input type="number" min="1" max="100" className={inp} value={count} onChange={(e) => setCount(e.target.value)} />
              </label>
            </div>
            <div className="text-xs text-slate-500">
              Will create: <span className="text-slate-300 font-mono">{prefix || zone?.name}{startNum}</span>
              {' … '}
              <span className="text-slate-300 font-mono">{prefix || zone?.name}{Number(startNum) + Number(count) - 1}</span>
            </div>
            <div className="flex gap-2 pt-1">
              <button onClick={onClose} className="flex-1 py-2 rounded bg-slate-700 text-sm hover:bg-slate-600">Cancel</button>
              <button onClick={create} disabled={busy || count < 1}
                className="flex-1 py-2 rounded bg-amber-500 text-slate-900 font-semibold text-sm hover:bg-amber-400 disabled:opacity-50">
                {busy ? 'Creating…' : `Create ${count} table${count != 1 ? 's' : ''}`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

function ManagementPanel({ onRefresh }) {
  return <FloorManagement onRefresh={onRefresh} />;
}

export default function FloorLayout() {
  const [editMode, setEditMode] = useState(false);

  if (!editMode) {
    return (
      <GraphicalFloorDashboard onEditLayout={() => setEditMode(true)} />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button
          onClick={() => setEditMode(false)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-sm font-medium text-slate-200 transition-colors"
        >
          ← Back to Dashboard
        </button>
        <h1 className="text-xl font-semibold text-slate-100">Edit Floor Layout</h1>
      </div>
      <FloorManagement onRefresh={() => {}} />
    </div>
  );
}

function FloorManagement() {
  const [areas,        setAreas]        = useState([]);
  const [allTables,    setAllTables]    = useState([]);
  const [allStaff,     setAllStaff]     = useState([]);
  const [waiterZones,  setWaiterZones]  = useState([]);
  const [selectedArea, setSelectedArea] = useState(null);
  const [selectedZone, setSelectedZone] = useState(null);
  const [error,        setError]        = useState(null);

  // Bulk create modal
  const [bulkCreateZone, setBulkCreateZone] = useState(null);

  // Bulk move (unassigned section)
  const [checkedIds,   setCheckedIds]   = useState(new Set());
  const [moveTargetId, setMoveTargetId] = useState('');
  const [moveLabels,   setMoveLabels]   = useState(true);
  const [moveBusy,     setMoveBusy]     = useState(false);
  const [moveMsg,      setMoveMsg]      = useState(null);

  // Inline forms
  const [newAreaName,        setNewAreaName]        = useState('');
  const [newZoneName,        setNewZoneName]        = useState('');
  const [newZoneDescription, setNewZoneDescription] = useState('');
  const [assignTableId,      setAssignTableId]      = useState('');
  const [assignLabel,        setAssignLabel]        = useState('');
  const [assignStaffId,      setAssignStaffId]      = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [areasData, tablesData, staffData, wzData] = await Promise.all([
        api.get('/api/areas'),
        api.get('/api/tables'),
        api.get('/api/staff'),
        api.get('/api/waiter-zones'),
      ]);
      setAreas(areasData);
      setAllTables(tablesData);
      setAllStaff(staffData.filter((s) => s.is_active));
      setWaiterZones(wzData);
    } catch (err) { setError(err.message); }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  // Keep selections in sync after reload.
  useEffect(() => {
    if (!selectedArea) return;
    const fresh = areas.find((a) => a.id === selectedArea.id);
    if (!fresh) { setSelectedArea(null); setSelectedZone(null); return; }
    setSelectedArea(fresh);
    if (selectedZone) {
      const freshZone = fresh.zones?.find((z) => z.id === selectedZone.id);
      setSelectedZone(freshZone || null);
    }
  }, [areas]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── All zones flat list (for bulk-move target dropdown) ───────────────────
  const allZones = areas.flatMap((a) => (a.zones || []).map((z) => ({ ...z, area_name: a.name })));

  // ── Areas CRUD ────────────────────────────────────────────────────────────

  const addArea = async () => {
    if (!newAreaName.trim()) return;
    try {
      await api.post('/api/areas', { name: newAreaName.trim(), display_order: areas.length });
      setNewAreaName(''); await loadAll();
    } catch (e) { setError(e.message); }
  };
  const renameArea = async (id, name) => {
    try { await api.put(`/api/areas/${id}`, { name }); await loadAll(); }
    catch (e) { setError(e.message); }
  };
  const deleteArea = async (id) => {
    if (!window.confirm('Delete this area and all its zones?')) return;
    try {
      await api.del(`/api/areas/${id}`);
      if (selectedArea?.id === id) { setSelectedArea(null); setSelectedZone(null); }
      await loadAll();
    } catch (e) { setError(e.message); }
  };

  // ── Zones CRUD ────────────────────────────────────────────────────────────

  const addZone = async () => {
    if (!selectedArea || !newZoneName.trim()) return;
    try {
      await api.post('/api/zones', {
        area_id: selectedArea.id,
        name: newZoneName.trim(),
        description: newZoneDescription.trim() || undefined,
        display_order: selectedArea.zones?.length || 0,
      });
      setNewZoneName(''); setNewZoneDescription(''); await loadAll();
    } catch (e) { setError(e.message); }
  };
  const renameZone = async (id, name) => {
    try { await api.put(`/api/zones/${id}`, { name }); await loadAll(); }
    catch (e) { setError(e.message); }
  };
  const updateZoneDescription = async (id, description) => {
    try { await api.put(`/api/zones/${id}`, { description: description || null }); await loadAll(); }
    catch (e) { setError(e.message); }
  };
  const deleteZone = async (id) => {
    if (!window.confirm('Delete this area? Tables will become unassigned.')) return;
    try {
      await api.del(`/api/zones/${id}`);
      if (selectedZone?.id === id) setSelectedZone(null);
      await loadAll();
    } catch (e) { setError(e.message); }
  };

  // ── Table assignment ──────────────────────────────────────────────────────

  const assignTable = async () => {
    if (!selectedZone || !assignTableId) return;
    try {
      const payload = { zone_id: selectedZone.id };
      if (assignLabel.trim()) payload.label = assignLabel.trim();
      await api.put(`/api/tables/${assignTableId}/zone`, payload);
      setAssignTableId(''); setAssignLabel(''); await loadAll();
    } catch (e) { setError(e.message); }
  };
  const removeTableFromZone = async (tableId) => {
    try { await api.put(`/api/tables/${tableId}/remove-zone`, {}); await loadAll(); }
    catch (e) { setError(e.message); }
  };

  // ── Waiter assignment ─────────────────────────────────────────────────────

  const assignWaiter = async () => {
    if (!selectedZone || !assignStaffId) return;
    try {
      await api.post('/api/waiter-zones', { staff_id: Number(assignStaffId), zone_id: selectedZone.id });
      setAssignStaffId(''); await loadAll();
    } catch (e) { setError(e.message); }
  };
  const removeWaiterZone = async (wzId) => {
    try { await api.del(`/api/waiter-zones/${wzId}`); await loadAll(); }
    catch (e) { setError(e.message); }
  };

  // ── Bulk move ─────────────────────────────────────────────────────────────

  const toggleCheck = (id) => setCheckedIds((prev) => {
    const s = new Set(prev);
    s.has(id) ? s.delete(id) : s.add(id);
    return s;
  });

  const unassigned = allTables.filter((t) => !t.zone_id);

  const selectAll = () => {
    if (checkedIds.size === unassigned.length) setCheckedIds(new Set());
    else setCheckedIds(new Set(unassigned.map((t) => t.id)));
  };

  const bulkMove = async () => {
    if (!moveTargetId || checkedIds.size === 0) return;
    const targetZone = allZones.find((z) => z.id === Number(moveTargetId));
    if (!window.confirm(
      `Move ${checkedIds.size} table${checkedIds.size > 1 ? 's' : ''} to zone "${targetZone?.name}"?${moveLabels ? ' Labels will be updated.' : ''}`,
    )) return;
    setMoveBusy(true); setMoveMsg(null);
    try {
      const data = await api.put('/api/tables/bulk-move', {
        table_ids:      Array.from(checkedIds),
        target_zone_id: Number(moveTargetId),
        update_labels:  moveLabels,
      });
      setMoveMsg(`Moved ${data.updated.length} tables to ${targetZone?.name}.`);
      setCheckedIds(new Set());
      setMoveTargetId('');
      await loadAll();
    } catch (e) { setMoveMsg(`Error: ${e.message}`); }
    finally { setMoveBusy(false); }
  };

  // ── Derived ───────────────────────────────────────────────────────────────

  const zoneTables   = selectedZone ? allTables.filter((t) => t.zone_id === selectedZone.id) : [];
  const zoneWaiters  = selectedZone ? waiterZones.filter((wz) => wz.zone_id === selectedZone.id) : [];

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Floor Layout</h1>
      <Err msg={error} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* ── Column 1: Categories ─────────────────────────────────── */}
        <div className="space-y-3">
          <h2 className="text-xs uppercase tracking-widest text-slate-400">Categories</h2>
          <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
            {areas.length === 0 && <div className="px-4 py-4 text-sm text-slate-400">No categories yet.</div>}
            <ul className="divide-y divide-slate-700">
              {areas.map((area) => (
                <li
                  key={area.id}
                  className={`px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-slate-700/40 ${selectedArea?.id === area.id ? 'bg-amber-500/10 border-l-2 border-amber-500' : ''}`}
                  onClick={() => { setSelectedArea(area); setSelectedZone(null); }}
                >
                  <InlineEdit value={area.name} onSave={(n) => renameArea(area.id, n)} />
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">{area.zones?.length || 0} areas</span>
                    <button className="text-xs text-rose-400 hover:text-rose-300"
                      onClick={(e) => { e.stopPropagation(); deleteArea(area.id); }}>✕</button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex gap-2">
            <input className="flex-1 bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm"
              placeholder="New category (e.g. Indoor)" value={newAreaName}
              onChange={(e) => setNewAreaName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addArea()} />
            <button onClick={addArea}
              className="px-3 py-1.5 rounded bg-amber-500 text-slate-900 text-sm font-semibold hover:bg-amber-400">Add</button>
          </div>
        </div>

        {/* ── Column 2: Areas ──────────────────────────────────────── */}
        <div className="space-y-3">
          <h2 className="text-xs uppercase tracking-widest text-slate-400">
            Areas {selectedArea ? `— ${selectedArea.name}` : '(select a category)'}
          </h2>
          <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
            {!selectedArea
              ? <div className="px-4 py-4 text-sm text-slate-400">Select a category first.</div>
              : (selectedArea.zones || []).length === 0
                ? <div className="px-4 py-4 text-sm text-slate-400">No areas yet.</div>
                : (
                  <ul className="divide-y divide-slate-700">
                    {(selectedArea.zones || []).map((zone) => (
                      <li
                        key={zone.id}
                        className={`px-4 py-3 flex items-start justify-between cursor-pointer hover:bg-slate-700/40 ${selectedZone?.id === zone.id ? 'bg-amber-500/10 border-l-2 border-amber-500' : ''}`}
                        onClick={() => setSelectedZone(zone)}
                      >
                        <div className="min-w-0">
                          <InlineEdit value={zone.name} onSave={(n) => renameZone(zone.id, n)} />
                          {zone.description && (
                            <div className="text-xs text-slate-500 mt-0.5 truncate max-w-[140px]">{zone.description}</div>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0 ml-2">
                          <span className="text-xs text-slate-500">{zone.table_count} tables</span>
                          <button
                            title="Bulk create tables in this area"
                            className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/40"
                            onClick={(e) => { e.stopPropagation(); setBulkCreateZone(zone); }}
                          >+ Bulk</button>
                          <button className="text-xs text-rose-400 hover:text-rose-300"
                            onClick={(e) => { e.stopPropagation(); deleteZone(zone.id); }}>✕</button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )
            }
          </div>
          {selectedArea && (
            <div className="space-y-2">
              <div className="flex gap-2">
                <input className="flex-1 bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm"
                  placeholder="Area name (e.g. A)" value={newZoneName}
                  onChange={(e) => setNewZoneName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addZone()} />
              </div>
              <div className="flex gap-2">
                <input className="flex-1 bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm"
                  placeholder="Description (e.g. Front MainRoom)" value={newZoneDescription}
                  onChange={(e) => setNewZoneDescription(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addZone()} />
                <button onClick={addZone}
                  className="px-3 py-1.5 rounded bg-amber-500 text-slate-900 text-sm font-semibold hover:bg-amber-400">Add</button>
              </div>
            </div>
          )}
        </div>

        {/* ── Column 3: Zone detail ─────────────────────────────────── */}
        <div className="space-y-4">
          {!selectedZone ? (
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 text-center text-slate-400 text-sm">
              Select an area to manage tables and waiters.
            </div>
          ) : (
            <>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs uppercase tracking-widest text-slate-400">
                    {selectedArea?.name} › Area {selectedZone.name}
                  </h2>
                  <button
                    className="text-xs px-2 py-1 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/40"
                    onClick={() => setBulkCreateZone(selectedZone)}
                  >⚡ Bulk Create</button>
                </div>
                {/* Editable description */}
                <InlineEdit
                  value={selectedZone.description || ''}
                  onSave={(d) => updateZoneDescription(selectedZone.id, d)}
                  placeholder="Add description (e.g. Front MainRoom)"
                />
                {!selectedZone.description && (
                  <span className="text-xs text-slate-500">Click to add description</span>
                )}
              </div>

              {/* Tables in zone */}
              <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 space-y-3">
                <div className="text-xs uppercase tracking-widest text-slate-400">Tables ({zoneTables.length})</div>
                {zoneTables.length === 0
                  ? <p className="text-sm text-slate-400">No tables assigned.</p>
                  : (
                    <div className="flex flex-wrap gap-2">
                      {zoneTables.map((t) => (
                        <div key={t.id}
                          className="flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5">
                          <span className={`w-2 h-2 rounded-full ${STATUS_DOT[t.status] || 'bg-slate-500'}`} />
                          <span className="text-sm font-medium">{t.label}</span>
                          <button className="ml-1 text-xs text-slate-500 hover:text-rose-400"
                            onClick={() => removeTableFromZone(t.id)} title="Remove from zone">✕</button>
                        </div>
                      ))}
                    </div>
                  )
                }
                {/* Assign single table */}
                <div className="pt-2 border-t border-slate-700 flex flex-wrap gap-2">
                  <select value={assignTableId} onChange={(e) => setAssignTableId(e.target.value)}
                    className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-sm">
                    <option value="">Assign unassigned table…</option>
                    {allTables.filter((t) => !t.zone_id).map((t) => (
                      <option key={t.id} value={t.id}>{t.label} ({t.seats})</option>
                    ))}
                  </select>
                  <input className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-sm w-20"
                    placeholder="Label" value={assignLabel} onChange={(e) => setAssignLabel(e.target.value)} />
                  <button onClick={assignTable} disabled={!assignTableId}
                    className="px-3 py-1.5 rounded bg-amber-500 text-slate-900 text-xs font-semibold hover:bg-amber-400 disabled:opacity-50">Assign</button>
                </div>
              </div>

              {/* Waiters */}
              <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 space-y-3">
                <div className="text-xs uppercase tracking-widest text-slate-400">Assigned Waiters</div>
                {zoneWaiters.length === 0
                  ? <p className="text-sm text-slate-400">No waiters assigned.</p>
                  : zoneWaiters.map((wz) => (
                    <div key={wz.id} className="flex items-center justify-between text-sm">
                      <span>{wz.staff_name}</span>
                      <button className="text-xs text-rose-400 hover:text-rose-300"
                        onClick={() => removeWaiterZone(wz.id)}>Remove</button>
                    </div>
                  ))
                }
                <div className="pt-2 border-t border-slate-700 flex gap-2">
                  <select value={assignStaffId} onChange={(e) => setAssignStaffId(e.target.value)}
                    className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-sm">
                    <option value="">Assign waiter…</option>
                    {allStaff.filter((s) => !zoneWaiters.some((wz) => wz.staff_id === s.id)).map((s) => (
                      <option key={s.id} value={s.id}>{s.name} ({s.role})</option>
                    ))}
                  </select>
                  <button onClick={assignWaiter} disabled={!assignStaffId}
                    className="px-3 py-1.5 rounded bg-amber-500 text-slate-900 text-xs font-semibold hover:bg-amber-400 disabled:opacity-50">Assign</button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Layout overview ───────────────────────────────────────────── */}
      {areas.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs uppercase tracking-widest text-slate-400">Layout Overview</h2>
          {areas.map((area) => (
            <div key={area.id} className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
              <div className="px-4 py-2 bg-slate-700/50 text-sm font-semibold text-amber-300">{area.name}</div>
              <div className="p-4 flex flex-wrap gap-4">
                {(area.zones || []).map((zone) => (
                  <div key={zone.id} className="flex-1 min-w-[120px]">
                    <div className="text-xs font-semibold text-slate-300 mb-0.5">{zone.name}</div>
                    {zone.description && <div className="text-[10px] text-slate-500 mb-1.5">{zone.description}</div>}
                    <div className="flex flex-wrap gap-1.5">
                      {allTables.filter((t) => t.zone_id === zone.id).map((t) => (
                        <div key={t.id} className={`flex items-center gap-1 px-2 py-1 rounded text-xs border border-slate-700 ${
                          t.status === 'occupied'  ? 'bg-amber-900/30 text-amber-200' :
                          t.status === 'available' ? 'bg-emerald-900/20 text-emerald-200' :
                          'bg-slate-900 text-slate-400'}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[t.status] || 'bg-slate-500'}`} />
                          {t.label}
                        </div>
                      ))}
                      {allTables.filter((t) => t.zone_id === zone.id).length === 0 && (
                        <span className="text-xs text-slate-500">empty</span>
                      )}
                    </div>
                  </div>
                ))}
                {(area.zones || []).length === 0 && <span className="text-xs text-slate-500">No areas.</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Unassigned tables with bulk-move ──────────────────────────── */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs uppercase tracking-widest text-slate-400">
            Unassigned Tables ({unassigned.length})
          </h2>
          {unassigned.length > 0 && (
            <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer select-none">
              <input type="checkbox" className="accent-amber-500"
                checked={checkedIds.size === unassigned.length && unassigned.length > 0}
                onChange={selectAll} />
              Select all
            </label>
          )}
        </div>

        {unassigned.length === 0 ? (
          <p className="text-sm text-slate-400">All tables are assigned.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {unassigned.map((t) => (
                <label key={t.id} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm cursor-pointer select-none transition-colors ${
                  checkedIds.has(t.id)
                    ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'}`}>
                  <input type="checkbox" className="accent-amber-500"
                    checked={checkedIds.has(t.id)} onChange={() => toggleCheck(t.id)} />
                  <span className={`w-2 h-2 rounded-full ${STATUS_DOT[t.status] || 'bg-slate-500'}`} />
                  {t.label}
                  <span className="text-xs text-slate-500">({t.seats})</span>
                </label>
              ))}
            </div>

            {/* Bulk move controls */}
            {checkedIds.size > 0 && (
              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-700">
                <span className="text-sm text-slate-300 font-medium">
                  {checkedIds.size} selected →
                </span>
                <select value={moveTargetId} onChange={(e) => setMoveTargetId(e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm min-w-[180px]">
                  <option value="">Move to area…</option>
                  {allZones.map((z) => (
                    <option key={z.id} value={z.id}>{z.area_name} › {z.name}{z.description ? ` (${z.description})` : ''}</option>
                  ))}
                </select>
                <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer">
                  <input type="checkbox" className="accent-amber-500"
                    checked={moveLabels} onChange={(e) => setMoveLabels(e.target.checked)} />
                  Update labels
                </label>
                <button onClick={bulkMove} disabled={!moveTargetId || moveBusy}
                  className="px-4 py-1.5 rounded bg-amber-500 text-slate-900 text-sm font-semibold hover:bg-amber-400 disabled:opacity-50">
                  {moveBusy ? 'Moving…' : 'Move'}
                </button>
              </div>
            )}

            {moveMsg && (
              <div className={`text-sm px-3 py-2 rounded border ${
                moveMsg.startsWith('Error') ? 'text-rose-200 bg-rose-900/30 border-rose-700/50' : 'text-emerald-200 bg-emerald-900/20 border-emerald-700/30'
              }`}>{moveMsg}</div>
            )}
          </>
        )}
      </div>

      {/* Bulk Create Modal */}
      {bulkCreateZone && (
        <BulkCreateModal
          zone={bulkCreateZone}
          onClose={() => setBulkCreateZone(null)}
          onDone={async () => { await loadAll(); }}
        />
      )}
    </div>
  );
}
