// Inventory admin — full rewrite with category tabs, condition badges, and quick actions.
// Manager only.

import { useEffect, useState, useCallback, useMemo } from 'react';
import { api } from '../api/client';

// ── Constants ─────────────────────────────────────────────────────────────────

const CATEGORIES = [
  { value: 'all',      label: '📦 All' },
  { value: 'kitchen',  label: '🍳 Kitchen' },
  { value: 'toilet',   label: '🚽 Toilet' },
  { value: 'shisha',   label: '🪔 Shisha' },
  { value: 'mainroom', label: '🛋 Main Room' },
  { value: 'uniforms', label: '👔 Uniforms' },
  { value: 'office',   label: '🖨 Office' },
  { value: 'outdoor',  label: '🌿 Outdoor' },
  { value: 'tobacco',  label: '🌿 Tobacco' },
  { value: 'coal',     label: '🔥 Coal' },
  { value: 'beverage', label: '🥤 Beverage' },
  { value: 'snack',    label: '🍿 Snack' },
  { value: 'other',    label: '📎 Other' },
];

const CAT_OPTIONS = CATEGORIES.filter((c) => c.value !== 'all');

const CONDITION_CFG = {
  good:             { label: 'Good',             color: '#22c55e', bg: '#16a34a22', border: '#16a34a44', icon: '✓' },
  needs_repair:     { label: 'Needs Repair',     color: '#f59e0b', bg: '#f59e0b22', border: '#f59e0b44', icon: '⚠' },
  broken:           { label: 'Broken',           color: '#ef4444', bg: '#ef444422', border: '#ef444444', icon: '✕' },
  under_maintenance:{ label: 'Maintenance',      color: '#3b82f6', bg: '#3b82f622', border: '#3b82f644', icon: '🔧' },
};

function ConditionBadge({ condition }) {
  const cfg = CONDITION_CFG[condition] || CONDITION_CFG.good;
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border"
      style={{ background: cfg.bg, color: cfg.color, borderColor: cfg.border }}
    >
      <span>{cfg.icon}</span>
      {cfg.label}
    </span>
  );
}

function fmtNum(n) { return Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 }); }

// ── Condition Change Modal ────────────────────────────────────────────────────

