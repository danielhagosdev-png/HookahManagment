// Equipment Health Dashboard — graphical overview of equipment condition per category.

import { useEffect, useState, useCallback } from 'react';
import { api } from '../../api/client';

const CONDITION_CFG = {
  good:             { label: 'Good',        color: '#22c55e', bar: '#22c55e' },
  needs_repair:     { label: 'Needs Repair',color: '#f59e0b', bar: '#f59e0b' },
  broken:           { label: 'Broken',      color: '#ef4444', bar: '#ef4444' },
  under_maintenance:{ label: 'Maintenance', color: '#3b82f6', bar: '#3b82f6' },
};

const CAT_META = {
  kitchen:  { label: 'Kitchen',   icon: '🍳' },
  toilet:   { label: 'Toilet',    icon: '🚽' },
  shisha:   { label: 'Shisha',    icon: '🪔' },
  mainroom: { label: 'Main Room', icon: '🛋' },
  uniforms: { label: 'Uniforms',  icon: '👔' },
  office:   { label: 'Office',    icon: '🖨' },
  outdoor:  { label: 'Outdoor',   icon: '🌿' },
};

function ConditionBadge({ condition }) {
  const cfg = CONDITION_CFG[condition] || CONDITION_CFG.good;
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border"
      style={{ background: cfg.color + '22', color: cfg.color, borderColor: cfg.color + '44' }}
    >
      {cfg.label}
    </span>
  );
}

// ── Category Card ─────────────────────────────────────────────────────────────

