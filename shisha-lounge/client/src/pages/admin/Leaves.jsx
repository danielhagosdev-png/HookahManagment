import { useEffect, useState, useCallback } from 'react';
import { api } from '../../api/client';
import { Modal } from './Customers.jsx';

const inp = 'w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-sm';

export default function Leaves() {
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState('');
  const [requesting, setRequesting] = useState(false);

  const refresh = useCallback(async () => {
    try { setRows(await api.get(`/api/leaves${filter ? `?status=${filter}` : ''}`)); }
    catch (e) { alert(e.message); }
  }, [filter]);
  useEffect(() => { refresh(); }, [refresh]);

  const review = async (id, action) => {
    try { await api.put(`/api/leaves/${id}/${action}`); await refresh(); }
    catch (e) { alert(e.message); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-2xl font-semibold">Leave requests</h1>
        <div className="flex gap-2">
          <select value={filter} onChange={(e) => setFilter(e.target.value)} className="bg-slate-800 border border-slate-700 rounded px-3 py-1.5 text-sm">
            <option value="">All</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          <button onClick={() => setRequesting(true)} className="text-sm px-4 py-2 rounded bg-amber-500 text-slate-900 font-semibold hover:bg-amber-400">
            + Submit leave
          </button>
        </div>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="text-slate-400 text-left">
            <tr>
              <th className="px-4 py-2">Employee</th><th>Dates</th><th>Reason</th>
              <th>Status</th><th>Reviewer</th><th></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700">
            {rows.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-2 font-medium">{l.staff_name} <span className="text-xs text-slate-400 capitalize">· {l.role}</span></td>
                <td>{new Date(l.start_date).toLocaleDateString()} → {new Date(l.end_date).toLocaleDateString()}</td>
                <td className="text-slate-300">{l.reason || '—'}</td>
                <td className="capitalize text-xs">{l.status}</td>
                <td className="text-xs text-slate-400">{l.reviewed_by_name || '—'}</td>
                <td className="text-right pr-3 whitespace-nowrap">
                  {l.status === 'pending' && (
                    <>
                      <button onClick={() => review(l.id, 'approve')} className="text-xs text-emerald-300 hover:underline mr-3">Approve</button>
                      <button onClick={() => review(l.id, 'reject')}  className="text-xs text-rose-300 hover:underline">Reject</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-slate-400">No leave requests.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {requesting && (
        <RequestForm
          onClose={() => setRequesting(false)}
          onSaved={async () => { setRequesting(false); await refresh(); }}
        />
      )}
    </div>
  );
}

function RequestForm({ onClose, onSaved }) {
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({ start_date: today, end_date: today, reason: '' });
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/api/leaves', { start_date: f.start_date, end_date: f.end_date, reason: f.reason.trim() || undefined });
      onSaved();
    } catch (err) { alert(err.message); }
  };
  return (
    <Modal title="Submit leave request" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <L label="Start"><input required type="date" value={f.start_date} onChange={set('start_date')} className={inp} /></L>
        <L label="End"  ><input required type="date" value={f.end_date}   onChange={set('end_date')}   className={inp} /></L>
        <L label="Reason"><textarea rows={3} value={f.reason} onChange={set('reason')} className={inp} /></L>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="text-sm px-3 py-2 rounded bg-slate-700 hover:bg-slate-600">Cancel</button>
          <button className="text-sm px-4 py-2 rounded bg-amber-500 text-slate-900 font-semibold hover:bg-amber-400">Submit</button>
        </div>
      </form>
    </Modal>
  );
}

function L({ label, children }) {
  return (
    <label className="block">
      <span className="block text-xs uppercase tracking-widest text-slate-400 mb-1">{label}</span>
      {children}
    </label>
  );
}