function ConditionModal({ item, onClose, onDone }) {
  const [condition, setCondition] = useState(item.condition || 'good');
  const [notes,     setNotes]     = useState('');
  const [busy,      setBusy]      = useState(false);
  const [err,       setErr]       = useState(null);

  const submit = async () => {
    setBusy(true); setErr(null);
    try {
      await api.post(`/api/inventory/${item.id}/condition`, { condition, notes: notes.trim() || undefined });
      onDone();
      onClose();
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.8)' }} onClick={onClose}>
      <div className="rounded-2xl border w-full max-w-sm p-5 space-y-4" style={{ background: '#111', borderColor: '#2a2a2a' }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className="font-bold text-base" style={{ color: '#c9a227' }}>Update Condition</div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300">✕</button>
        </div>
        <div className="text-sm" style={{ color: '#ccc' }}>{item.name}</div>
        {err && <div className="text-xs px-3 py-2 rounded-lg" style={{ background: '#dc262622', color: '#fca5a5', border: '1px solid #dc262644' }}>{err}</div>}
        <div className="space-y-2">
          {Object.entries(CONDITION_CFG).map(([k, cfg]) => (
            <label key={k} className="flex items-center gap-3 px-3 py-2.5 rounded-xl border cursor-pointer text-sm select-none transition-all" style={{ background: condition === k ? cfg.bg : '#1a1a1a', borderColor: condition === k ? cfg.border : '#2a2a2a', color: condition === k ? cfg.color : '#888' }}>
              <input type="radio" name="condition" value={k} checked={condition === k} onChange={() => setCondition(k)} className="accent-amber-500" />
              <span className="font-medium">{cfg.icon} {cfg.label}</span>
            </label>
          ))}
        </div>
        <textarea
          className="w-full rounded-xl px-3 py-2.5 text-sm resize-none outline-none"
          style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', color: '#f0f0f0' }}
          rows={2} placeholder="Notes (optional)" value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <div className="flex gap-2">
          <button onClick={onClose} className="py-2 px-4 rounded-xl text-sm" style={{ background: '#1a1a1a', color: '#888', border: '1px solid #2a2a2a' }}>Cancel</button>
          <button onClick={submit} disabled={busy} className="flex-1 py-2 rounded-xl text-sm font-semibold disabled:opacity-40" style={{ background: '#c9a227', color: '#0d0d0d' }}>
            {busy ? 'Saving…' : 'Save Condition'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Item Row ──────────────────────────────────────────────────────────────────

function ItemRow({ item, onRefresh }) {
  const [restock,       setRestock]       = useState('');
  const [adjust,        setAdjust]        = useState('');
  const [showHistory,   setShowHistory]   = useState(false);
  const [historyRows,   setHistoryRows]   = useState(null);
  const [showCondModal, setShowCondModal] = useState(false);
  const [condDropOpen,  setCondDropOpen]  = useState(false);

  const doRestock = async () => {
    const amount = parseFloat(restock);
    if (!Number.isFinite(amount) || amount <= 0) return alert('Enter a positive number.');
    try { await api.post(`/api/inventory/${item.id}/restock`, { amount }); setRestock(''); onRefresh(); }
    catch (e) { alert(e.message); }
  };

  const doAdjust = async () => {
    const amount = parseFloat(adjust);
    if (!Number.isFinite(amount) || amount === 0) return alert('Enter a non-zero number.');
    if (!window.confirm(`Adjust "${item.name}" by ${amount}?`)) return;
    try { await api.post(`/api/inventory/${item.id}/adjust`, { amount }); setAdjust(''); onRefresh(); }
    catch (e) { alert(e.message); }
  };

  const quickCondition = async (cond) => {
    setCondDropOpen(false);
    try { await api.post(`/api/inventory/${item.id}/condition`, { condition: cond }); onRefresh(); }
    catch (e) { alert(e.message); }
  };

  const loadHistory = async () => {
    const rows = await api.get(`/api/inventory/${item.id}/history`);
    setHistoryRows(rows);
    setShowHistory(true);
  };

  const cfg = CONDITION_CFG[item.condition] || CONDITION_CFG.good;

  return (
    <>
      <tr className={item.needs_restock ? '' : ''} style={{ borderTop: '1px solid #1e1e1e' }}>
        <td className="px-4 py-3">
          <div className="font-medium text-sm" style={{ color: '#f0f0f0' }}>{item.name}</div>
          {item.location && <div className="text-xs mt-0.5" style={{ color: '#666' }}>📍 {item.location}</div>}
        </td>
        <td className="px-3 py-3">
          <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: '#c9a22722', color: '#c9a227', border: '1px solid #c9a22744' }}>
            {CATEGORIES.find((c) => c.value === item.category)?.label?.replace(/^.\s/, '') || item.category}
          </span>
        </td>
        <td className="px-3 py-3 text-sm" style={{ color: item.needs_restock ? '#f59e0b' : '#ccc', fontWeight: item.needs_restock ? 700 : 400 }}>
          {fmtNum(item.current_stock)} <span style={{ color: '#666', fontSize: 11 }}>{item.unit}</span>
        </td>
        <td className="px-3 py-3">
          <ConditionBadge condition={item.condition} />
        </td>
        <td className="px-3 py-3 text-sm" style={{ color: '#666' }}>{fmtNum(item.reorder_threshold)}</td>
        <td className="px-4 py-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Stock controls */}
            <input type="number" value={restock} onChange={(e) => setRestock(e.target.value)} placeholder="+qty"
              className="w-16 rounded px-2 py-1 text-xs outline-none" style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', color: '#f0f0f0' }} />
            <button onClick={doRestock} className="text-xs px-2 py-1 rounded-lg" style={{ background: '#16a34a22', color: '#86efac', border: '1px solid #16a34a44' }}>+</button>
            <input type="number" value={adjust} onChange={(e) => setAdjust(e.target.value)} placeholder="±qty"
              className="w-16 rounded px-2 py-1 text-xs outline-none" style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', color: '#f0f0f0' }} />
            <button onClick={doAdjust} className="text-xs px-2 py-1 rounded-lg" style={{ background: '#1a1a1a', color: '#888', border: '1px solid #2a2a2a' }}>Adj</button>

            {/* Condition quick-set */}
            <div className="relative">
              <button
                onClick={() => setCondDropOpen((v) => !v)}
                className="text-xs px-2 py-1 rounded-lg flex items-center gap-1"
                style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}` }}
              >
                {cfg.icon} ▾
              </button>
              {condDropOpen && (
                <div className="absolute right-0 top-full mt-1 z-20 rounded-xl border overflow-hidden shadow-2xl" style={{ background: '#1a1a1a', borderColor: '#2a2a2a', minWidth: 170 }}>
                  {Object.entries(CONDITION_CFG).map(([k, c]) => (
                    <button key={k} onClick={() => quickCondition(k)}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-slate-700 flex items-center gap-2"
                      style={{ color: c.color }}>
                      {c.icon} {c.label}
                    </button>
                  ))}
                  <button onClick={() => { setCondDropOpen(false); setShowCondModal(true); }}
                    className="w-full text-left px-3 py-2 text-xs border-t" style={{ borderColor: '#2a2a2a', color: '#c9a227' }}>
                    📝 Add note…
                  </button>
                </div>
              )}
            </div>

            {/* History */}
            <button
              onClick={showHistory ? () => setShowHistory(false) : loadHistory}
              className="text-xs px-2 py-1 rounded-lg" style={{ background: '#1a1a1a', color: '#888', border: '1px solid #2a2a2a' }}>
              {showHistory ? 'Hide' : 'Log'}
            </button>
          </div>
        </td>
      </tr>

      {/* Movement history */}
      {showHistory && historyRows && (
        <tr style={{ background: '#0d0d0d' }}>
          <td colSpan={6} className="px-6 py-3 text-xs" style={{ color: '#888' }}>
            {historyRows.length === 0 ? 'No movements yet.' : (
              <ul className="space-y-1">
                {historyRows.map((m) => (
                  <li key={m.id} className="flex justify-between">
                    <span>
                      <span style={{ color: m.change_amount > 0 ? '#22c55e' : '#ef4444' }}>
                        {m.change_amount > 0 ? '+' : ''}{fmtNum(m.change_amount)}
                      </span>
                      {' — '}{m.reason}{m.notes ? ` (${m.notes})` : ''}{m.staff_name ? ` — ${m.staff_name}` : ''}
                    </span>
                    <span>{new Date(m.created_at).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            )}
          </td>
        </tr>
      )}

      {showCondModal && (
        <ConditionModal item={item} onClose={() => setShowCondModal(false)} onDone={onRefresh} />
      )}
    </>
  );
}

// ── Add / Edit Item Form ──────────────────────────────────────────────────────

function AddItemForm({ onCreate }) {
  const [form, setForm] = useState({
    name: '', unit: 'unit', category: 'other',
    current_stock: '0', reorder_threshold: '0',
    reorder_quantity: '0', consume_per_order: '1',
    condition: 'good', location: '',
  });
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      await api.post('/api/inventory', {
        name: form.name.trim(), unit: form.unit.trim(),
        category: form.category,
        current_stock:     parseFloat(form.current_stock)     || 0,
        reorder_threshold: parseFloat(form.reorder_threshold) || 0,
        reorder_quantity:  parseFloat(form.reorder_quantity)  || 0,
        consume_per_order: parseFloat(form.consume_per_order) || 1,
        condition: form.condition,
        location:  form.location.trim() || undefined,
      });
      setForm({ name: '', unit: 'unit', category: 'other', current_stock: '0', reorder_threshold: '0', reorder_quantity: '0', consume_per_order: '1', condition: 'good', location: '' });
      setOpen(false);
      onCreate();
    } catch (e) { alert(e.message); }
    finally { setBusy(false); }
  };

  return (
    <div>
      <button
        onClick={() => setOpen((v) => !v)}
        className="px-4 py-2 rounded-xl text-sm font-semibold"
        style={{ background: '#c9a227', color: '#0d0d0d' }}
      >
        {open ? '✕ Cancel' : '+ Add Item'}
      </button>

      {open && (
        <form onSubmit={submit} className="mt-4 rounded-2xl border p-5 grid grid-cols-2 sm:grid-cols-4 gap-3" style={{ background: '#111', borderColor: '#1e1e1e' }}>
          {[
            { k: 'name',              label: 'Name *',        type: 'text',   span: 2 },
            { k: 'unit',              label: 'Unit',          type: 'text' },
            { k: 'location',          label: 'Location',      type: 'text' },
            { k: 'current_stock',     label: 'On Hand',       type: 'number' },
            { k: 'reorder_threshold', label: 'Threshold',     type: 'number' },
            { k: 'reorder_quantity',  label: 'Restock Qty',   type: 'number' },
            { k: 'consume_per_order', label: 'Per Order',     type: 'number' },
          ].map(({ k, label, type, span }) => (
            <label key={k} className={`block ${span ? `col-span-${span}` : ''}`}>
              <span className="block text-xs text-slate-400 mb-1">{label}</span>
              <input type={type} value={form[k]} onChange={(e) => set(k, e.target.value)}
                className="w-full rounded-lg px-2.5 py-1.5 text-sm outline-none"
                style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', color: '#f0f0f0' }}
                required={k === 'name'} />
            </label>
          ))}
          <label className="block">
            <span className="block text-xs text-slate-400 mb-1">Category</span>
            <select value={form.category} onChange={(e) => set('category', e.target.value)}
              className="w-full rounded-lg px-2.5 py-1.5 text-sm outline-none"
              style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', color: '#f0f0f0' }}>
              {CAT_OPTIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="block text-xs text-slate-400 mb-1">Condition</span>
            <select value={form.condition} onChange={(e) => set('condition', e.target.value)}
              className="w-full rounded-lg px-2.5 py-1.5 text-sm outline-none"
              style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', color: '#f0f0f0' }}>
              {Object.entries(CONDITION_CFG).map(([k, c]) => <option key={k} value={k}>{c.icon} {c.label}</option>)}
            </select>
          </label>
          <div className="col-span-2 sm:col-span-4">
            <button disabled={busy} type="submit" className="px-5 py-2 rounded-xl text-sm font-semibold disabled:opacity-40"
              style={{ background: '#c9a227', color: '#0d0d0d' }}>
              {busy ? 'Adding…' : 'Add Item'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function InventoryAdmin() {
  const [items,   setItems]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [condFilter, setCondFilter] = useState('all');

  const refresh = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const params = new URLSearchParams();
      if (activeTab    !== 'all') params.set('category',  activeTab);
      if (condFilter   !== 'all') params.set('condition', condFilter);
      const rows = await api.get(`/api/inventory${params.toString() ? '?' + params : ''}`);
      setItems(Array.isArray(rows) ? rows : []);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [activeTab, condFilter]);

  useEffect(() => { refresh(); }, [refresh]);

  const lowItems = useMemo(() => items.filter((i) => i.needs_restock), [items]);
  const brokenCount = useMemo(() => items.filter((i) => i.condition === 'broken').length, [items]);
  const repairCount = useMemo(() => items.filter((i) => i.condition === 'needs_repair').length, [items]);

  return (
    <div className="space-y-5" style={{ color: '#f0f0f0' }}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold" style={{ color: '#c9a227' }}>📦 Inventory</h1>
          <div className="text-xs mt-0.5 flex items-center gap-3" style={{ color: '#666' }}>
            <span>{items.length} items</span>
            {lowItems.length > 0 && <span style={{ color: '#f59e0b' }}>⚠ {lowItems.length} low stock</span>}
            {brokenCount   > 0 && <span style={{ color: '#ef4444' }}>✕ {brokenCount} broken</span>}
            {repairCount   > 0 && <span style={{ color: '#f59e0b' }}>⚠ {repairCount} needs repair</span>}
          </div>
        </div>
        <AddItemForm onCreate={refresh} />
      </div>

      {error && (
        <div className="rounded-xl px-4 py-3 text-sm" style={{ background: '#dc262622', color: '#fca5a5', border: '1px solid #dc262644' }}>{error}</div>
      )}

      {/* Category tabs */}
      <div className="flex gap-1 flex-wrap">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.value}
            onClick={() => setActiveTab(cat.value)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
            style={{
              background:  activeTab === cat.value ? '#c9a22722' : '#161616',
              color:       activeTab === cat.value ? '#c9a227' : '#666',
              border:      `1px solid ${activeTab === cat.value ? '#c9a22744' : '#1e1e1e'}`,
            }}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Condition filter */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs" style={{ color: '#666' }}>Condition:</span>
        {[{ v: 'all', label: 'All' }, ...Object.entries(CONDITION_CFG).map(([k, c]) => ({ v: k, label: `${c.icon} ${c.label}` }))].map(({ v, label }) => (
          <button
            key={v}
            onClick={() => setCondFilter(v)}
            className="px-2.5 py-1 rounded-lg text-xs font-medium transition-all"
            style={{
              background: condFilter === v ? (CONDITION_CFG[v]?.bg || '#c9a22722') : '#161616',
              color:      condFilter === v ? (CONDITION_CFG[v]?.color || '#c9a227') : '#666',
              border:     `1px solid ${condFilter === v ? (CONDITION_CFG[v]?.border || '#c9a22744') : '#1e1e1e'}`,
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Low stock banner */}
      {lowItems.length > 0 && activeTab === 'all' && condFilter === 'all' && (
        <div className="rounded-2xl border overflow-hidden" style={{ borderColor: '#f59e0b44', background: '#f59e0b08' }}>
          <div className="px-4 py-2 text-xs font-semibold" style={{ color: '#f59e0b', borderBottom: '1px solid #f59e0b22' }}>
            ⚠ {lowItems.length} item{lowItems.length > 1 ? 's' : ''} need reorder
          </div>
          <table className="w-full text-xs">
            <tbody>
              {lowItems.map((i) => (
                <tr key={i.id} style={{ borderTop: '1px solid #f59e0b11' }}>
                  <td className="px-4 py-2 font-medium" style={{ color: '#f0f0f0' }}>{i.name}</td>
                  <td style={{ color: '#f59e0b' }}>{fmtNum(i.current_stock)} / {fmtNum(i.reorder_threshold)} {i.unit}</td>
                  <td style={{ color: '#fcd34d' }}>Order: {fmtNum(i.reorder_quantity)} {i.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Main table */}
      <div className="rounded-2xl border overflow-x-auto" style={{ borderColor: '#1e1e1e', background: '#111' }}>
        <table className="w-full text-sm" style={{ minWidth: 600 }}>
          <thead>
            <tr style={{ background: '#161616', borderBottom: '1px solid #1e1e1e' }}>
              {['Item', 'Category', 'Stock', 'Condition', 'Threshold', 'Actions'].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold" style={{ color: '#666' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-sm" style={{ color: '#888' }}>Loading…</td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-sm" style={{ color: '#555' }}>No items match this filter.</td></tr>
            ) : (
              items.map((item) => <ItemRow key={item.id} item={item} onRefresh={refresh} />)
            )}
          </tbody>
        </table>
      </div>

      {/* Print button */}
      <div className="flex justify-end">
        <button onClick={() => window.print()} className="text-xs px-3 py-1.5 rounded-lg" style={{ background: '#1a1a1a', color: '#888', border: '1px solid #2a2a2a' }}>
          🖨 Print Restock List
        </button>
      </div>
    </div>
  );
}
