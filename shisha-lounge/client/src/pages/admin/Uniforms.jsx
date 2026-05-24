import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../api/client';

const CONDITIONS = ['new','good','worn','damaged'];

const COND_COLORS = {
  new:     'bg-sky-900/40 text-sky-300',
  good:    'bg-emerald-900/40 text-emerald-300',
  worn:    'bg-amber-900/40 text-amber-300',
  damaged: 'bg-red-900/40 text-red-300',
};

const emptyForm = { item_name: '', size: '', issued_date: new Date().toISOString().split('T')[0], condition: 'new' };

export default function Uniforms() {
  const { staffId } = useParams();
  const [items, setItems]   = useState([]);
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modal, setModal]   = useState(null);
  const [form, setForm]     = useState(emptyForm);
  const [busy, setBusy]     = useState(false);

  const load = async () => {
    try {
      const [uniforms, emp] = await Promise.all([
        api.get(`/api/staff/${staffId}/uniforms`),
        api.get(`/api/staff/${staffId}`),
      ]);
      setItems(uniforms);
      setEmployee(emp);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [staffId]);

  const openAdd = () => { setForm(emptyForm); setModal('add'); };
  const openEdit = (u) => {
    setForm({ item_name: u.item_name, size: u.size || '', issued_date: u.issued_date || '', condition: u.condition });
    setModal(u);
  };

  const save = async () => {
    setBusy(true);
    try {
      if (modal === 'add') await api.post(`/api/staff/${staffId}/uniforms`, form);
      else await api.patch(`/api/staff/${staffId}/uniforms/${modal.id}`, form);
      setModal(null);
      await load();
    } catch (e) { alert(e.message); }
    finally { setBusy(false); }
  };

  const markReturned = async (u) => {
    try {
      await api.patch(`/api/staff/${staffId}/uniforms/${u.id}`, {
        returned_date: new Date().toISOString().split('T')[0],
      });
      await load();
    } catch (e) { alert(e.message); }
  };

  const del = async (uid) => {
    if (!confirm('Delete uniform record?')) return;
    try { await api.delete(`/api/staff/${staffId}/uniforms/${uid}`); await load(); }
    catch (e) { alert(e.message); }
  };

  if (loading) return <div className="text-slate-400">Loading…</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-semibold text-amber-400">Uniforms</h1>
          {employee && <div className="text-sm text-slate-400">Employee: {employee.name}</div>}
        </div>
        <button onClick={openAdd} className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold rounded-md text-sm">
          + Issue Item
        </button>
      </div>

      <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400 text-left">
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Size</th>
              <th className="px-4 py-3">Condition</th>
              <th className="px-4 py-3">Issued</th>
              <th className="px-4 py-3">Returned</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((u) => (
              <tr key={u.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                <td className="px-4 py-2.5 font-medium">{u.item_name}</td>
                <td className="px-4 py-2.5 text-slate-400">{u.size || '—'}</td>
                <td className="px-4 py-2.5">
                  <span className={`text-xs px-2 py-0.5 rounded ${COND_COLORS[u.condition]}`}>{u.condition}</span>
                </td>
                <td className="px-4 py-2.5 text-slate-400">{u.issued_date}</td>
                <td className="px-4 py-2.5 text-slate-400">{u.returned_date || '—'}</td>
                <td className="px-4 py-2.5">
                  <div className="flex gap-2">
                    {!u.returned_date && (
                      <button onClick={() => markReturned(u)} className="text-xs text-sky-400 hover:underline">Return</button>
                    )}
                    <button onClick={() => openEdit(u)} className="text-xs text-amber-400 hover:underline">Edit</button>
                    <button onClick={() => del(u.id)} className="text-xs text-red-400 hover:underline">Del</button>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No uniform items issued.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {modal !== null && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-xl border border-slate-700 p-6 w-full max-w-sm space-y-4">
            <h2 className="text-lg font-semibold">{modal === 'add' ? 'Issue Uniform Item' : 'Edit Uniform Item'}</h2>
            <div>
              <label className="block text-sm text-slate-300 mb-1">Item Name</label>
              <input value={form.item_name} onChange={(e) => setForm((f) => ({ ...f, item_name: e.target.value }))}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm text-slate-300 mb-1">Size</label>
                <input value={form.size} onChange={(e) => setForm((f) => ({ ...f, size: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm" />
              </div>
              <div>
                <label className="block text-sm text-slate-300 mb-1">Condition</label>
                <select value={form.condition} onChange={(e) => setForm((f) => ({ ...f, condition: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm">
                  {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm text-slate-300 mb-1">Issued Date</label>
              <input type="date" value={form.issued_date} onChange={(e) => setForm((f) => ({ ...f, issued_date: e.target.value }))}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm" />
            </div>
            <div className="flex justify-end gap-3">
              <button onClick={() => setModal(null)} className="px-4 py-2 rounded bg-slate-700 text-sm">Cancel</button>
              <button onClick={save} disabled={busy || !form.item_name.trim()}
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
