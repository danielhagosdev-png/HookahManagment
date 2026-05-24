import { useEffect, useState, useCallback } from 'react';
import { api } from '../../api/client';
import { Modal } from './Customers.jsx';

const inp = 'w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-sm';

export default function Suppliers() {
  const [rows, setRows] = useState([]);
  const [editing, setEditing] = useState(null);

  const refresh = useCallback(async () => {
    try { setRows(await api.get('/api/suppliers')); }
    catch (e) { alert(e.message); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold">Suppliers</h1>
        <button onClick={() => setEditing({})} className="text-sm px-4 py-2 rounded bg-amber-500 text-slate-900 font-semibold hover:bg-amber-400">
          + Add supplier
        </button>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="text-slate-400 text-left">
            <tr>
              <th className="px-4 py-2">Name</th><th>Contact</th><th>Phone</th>
              <th>Email</th><th>Status</th><th></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700">
            {rows.map((s) => (
              <tr key={s.id} className={!s.is_active ? 'opacity-60' : ''}>
                <td className="px-4 py-2 font-medium">{s.name}</td>
                <td>{s.contact_person || '—'}</td>
                <td>{s.phone || '—'}</td>
                <td>{s.email || '—'}</td>
                <td className="text-xs">{s.is_active ? 'Active' : 'Inactive'}</td>
                <td className="text-right pr-3">
                  <button onClick={() => setEditing(s)} className="text-xs text-amber-400 hover:underline">Edit</button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-slate-400">No suppliers yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <SupplierEditor
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => { setEditing(null); await refresh(); }}
        />
      )}
    </div>
  );
}

function SupplierEditor({ initial, onClose, onSaved }) {
  const [f, setF] = useState({
    name: initial.name || '', contact_person: initial.contact_person || '',
    phone: initial.phone || '', email: initial.email || '',
    address: initial.address || '', notes: initial.notes || '',
    is_active: initial.is_active ?? true,
  });
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: f.name.trim(),
        contact_person: f.contact_person.trim() || null,
        phone: f.phone.trim() || null,
        email: f.email.trim() || null,
        address: f.address.trim() || null,
        notes: f.notes.trim() || null,
        is_active: f.is_active,
      };
      if (initial.id) await api.patch(`/api/suppliers/${initial.id}`, payload);
      else            await api.post(`/api/suppliers`, payload);
      onSaved();
    } catch (err) { alert(err.message); }
  };
  return (
    <Modal title={initial.id ? 'Edit supplier' : 'New supplier'} onClose={onClose} wide>
      <form onSubmit={submit} className="grid grid-cols-2 gap-3">
        <L label="Name"><input required value={f.name} onChange={set('name')} className={inp} /></L>
        <L label="Contact person"><input value={f.contact_person} onChange={set('contact_person')} className={inp} /></L>
        <L label="Phone"><input value={f.phone} onChange={set('phone')} className={inp} /></L>
        <L label="Email"><input type="email" value={f.email} onChange={set('email')} className={inp} /></L>
        <L label="Address" cls="col-span-2"><textarea rows={2} value={f.address} onChange={set('address')} className={inp} /></L>
        <L label="Notes" cls="col-span-2"><textarea rows={2} value={f.notes} onChange={set('notes')} className={inp} /></L>
        <label className="flex items-center gap-2 text-sm col-span-2">
          <input type="checkbox" checked={f.is_active} onChange={set('is_active')} /> Active
        </label>
        <div className="col-span-2 flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="text-sm px-3 py-2 rounded bg-slate-700 hover:bg-slate-600">Cancel</button>
          <button className="text-sm px-4 py-2 rounded bg-amber-500 text-slate-900 font-semibold hover:bg-amber-400">Save</button>
        </div>
      </form>
    </Modal>
  );
}

function L({ label, children, cls = '' }) {
  return (
    <label className={`block ${cls}`}>
      <span className="block text-xs uppercase tracking-widest text-slate-400 mb-1">{label}</span>
      {children}
    </label>
  );
}
