// Admin feedback management — view and triage all customer feedback.

import { useEffect, useState, useCallback } from 'react';
import { api } from '../../api/client.js';

const STATUS_COLORS = {
  new:      'bg-amber-500/20 text-amber-300 border-amber-500/30',
  read:     'bg-blue-500/20  text-blue-300  border-blue-500/30',
  resolved: 'bg-green-500/20 text-green-300 border-green-500/30',
};
const TYPE_COLORS = {
  praise:     'bg-green-900/40 text-green-300',
  suggestion: 'bg-blue-900/40  text-blue-300',
  complaint:  'bg-red-900/40   text-red-300',
};
const STARS = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

export default function Feedback() {
  const [rows, setRows]         = useState([]);
  const [loading, setLoading]   = useState(true);
  const [filters, setFilters]   = useState({ type: '', status: '', date_from: '', date_to: '' });
  const [updating, setUpdating] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.type)      params.set('type',      filters.type);
      if (filters.status)    params.set('status',    filters.status);
      if (filters.date_from) params.set('date_from', filters.date_from);
      if (filters.date_to)   params.set('date_to',   filters.date_to);
      const qs = params.toString();
      const data = await api.get(`/api/feedback${qs ? `?${qs}` : ''}`);
      setRows(data);
    } catch (e) { alert(e.message); }
    finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { refresh(); }, [refresh]);

  const setStatus = async (id, status) => {
    setUpdating(id);
    try {
      await api.put(`/api/feedback/${id}/status`, { status });
      setRows((prev) => prev.map((r) => r.id === id ? { ...r, status } : r));
    } catch (e) { alert(e.message); }
    finally { setUpdating(null); }
  };

  const counts = rows.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-5">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-2xl font-semibold">Customer Feedback</h1>
        <div className="flex gap-2 text-xs">
          {Object.entries(counts).map(([s, n]) => (
            <span key={s} className={`px-2 py-0.5 rounded border ${STATUS_COLORS[s] || 'bg-stone-700 text-stone-300'}`}>
              {n} {s}
            </span>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <select
          value={filters.type}
          onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value }))}
          className="bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-sm"
        >
          <option value="">All types</option>
          <option value="praise">Praise</option>
          <option value="suggestion">Suggestion</option>
          <option value="complaint">Complaint</option>
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
          className="bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-sm"
        >
          <option value="">All statuses</option>
          <option value="new">New</option>
          <option value="read">Read</option>
          <option value="resolved">Resolved</option>
        </select>
        <input
          type="date"
          value={filters.date_from}
          onChange={(e) => setFilters((f) => ({ ...f, date_from: e.target.value }))}
          className="bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-sm"
        />
        <span className="text-slate-400 self-center text-sm">to</span>
        <input
          type="date"
          value={filters.date_to}
          onChange={(e) => setFilters((f) => ({ ...f, date_to: e.target.value }))}
          className="bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-sm"
        />
      </div>

      {loading && <p className="text-slate-400 text-sm">Loading…</p>}

      <div className="space-y-3">
        {!loading && rows.length === 0 && (
          <p className="text-slate-400 text-sm text-center py-6">No feedback matches these filters.</p>
        )}
        {rows.map((r) => (
          <div key={r.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-xs px-2 py-0.5 rounded font-medium ${TYPE_COLORS[r.type] || 'bg-slate-700 text-slate-300'}`}>
                  {r.type || '—'}
                </span>
                <span className={`text-xs px-2 py-0.5 rounded border ${STATUS_COLORS[r.status] || 'bg-slate-700 text-slate-300 border-slate-600'}`}>
                  {r.status}
                </span>
                <span className="text-amber-400 text-sm">{STARS(r.rating)}</span>
              </div>
              <span className="text-xs text-slate-500 whitespace-nowrap">
                {new Date(r.created_at).toLocaleString()}
              </span>
            </div>

            <p className="text-sm text-slate-200 leading-relaxed">{r.comment}</p>

            <div className="flex items-center justify-between gap-3">
              <div className="text-xs text-slate-400">
                {r.customer_name
                  ? <span>{r.customer_name} · {r.customer_phone}</span>
                  : <span className="italic">Anonymous</span>}
              </div>

              <div className="flex gap-1">
                {['new', 'read', 'resolved'].map((s) => (
                  <button
                    key={s}
                    disabled={r.status === s || updating === r.id}
                    onClick={() => setStatus(r.id, s)}
                    className={`text-xs px-2 py-1 rounded transition-colors ${
                      r.status === s
                        ? 'bg-slate-600 text-slate-300 cursor-default'
                        : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
