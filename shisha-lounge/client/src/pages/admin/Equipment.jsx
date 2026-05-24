import { useEffect, useState } from 'react';
import { api } from '../../api/client';

const TYPES = ['pipe','base','bowl','hmd','tongs','coal_screen','other'];
const STATUSES = ['clean','in_use','maintenance','broken'];

const STATUS_COLORS = {
  clean:       'bg-emerald-900/40 text-emerald-300 border-emerald-700',
  in_use:      'bg-amber-900/40 text-amber-300 border-amber-700',
  maintenance: 'bg-sky-900/40 text-sky-300 border-sky-700',
  broken:      'bg-red-900/40 text-red-300 border-red-700',
};

const emptyForm = { type: 'pipe', name: '', status: 'clean', current_table: '', notes: '' };

export default function Equipment() {
  const [items, setItems]       = useState([]);
  const [tables, setTables]     = useState([]);
  const [loading, setLoading]   = useState(true);
  const [filterType, setFilter] = useState('');
  const [filterStatus, setFStatus] = useState('');
  const [modal, setModal]       = useState(null); // null | 'add' | {item}
  const [form, setForm]         = useState(emptyForm);
  const [busy, setBusy]         = useState(false);

  const load = async () => {
    try {
      const params = new URLSearchParams();
      if (filterType)   params.set('type', filterType);
      if (filterStatus) params.set('status', filterStatus);
      const [data, tbls] = await Promise.all([
        api.get(`/api/equipment?${params}`),
        api.get('/api/tables'),
      ]);
      setItems(data);
      setTables(tbls);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [filterType, filterStatus]);

  const openAdd = () => { setForm(emptyForm); setModal('add'); };
  const openEdit = (item) => {
    setForm({ type: item.type, name: item.name, status: item.status,
              current_table: item.current_table || '', notes: item.notes || '' });
    setModal(item);
  };

  const save = async () => {
    setBusy(true);
    try {
      const body = { ...form, current_table: form.current_table ? parseInt(form.current_table, 10) : null };
      if (modal === 'add') {
        await api.post('/api/equipment', body);
      } else {
        await api.patch(`/api/equipment/${modal.id}`, body);
      }
      setModal(null);
      await load();
    } catch (e) { alert(e.message); }
    finally { setBusy(false); }
  };

  const del = async (id) => {
    if (!confirm('Delete this equipment?')) return;
    try { await api.delete(`/api/equipment/${id}`); await load(); }
    catch (e) { alert(e.message); }
  };

  if (loading) return <div className="text-slate-400">Loading…</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold text-amber-400">Equipment</h1>
        <button onClick={openAdd} className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold rounded-md text-sm">
          + Add
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-4 flex-wrap">
        <select value={filterType} onChange={(e) => setFilter(e.target.value)}
          className="px-3 py-1.5 bg-slate-800 border border-slate-600 rounded text-sm">
          <option value="">All types</option>
          {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select value={filterStatus} onChange={(e) => setFStatus(e.target.value)}
          className="px-3 py-1.5 bg-slate-800 border border-slate-600 rounded text-sm">
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400 text-left">
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Table</th>
              <th className="px-4 py-3">Notes</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                <td className="px-4 py-2.5 font-medium">{it.name}</td>
                <td className="px-4 py-2.5 capitalize text-slate-400">{it.type}</td>
                <td className="px-4 py-2.5">
                  <span className={`text-xs px-2 py-0.5 rounded border ${STATUS_COLORS[it.status]}`}>
                    {it.status}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-slate-400">{it.table_label || '—'}</td>
                <td className="px-4 py-2.5 text-slate-400 max-w-xs truncate">{it.notes || '—'}</td>
                <td className="px-4 py-2.5">
                  <div className="flex gap-2">
                    <button onClick={() => openEdit(it)} className="text-xs text-amber-400 hover:underline">Edit</button>
                    <button onClick={() => del(it.id)} className="text-xs text-red-400 hover:underline">Del</button>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No equipment found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {modal !== null && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-xl border border-slate-700 p-6 w-full max-w-md space-y-4">
            <h2 className="text-lg font-semibold">{modal === 'add' ? 'Add Equipment' : 'Edit Equipment'}</h2>
            {[
              { key: 'name', label: 'Name / Identifier', type: 'text' },
            ].map(({ key, label, type }) => (
              <div key={key}>
                <label className="block text-sm text-slate-300 mb-1">{label}</label>
                <input type={type} value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
              </div>
            ))}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm text-slate-300 mb-1">Type</label>
                <select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm">
                  {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm text-slate-300 mb-1">Status</label>
                <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm">
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm text-slate-300 mb-1">Assign to Table</label>
              <select value={form.current_table} onChange={(e) => setForm((f) => ({ ...f, current_table: e.target.value }))}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm">
                <option value="">— None —</option>
                {tables.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-slate-300 mb-1">Notes</label>
              <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                rows={2} className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm resize-none focus:outline-none focus:ring-2 focus:ring-amber-500" />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button onClick={() => setModal(null)} className="px-4 py-2 rounded bg-slate-700 hover:bg-slate-600 text-sm">Cancel</button>
              <button onClick={save} disabled={busy || !form.name.trim()}
                className="px-4 py-2 rounded bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold text-sm disabled:opacity-60">
                {busy ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
