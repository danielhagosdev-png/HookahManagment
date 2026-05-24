import { useEffect, useState, useCallback } from 'react';
import { api } from '../../api/client';

export default function Customers() {
  const [rows, setRows] = useState([]);
  const [q, setQ]       = useState('');
  const [editing, setEditing]         = useState(null);
  const [adjusting, setAdjusting]     = useState(null); // customer for points adjustment

  const refresh = useCallback(async () => {
    try {
      const data = await api.get(`/api/customers${q ? `?q=${encodeURIComponent(q)}` : ''}`);
      setRows(data);
    } catch (e) { alert(e.message); }
  }, [q]);

  useEffect(() => { refresh(); }, [refresh]);

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-2xl font-semibold">Customers</h1>
        <div className="flex gap-2">
          <input
            value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, phone, email…"
            className="bg-slate-800 border border-slate-700 rounded px-3 py-1.5 text-sm w-64"
          />
          <button onClick={() => setEditing({ name: '', phone: '', email: '', birthday: '', notes: '', loyalty_points: 0 })}
                  className="text-sm px-4 py-2 rounded bg-amber-500 text-slate-900 font-semibold hover:bg-amber-400">
            + Add
          </button>
        </div>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="text-slate-400 text-left">
            <tr>
              <th className="px-4 py-2">Name</th><th>Phone</th><th>Email</th>
              <th>Loyalty</th><th>Spent</th><th></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700">
            {rows.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-2 font-medium">{c.name}</td>
                <td className="text-slate-300">{c.phone || '—'}</td>
                <td className="text-slate-300">{c.email || '—'}</td>
                <td><span className="text-amber-300 font-semibold">{c.loyalty_points}</span> pts</td>
                <td className="text-slate-400">${((c.total_spent_cents || 0) / 100).toFixed(0)}</td>
                <td className="text-right pr-3 space-x-2">
                  <button onClick={() => setAdjusting(c)} className="text-xs text-amber-400 hover:underline">Points</button>
                  <button onClick={() => setEditing(c)}   className="text-xs text-amber-400 hover:underline">Edit</button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-slate-400">No customers match.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <CustomerEditor
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => { setEditing(null); await refresh(); }}
        />
      )}
      {adjusting && (
        <PointsAdjuster
          customer={adjusting}
          onClose={() => setAdjusting(null)}
          onSaved={async () => { setAdjusting(null); await refresh(); }}
        />
      )}
    </div>
  );
}

function CustomerEditor({ initial, onClose, onSaved }) {
  const [f, setF] = useState({
    name: initial.name || '', phone: initial.phone || '', email: initial.email || '',
    birthday: initial.birthday ? initial.birthday.slice(0,10) : '',
    notes: initial.notes || '', loyalty_points: initial.loyalty_points ?? 0,
  });
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: f.name.trim(),
        phone: f.phone.trim() || null,
        email: f.email.trim() || null,
        birthday: f.birthday || null,
        notes: f.notes.trim() || null,
        loyalty_points: parseInt(f.loyalty_points, 10) || 0,
      };
      if (initial.id) await api.patch(`/api/customers/${initial.id}`, payload);
      else            await api.post(`/api/customers`, payload);
      onSaved();
    } catch (err) { alert(err.message); }
  };
  return (
    <Modal title={initial.id ? 'Edit customer' : 'New customer'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Row label="Name"  ><input required value={f.name}  onChange={set('name')}     className={inp} /></Row>
        <Row label="Phone" ><input value={f.phone} onChange={set('phone')}    className={inp} /></Row>
        <Row label="Email" ><input type="email" value={f.email} onChange={set('email')}    className={inp} /></Row>
        <Row label="Birthday" ><input type="date" value={f.birthday} onChange={set('birthday')} className={inp} /></Row>
        <Row label="Loyalty points"><input type="number" value={f.loyalty_points} onChange={set('loyalty_points')} className={inp} /></Row>
        <Row label="Notes" ><textarea rows={2} value={f.notes} onChange={set('notes')} className={inp} /></Row>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="text-sm px-3 py-2 rounded bg-slate-700 hover:bg-slate-600">Cancel</button>
          <button className="text-sm px-4 py-2 rounded bg-amber-500 text-slate-900 font-semibold hover:bg-amber-400">Save</button>
        </div>
      </form>
    </Modal>
  );
}

function PointsAdjuster({ customer, onClose, onSaved }) {
  const [change, setChange] = useState('');
  const [reason, setReason] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    const pts = parseInt(change, 10);
    if (isNaN(pts) || pts === 0) { alert('Enter a non-zero integer.'); return; }
    try {
      await api.post(`/api/customers/${customer.id}/adjust-points`, {
        points_change: pts,
        reason: reason.trim() || 'Manual adjustment',
      });
      onSaved();
    } catch (err) { alert(err.message); }
  };
  return (
    <Modal title={`Adjust points — ${customer.name}`} onClose={onClose}>
      <p className="text-sm text-slate-400 mb-3">
        Current balance: <span className="text-amber-300 font-semibold">{customer.loyalty_points}</span> pts
      </p>
      <form onSubmit={submit} className="space-y-3">
        <Row label="Points change (negative to deduct)">
          <input type="number" required value={change} onChange={(e) => setChange(e.target.value)} className={inp} placeholder="e.g. +50 or -20" />
        </Row>
        <Row label="Reason">
          <input value={reason} onChange={(e) => setReason(e.target.value)} className={inp} placeholder="Manual adjustment" />
        </Row>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="text-sm px-3 py-2 rounded bg-slate-700 hover:bg-slate-600">Cancel</button>
          <button className="text-sm px-4 py-2 rounded bg-amber-500 text-slate-900 font-semibold hover:bg-amber-400">Apply</button>
        </div>
      </form>
    </Modal>
  );
}

// shared small helpers
const inp = 'w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-sm';
function Row({ label, children }) {
  return (
    <label className="block">
      <span className="block text-xs uppercase tracking-widest text-slate-400 mb-1">{label}</span>
      {children}
    </label>
  );
}
export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-30 p-4" onClick={onClose}>
      <div className={`bg-slate-800 border border-slate-700 rounded-xl ${wide ? 'max-w-2xl' : 'max-w-md'} w-full p-5`} onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}
