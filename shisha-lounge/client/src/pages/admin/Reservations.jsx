import { useEffect, useState, useCallback } from 'react';
import { api } from '../../api/client';
import { Modal } from './Customers.jsx';

const inp = 'w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-sm';
const STATUSES = ['confirmed','seated','cancelled','no_show','completed'];

export default function Reservations() {
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate]   = useState(today);
  const [rows, setRows]   = useState([]);
  const [tables, setTables] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [editing, setEditing] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const [r, t, c] = await Promise.all([
        api.get(`/api/reservations?date=${date}`),
        api.get(`/api/tables`),
        api.get(`/api/customers`),
      ]);
      setRows(r); setTables(t); setCustomers(c);
    } catch (e) { alert(e.message); }
  }, [date]);
  useEffect(() => { refresh(); }, [refresh]);

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-2xl font-semibold">Reservations</h1>
        <div className="flex gap-2 items-center">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="bg-slate-800 border border-slate-700 rounded px-3 py-1.5 text-sm" />
          <button onClick={() => setEditing({ reservation_date: date })} className="text-sm px-4 py-2 rounded bg-amber-500 text-slate-900 font-semibold hover:bg-amber-400">
            + Add
          </button>
        </div>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="text-slate-400 text-left">
            <tr>
              <th className="px-4 py-2">Time</th><th>Guest</th><th>Phone</th>
              <th>Table</th><th>Party</th><th>Status</th><th></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2">{r.reservation_time?.slice(0,5)}</td>
                <td>{r.customer_name_resolved || r.customer_name || '—'}</td>
                <td>{r.customer_phone_resolved || r.customer_phone || '—'}</td>
                <td>{r.table_label || '—'}</td>
                <td>{r.party_size}</td>
                <td className="text-xs capitalize">{r.status}</td>
                <td className="text-right pr-3">
                  <button onClick={() => setEditing(r)} className="text-xs text-amber-400 hover:underline">Edit</button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-6 text-slate-400">No reservations for this date.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <ResEditor
          initial={editing}
          tables={tables}
          customers={customers}
          onClose={() => setEditing(null)}
          onSaved={async () => { setEditing(null); await refresh(); }}
        />
      )}
    </div>
  );
}

function ResEditor({ initial, tables, customers, onClose, onSaved }) {
  const [f, setF] = useState({
    customer_id:      initial.customer_id ?? '',
    customer_name:    initial.customer_name || '',
    customer_phone:   initial.customer_phone || '',
    table_id:         initial.table_id ?? '',
    reservation_date: initial.reservation_date ? initial.reservation_date.slice(0,10) : new Date().toISOString().slice(0,10),
    reservation_time: initial.reservation_time ? initial.reservation_time.slice(0,5) : '19:00',
    party_size:       initial.party_size || 2,
    notes:            initial.notes || '',
    status:           initial.status || 'confirmed',
  });
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        customer_id: f.customer_id ? Number(f.customer_id) : null,
        customer_name: f.customer_name.trim() || null,
        customer_phone: f.customer_phone.trim() || null,
        table_id: f.table_id ? Number(f.table_id) : null,
        reservation_date: f.reservation_date,
        reservation_time: f.reservation_time,
        party_size: parseInt(f.party_size, 10),
        notes: f.notes.trim() || null,
        status: f.status,
      };
      if (initial.id) await api.patch(`/api/reservations/${initial.id}`, payload);
      else            await api.post(`/api/reservations`, payload);
      onSaved();
    } catch (err) { alert(err.message); }
  };

  return (
    <Modal title={initial.id ? 'Edit reservation' : 'New reservation'} onClose={onClose} wide>
      <form onSubmit={submit} className="grid grid-cols-2 gap-3">
        <L label="Customer (or leave blank to use Name)">
          <select value={f.customer_id} onChange={set('customer_id')} className={inp}>
            <option value="">— No registered customer —</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>)}
          </select>
        </L>
        <L label="Or guest name"><input value={f.customer_name} onChange={set('customer_name')} className={inp} /></L>
        <L label="Phone (optional)"><input value={f.customer_phone} onChange={set('customer_phone')} className={inp} /></L>
        <L label="Table">
          <select value={f.table_id} onChange={set('table_id')} className={inp}>
            <option value="">— Any —</option>
            {tables.map((t) => <option key={t.id} value={t.id}>{t.label} ({t.seats} seats)</option>)}
          </select>
        </L>
        <L label="Date"><input type="date" value={f.reservation_date} onChange={set('reservation_date')} className={inp} /></L>
        <L label="Time"><input type="time" value={f.reservation_time} onChange={set('reservation_time')} className={inp} /></L>
        <L label="Party size"><input type="number" min={1} value={f.party_size} onChange={set('party_size')} className={inp} /></L>
        <L label="Status">
          <select value={f.status} onChange={set('status')} className={inp}>
            {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_',' ')}</option>)}
          </select>
        </L>
        <L label="Notes" cls="col-span-2"><textarea rows={2} value={f.notes} onChange={set('notes')} className={inp} /></L>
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
