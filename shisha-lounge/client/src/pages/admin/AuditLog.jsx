import React, { useEffect, useState } from 'react';
import { api } from '../../api/client';
import Pagination from '../../components/Pagination.jsx';

const ACTION_COLORS = {
  INSERT: 'bg-emerald-900/40 text-emerald-300',
  UPDATE: 'bg-amber-900/40 text-amber-300',
  DELETE: 'bg-red-900/40 text-red-300',
  BACKUP: 'bg-sky-900/40 text-sky-300',
};

export default function AuditLog() {
  const [entries,  setEntries]  = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page,     setPage]     = useState(1);
  const [loading,  setLoading]  = useState(true);
  const [filters,  setFilters]  = useState({ table_name: '', employee_id: '', action: '', date_from: '', date_to: '' });
  const [expanded, setExpanded] = useState(null);
  const [staffList, setStaffList] = useState([]);

  const load = async (pg = page) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => { if (v) params.set(k, v); });
      params.set('page', pg); params.set('limit', '50');
      const res = await api.get(`/api/audit?${params}`);
      setEntries(Array.isArray(res) ? res : (res.data || []));
      if (res.pagination) setPagination(res.pagination);
    } finally { setLoading(false); }
  };

  const goPage = (pg) => { setPage(pg); load(pg); };

  useEffect(() => { load(1); }, []);
  useEffect(() => { api.get('/api/staff').then((d) => setStaffList(Array.isArray(d) ? d : [])).catch(() => {}); }, []);

  const setF = (k, v) => setFilters((f) => ({ ...f, [k]: v }));

  const TABLE_NAMES = ['lounge_settings','receipt_settings','equipment','incidents','vendor_deliveries','uniform_items','database','staff','payroll','orders','inventory_items','expenses','customers'];
  const ACTION_NAMES = ['INSERT','UPDATE','DELETE','BACKUP','CREATE','TERMINATE','PAYROLL_GENERATE','PAYROLL_PAID','SESSION_CLOSE','SESSION_PAYMENT','STOCK_IN','STOCK_ADJUST'];

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold text-amber-400">Audit Log</h1>
        <button onClick={load} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded text-sm">
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-4 flex-wrap bg-slate-800 p-4 rounded-xl border border-slate-700">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Table</label>
          <select value={filters.table_name} onChange={(e) => setF('table_name', e.target.value)}
            className="px-3 py-1.5 bg-slate-900 border border-slate-600 rounded text-sm">
            <option value="">All</option>
            {TABLE_NAMES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Action</label>
          <select value={filters.action} onChange={(e) => setF('action', e.target.value)}
            className="px-3 py-1.5 bg-slate-900 border border-slate-600 rounded text-sm">
            <option value="">All</option>
            {ACTION_NAMES.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Employee</label>
          <select value={filters.employee_id} onChange={(e) => setF('employee_id', e.target.value)}
            className="px-3 py-1.5 bg-slate-900 border border-slate-600 rounded text-sm">
            <option value="">All</option>
            {staffList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">From</label>
          <input type="date" value={filters.date_from} onChange={(e) => setF('date_from', e.target.value)}
            className="px-3 py-1.5 bg-slate-900 border border-slate-600 rounded text-sm" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">To</label>
          <input type="date" value={filters.date_to} onChange={(e) => setF('date_to', e.target.value)}
            className="px-3 py-1.5 bg-slate-900 border border-slate-600 rounded text-sm" />
        </div>
        <div className="flex items-end">
          <button onClick={() => goPage(1)} className="px-4 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold rounded text-sm">
            Search
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-slate-400">Loading…</div>
      ) : (
        <>
        <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700 text-slate-400 text-left">
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Table</th>
                <th className="px-4 py-3">Record</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <React.Fragment key={e.id}>
                  <tr className="border-b border-slate-700/50 hover:bg-slate-700/30">
                    <td className="px-4 py-2.5 text-slate-400 whitespace-nowrap">
                      {new Date(e.changed_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5">{e.employee_name || 'System'}</td>
                    <td className="px-4 py-2.5">
                      <span className={`text-xs px-2 py-0.5 rounded ${ACTION_COLORS[e.action] || 'bg-slate-700'}`}>{e.action}</span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-400">{e.table_name}</td>
                    <td className="px-4 py-2.5 text-slate-400">{e.record_id || '—'}</td>
                    <td className="px-4 py-2.5">
                      {(e.old_values || e.new_values) && (
                        <button onClick={() => setExpanded(expanded === e.id ? null : e.id)}
                          className="text-xs text-amber-400 hover:underline">
                          {expanded === e.id ? 'Hide' : 'Details'}
                        </button>
                      )}
                    </td>
                  </tr>
                  {expanded === e.id && (
                    <tr key={`${e.id}-exp`} className="bg-slate-900">
                      <td colSpan={6} className="px-4 py-3">
                        <div className="grid grid-cols-2 gap-4 text-xs font-mono">
                          {e.old_values && (
                            <div>
                              <div className="text-red-400 mb-1">Before</div>
                              <pre className="text-slate-300 whitespace-pre-wrap">{JSON.stringify(e.old_values, null, 2)}</pre>
                            </div>
                          )}
                          {e.new_values && (
                            <div>
                              <div className="text-emerald-400 mb-1">After</div>
                              <pre className="text-slate-300 whitespace-pre-wrap">{JSON.stringify(e.new_values, null, 2)}</pre>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
              {entries.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No audit entries found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {pagination && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            limit={pagination.limit}
            onPage={goPage}
          />
        )}
        </>
      )}
    </div>
  );
}
