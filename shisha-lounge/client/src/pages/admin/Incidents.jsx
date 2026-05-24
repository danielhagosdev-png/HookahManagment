import { useEffect, useState } from 'react';
import { api } from '../../api/client';

const SEV_COLORS = {
  low:    'bg-slate-700 text-slate-300',
  medium: 'bg-amber-900/40 text-amber-300',
  high:   'bg-red-900/40 text-red-300',
};

const emptyForm = { table_number: '', customer_name: '', description: '', severity: 'low' };

export default function Incidents() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [filterStatus, setFStatus] = useState('');
  const [modal, setModal]         = useState(null);
  const [form, setForm]           = useState(emptyForm);
  const [busy, setBusy]           = useState(false);

  const load = async () => {
    try {
      const params = filterStatus ? `?status=${filterStatus}` : '';
      setIncidents(await api.get(`/api/incidents${params}`));
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [filterStatus]);

  const openAdd = () => { setForm(emptyForm); setModal('add'); };
  const openEdit = (i) => {
    setForm({ table_number: i.table_number || '', customer_name: i.customer_name || '',
              description: i.description, severity: i.severity });
    setModal(i);
  };

  const save = async () => {
    setBusy(true);
    try {
      if (modal === 'add') await api.post('/api/incidents', form);
      else await api.patch(`/api/incidents/${modal.id}`, form);
      setModal(null);
      await load();
    } catch (e) { alert(e.message); }
    finally { setBusy(false); }
  };

  const resolve = async (id) => {
    try { await api.patch(`/api/incidents/${id}`, { status: 'resolved' }); await load(); }
    catch (e) { alert(e.message); }
  };

  if (loading) return <div className="text-slate-400">Loading…</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold text-amber-400">Incidents</h1>
        <button onClick={openAdd} className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold rounded-md text-sm">
          + Report Incident
        </button>
      </div>

      <div className="flex gap-3 mb-4">
        <select value={filterStatus} onChange={(e) => setFStatus(e.target.value)}
          className="px-3 py-1.5 bg-slate-800 border border-slate-600 rounded text-sm">
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      <div className="space-y-3">
        {incidents.map((inc) => (
          <div key={inc.id} className="bg-slate-800 rounded-xl border border-slate-700 p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className={`text-xs px-2 py-0.5 rounded ${SEV_COLORS[inc.severity]}`}>{inc.severity}</span>
                  <span className={`text-xs px-2 py-0.5 rounded ${inc.status === 'open' ? 'bg-red-900/30 text-red-300' : 'bg-emerald-900/30 text-emerald-300'}`}>
                    {inc.status}
                  </span>
                  {inc.table_number && <span className="text-xs text-slate-400">Table: {inc.table_number}</span>}
                  {inc.customer_name && <span className="text-xs text-slate-400">Customer: {inc.customer_name}</span>}
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">{inc.description}</p>
                <div className="mt-1 text-xs text-slate-500">
                  Reported by {inc.reported_by_name || 'Unknown'} · {new Date(inc.created_at).toLocaleString()}
                  {inc.resolved_at && ` · Resolved ${new Date(inc.resolved_at).toLocaleString()}`}
                </div>
              </div>
              <div className="flex flex-col gap-1.5 shrink-0">
                <button onClick={() => openEdit(inc)} className="text-xs text-amber-400 hover:underline text-right">Edit</button>
                {inc.status === 'open' && (
                  <button onClick={() => resolve(inc.id)} className="text-xs text-emerald-400 hover:underline text-right">Resolve</button>
                )}
              </div>
            </div>
          </div>
        ))}
        {incidents.length === 0 && (
          <div className="bg-slate-800 rounded-xl border border-slate-700 p-8 text-center text-slate-500">
            No incidents logged.
          </div>
        )}
      </div>

      {/* Modal */}
      {modal !== null && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-xl border border-slate-700 p-6 w-full max-w-md space-y-4">
            <h2 className="text-lg font-semibold">{modal === 'add' ? 'Report Incident' : 'Edit Incident'}</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm text-slate-300 mb-1">Table</label>
                <input value={form.table_number} onChange={(e) => setForm((f) => ({ ...f, table_number: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm" />
              </div>
              <div>
                <label className="block text-sm text-slate-300 mb-1">Customer Name</label>
                <input value={form.customer_name} onChange={(e) => setForm((f) => ({ ...f, customer_name: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-sm text-slate-300 mb-1">Severity</label>
              <select value={form.severity} onChange={(e) => setForm((f) => ({ ...f, severity: e.target.value }))}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-slate-300 mb-1">Description</label>
              <textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                rows={4} className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm resize-none" />
            </div>
            <div className="flex justify-end gap-3">
              <button onClick={() => setModal(null)} className="px-4 py-2 rounded bg-slate-700 text-sm">Cancel</button>
              <button onClick={save} disabled={busy || !form.description.trim()}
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
