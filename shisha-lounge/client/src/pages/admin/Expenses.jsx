import { useEffect, useState, useCallback } from 'react';
import { api } from '../../api/client';
import { Modal } from './Customers.jsx';

const inp = 'w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-sm';
const CATS = ['rent','utilities','inventory','salary','maintenance','marketing','other'];
function money(c) { return `$${((c||0)/100).toFixed(2)}`; }
function thisMonth() { return new Date().toISOString().slice(0,7); }

export default function Expenses() {
  const [month, setMonth] = useState(thisMonth());
  const [cat, setCat]     = useState('');
  const [rows, setRows]   = useState([]);
  const [editing, setEditing] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (month) qs.set('month', month);
      if (cat)   qs.set('category', cat);
      setRows(await api.get(`/api/expenses?${qs.toString()}`));
    } catch (e) { alert(e.message); }
  }, [month, cat]);
  useEffect(() => { refresh(); }, [refresh]);

  const total = rows.reduce((s, r) => s + (r.amount_cents || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-3 flex-wrap">
        <h1 className="text-2xl font-semibold">Expenses</h1>
        <div className="flex gap-2 items-center">
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="bg-slate-800 border border-slate-700 rounded px-3 py-1.5 text-sm" />
          <select value={cat} onChange={(e) => setCat(e.target.value)} className="bg-slate-800 border border-slate-700 rounded px-3 py-1.5 text-sm">
            <option value="">All categories</option>
            {CATS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button onClick={() => setEditing({})} className="text-sm px-4 py-2 rounded bg-amber-500 text-slate-900 font-semibold hover:bg-amber-400">+ Add</button>
        </div>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="text-slate-400 text-left">
            <tr>
              <th className="px-4 py-2">Date</th><th>Description</th><th>Category</th>
              <th className="text-right">Amount</th><th>Recorded by</th><th></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700">
            {rows.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-2">{new Date(e.expense_date).toLocaleDateString()}</td>
                <td>{e.description}</td>
                <td className="capitalize text-xs">{e.category}</td>
                <td className="text-right font-semibold">{money(e.amount_cents)}</td>
                <td className="text-xs text-slate-400">{e.recorded_by_name || '—'}</td>
                <td className="text-right pr-3">
                  <button onClick={() => setEditing(e)} className="text-xs text-amber-400 hover:underline">Edit</button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-slate-400">No expenses for this filter.</td></tr>
            )}
          </tbody>
          <tfoot className="bg-slate-900 border-t border-slate-700">
            <tr>
              <td colSpan={3} className="px-4 py-2 text-right text-slate-400 text-xs uppercase tracking-widest">Total</td>
              <td className="text-right font-semibold px-2 py-2">{money(total)}</td>
              <td colSpan={2}></td>
            </tr>
          </tfoot>
        </table>
      </div>

      {editing && (
        <ExpenseEditor
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => { setEditing(null); await refresh(); }}
        />
      )}
    </div>
  );
}

function ExpenseEditor({ initial, onClose, onSaved }) {
  const [f, setF] = useState({
    description: initial.description || '',
    amount: initial.amount_cents ? (initial.amount_cents/100).toFixed(2) : '',
    category: initial.category || 'other',
    expense_date: initial.expense_date ? initial.expense_date.slice(0,10) : new Date().toISOString().slice(0,10),
    notes: initial.notes || '',
  });
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        description: f.description.trim(),
        amount_cents: Math.round(parseFloat(f.amount) * 100),
        category: f.category,
        expense_date: f.expense_date,
        notes: f.notes.trim() || null,
      };
      if (!payload.description || !Number.isFinite(payload.amount_cents) || payload.amount_cents < 0) {
        alert('Description and a non-negative amount are required.');
        return;
      }
      if (initial.id) await api.patch(`/api/expenses/${initial.id}`, payload);
      else            await api.post(`/api/expenses`, payload);
      onSaved();
    } catch (err) { alert(err.message); }
  };
  return (
    <Modal title={initial.id ? 'Edit expense' : 'New expense'} onClose={onClose} wide>
      <form onSubmit={submit} className="grid grid-cols-2 gap-3">
        <L label="Description" cls="col-span-2"><input required value={f.description} onChange={set('description')} className={inp} /></L>
        <L label="Amount (CAD)"><input required type="number" step="0.01" value={f.amount} onChange={set('amount')} className={inp} /></L>
        <L label="Category">
          <select value={f.category} onChange={set('category')} className={inp}>
            {CATS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </L>
        <L label="Date"><input type="date" value={f.expense_date} onChange={set('expense_date')} className={inp} /></L>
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