function CategoryCard({ summary }) {
  const meta = CAT_META[summary.category] || { label: summary.category, icon: '📦' };
  const total = summary.total || 1;
  const hasIssues = (summary.broken + summary.needs_repair + summary.under_maintenance) > 0;
  const healthPct = Math.round((summary.good / total) * 100);

  return (
    <div
      className="rounded-2xl border p-4 space-y-3 relative overflow-hidden"
      style={{
        background: '#111',
        borderColor: hasIssues ? '#ef444433' : '#1e1e1e',
        boxShadow: hasIssues ? '0 0 16px #ef444415' : 'none',
      }}
    >
      {/* Watermark icon */}
      <div className="absolute right-3 top-2 text-5xl select-none pointer-events-none" style={{ opacity: 0.07 }}>
        {meta.icon}
      </div>

      <div className="flex items-center gap-2">
        <span className="text-2xl">{meta.icon}</span>
        <div>
          <div className="font-bold text-sm" style={{ color: hasIssues ? '#ef4444' : '#c9a227' }}>{meta.label}</div>
          <div className="text-xs" style={{ color: '#666' }}>{summary.total} items</div>
        </div>
        {hasIssues && (
          <span className="ml-auto text-xs px-2 py-0.5 rounded-full animate-pulse" style={{ background: '#ef444422', color: '#ef4444', border: '1px solid #ef444444' }}>
            Issues
          </span>
        )}
      </div>

      {/* Health bar */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs" style={{ color: '#666' }}>Health</span>
          <span className="text-xs font-bold" style={{ color: healthPct >= 80 ? '#22c55e' : healthPct >= 50 ? '#f59e0b' : '#ef4444' }}>
            {healthPct}%
          </span>
        </div>
        <div className="h-2 rounded-full overflow-hidden" style={{ background: '#222' }}>
          <div
            className="h-2 rounded-full transition-all duration-700"
            style={{ width: `${healthPct}%`, background: healthPct >= 80 ? '#22c55e' : healthPct >= 50 ? '#f59e0b' : '#ef4444' }}
          />
        </div>
      </div>

      {/* Condition breakdown */}
      <div className="grid grid-cols-2 gap-1.5">
        {Object.entries(CONDITION_CFG).map(([k, cfg]) => (
          <div key={k} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg"
            style={{ background: summary[k] > 0 ? cfg.color + '15' : '#1a1a1a', border: `1px solid ${summary[k] > 0 ? cfg.color + '33' : '#1e1e1e'}` }}>
            <span className="text-xs" style={{ color: summary[k] > 0 ? cfg.color : '#555' }}>{cfg.label}</span>
            <span className="text-xs font-bold" style={{ color: summary[k] > 0 ? cfg.color : '#555' }}>{summary[k] || 0}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Condition Update Modal ────────────────────────────────────────────────────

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
            <label key={k} className="flex items-center gap-3 px-3 py-2 rounded-xl border cursor-pointer text-sm select-none"
              style={{ background: condition === k ? cfg.color + '22' : '#1a1a1a', borderColor: condition === k ? cfg.color + '44' : '#2a2a2a', color: condition === k ? cfg.color : '#888' }}>
              <input type="radio" name="cond" value={k} checked={condition === k} onChange={() => setCondition(k)} className="accent-amber-500" />
              {cfg.label}
            </label>
          ))}
        </div>
        <textarea className="w-full rounded-xl px-3 py-2 text-sm resize-none outline-none" rows={2} placeholder="Notes (optional)"
          value={notes} onChange={(e) => setNotes(e.target.value)}
          style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', color: '#f0f0f0' }} />
        <div className="flex gap-2">
          <button onClick={onClose} className="py-2 px-4 rounded-xl text-sm" style={{ background: '#1a1a1a', color: '#888', border: '1px solid #2a2a2a' }}>Cancel</button>
          <button onClick={submit} disabled={busy} className="flex-1 py-2 rounded-xl text-sm font-semibold disabled:opacity-40" style={{ background: '#c9a227', color: '#0d0d0d' }}>
            {busy ? 'Saving…' : 'Update'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function EquipmentHealth() {
  const [data,    setData]    = useState({ items: [], summary: [] });
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);
  const [filter,  setFilter]  = useState('non-good'); // 'all' | 'non-good'
  const [condModal, setCondModal] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get(`/api/inventory/equipment?condition_filter=${filter}`);
      setData(res || { items: [], summary: [] });
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  // Summary is always full (load separately if filter = non-good).
  const [fullSummary, setFullSummary] = useState([]);
  useEffect(() => {
    api.get('/api/inventory/equipment?condition_filter=all').then((r) => setFullSummary(r?.summary || [])).catch(() => {});
  }, []);

  const totalBroken      = fullSummary.reduce((s, r) => s + (r.broken || 0), 0);
  const totalNeedsRepair = fullSummary.reduce((s, r) => s + (r.needs_repair || 0), 0);
  const totalMaintenance = fullSummary.reduce((s, r) => s + (r.under_maintenance || 0), 0);

  const fmtDate = (d) => d ? new Date(d).toLocaleDateString() : '—';

  return (
    <div className="space-y-5" style={{ color: '#f0f0f0' }}>
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2" style={{ color: (totalBroken + totalNeedsRepair) > 0 ? '#ef4444' : '#c9a227' }}>
            🔧 Equipment Health
            {totalBroken > 0 && (
              <span className="text-sm px-2 py-0.5 rounded-full animate-pulse" style={{ background: '#ef444422', color: '#ef4444' }}>
                {totalBroken} broken
              </span>
            )}
          </h1>
          <div className="text-xs mt-0.5 flex gap-3" style={{ color: '#666' }}>
            {totalBroken      > 0 && <span style={{ color: '#ef4444' }}>✕ {totalBroken} broken</span>}
            {totalNeedsRepair > 0 && <span style={{ color: '#f59e0b' }}>⚠ {totalNeedsRepair} needs repair</span>}
            {totalMaintenance > 0 && <span style={{ color: '#3b82f6' }}>🔧 {totalMaintenance} in maintenance</span>}
            {totalBroken + totalNeedsRepair + totalMaintenance === 0 && <span style={{ color: '#22c55e' }}>✓ All equipment in good condition</span>}
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setFilter('non-good')}
            className="px-3 py-1.5 rounded-lg text-xs font-medium"
            style={{ background: filter === 'non-good' ? '#ef444422' : '#161616', color: filter === 'non-good' ? '#ef4444' : '#666', border: `1px solid ${filter === 'non-good' ? '#ef444444' : '#1e1e1e'}` }}>
            Issues Only
          </button>
          <button onClick={() => setFilter('all')}
            className="px-3 py-1.5 rounded-lg text-xs font-medium"
            style={{ background: filter === 'all' ? '#c9a22722' : '#161616', color: filter === 'all' ? '#c9a227' : '#666', border: `1px solid ${filter === 'all' ? '#c9a22744' : '#1e1e1e'}` }}>
            All Equipment
          </button>
          <button onClick={load} className="px-3 py-1.5 rounded-lg text-xs" style={{ background: '#1a1a1a', color: '#c9a227', border: '1px solid #2a2a2a' }}>↻</button>
        </div>
      </div>

      {error && <div className="rounded-xl px-4 py-3 text-sm" style={{ background: '#dc262622', color: '#fca5a5', border: '1px solid #dc262644' }}>{error}</div>}

      {/* Category cards grid */}
      <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
        {fullSummary.map((s) => <CategoryCard key={s.category} summary={s} />)}
        {!loading && fullSummary.length === 0 && (
          <div className="col-span-3 rounded-2xl border p-8 text-center text-sm" style={{ background: '#111', borderColor: '#1e1e1e', color: '#555' }}>
            No equipment categories found. Run the database migration.
          </div>
        )}
      </div>

      {/* Items table */}
      {data.items.length > 0 && (
        <div>
          <div className="text-sm font-semibold mb-2" style={{ color: '#c9a227' }}>
            {filter === 'non-good' ? '⚠ Items Needing Attention' : '📋 All Equipment'}
            <span className="ml-2 text-xs font-normal" style={{ color: '#666' }}>({data.items.length})</span>
          </div>
          <div className="rounded-2xl border overflow-x-auto" style={{ borderColor: '#1e1e1e', background: '#111' }}>
            <table className="w-full text-sm" style={{ minWidth: 560 }}>
              <thead>
                <tr style={{ background: '#161616', borderBottom: '1px solid #1e1e1e' }}>
                  {['Item', 'Category', 'Location', 'Condition', 'Last Maintenance', 'Action'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold" style={{ color: '#666' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} className="px-4 py-6 text-center text-sm" style={{ color: '#888' }}>Loading…</td></tr>
                ) : data.items.map((item, i) => (
                  <tr key={item.id} style={{ borderTop: i > 0 ? '1px solid #1e1e1e' : 'none' }}>
                    <td className="px-4 py-3 font-medium text-sm" style={{ color: '#f0f0f0' }}>{item.name}</td>
                    <td className="px-3 py-3 text-xs" style={{ color: '#888' }}>
                      {CAT_META[item.category]?.icon} {CAT_META[item.category]?.label || item.category}
                    </td>
                    <td className="px-3 py-3 text-xs" style={{ color: '#666' }}>{item.location || '—'}</td>
                    <td className="px-3 py-3"><ConditionBadge condition={item.condition} /></td>
                    <td className="px-3 py-3 text-xs" style={{ color: '#666' }}>{fmtDate(item.last_maintenance_date)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => setCondModal(item)}
                          className="text-xs px-2.5 py-1.5 rounded-lg"
                          style={{ background: '#c9a22722', color: '#c9a227', border: '1px solid #c9a22744' }}
                        >
                          Update
                        </button>
                        {item.condition !== 'good' && (
                          <button
                            onClick={async () => {
                              try { await api.post(`/api/inventory/${item.id}/condition`, { condition: 'good', notes: 'Marked good from equipment dashboard' }); load(); }
                              catch (e) { alert(e.message); }
                            }}
                            className="text-xs px-2.5 py-1.5 rounded-lg"
                            style={{ background: '#16a34a22', color: '#86efac', border: '1px solid #16a34a44' }}
                          >
                            ✓ Fixed
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && filter === 'non-good' && data.items.length === 0 && (
        <div className="rounded-2xl border p-8 text-center" style={{ background: '#111', borderColor: '#1e1e1e' }}>
          <div className="text-3xl mb-3">✓</div>
          <div className="font-semibold" style={{ color: '#22c55e' }}>All equipment in good condition!</div>
          <div className="text-xs mt-1" style={{ color: '#666' }}>No issues to report.</div>
        </div>
      )}

      {condModal && (
        <ConditionModal
          item={condModal}
          onClose={() => setCondModal(null)}
          onDone={() => { load(); setCondModal(null); }}
        />
      )}
    </div>
  );
}
