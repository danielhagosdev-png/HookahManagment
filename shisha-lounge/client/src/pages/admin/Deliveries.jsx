import { useEffect, useState } from 'react';
import { api } from '../../api/client';

const STATUS_COLORS = {
  scheduled: 'bg-sky-900/40 text-sky-300',
  received:  'bg-emerald-900/40 text-emerald-300',
  partial:   'bg-amber-900/40 text-amber-300',
  cancelled: 'bg-slate-700 text-slate-400',
};

const emptyItem = { name: '', quantity: '', unit: 'unit' };

function ItemsEditor({ items, onChange }) {
  const add = () => onChange([...items, { ...emptyItem }]);
  const remove = (i) => onChange(items.filter((_, idx) => idx !== i));
  const update = (i, k, v) => onChange(items.map((it, idx) => idx === i ? { ...it, [k]: v } : it));

  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="flex gap-2 items-center">
          <input placeholder="Item name" value={it.name} onChange={(e) => update(i, 'name', e.target.value)}
            className="flex-1 px-2 py-1.5 bg-slate-900 border border-slate-600 rounded text-sm" />
          <input type="number" placeholder="Qty" value={it.quantity} onChange={(e) => update(i, 'quantity', parseFloat(e.target.value) || '')}
            className="w-20 px-2 py-1.5 bg-slate-900 border border-slate-600 rounded text-sm" />
          <input placeholder="Unit" value={it.unit} onChange={(e) => update(i, 'unit', e.target.value)}
            className="w-20 px-2 py-1.5 bg-slate-900 border border-slate-600 rounded text-sm" />
          <button onClick={() => remove(i)} className="text-red-400 text-xs hover:underline">✕</button>
        </div>
      ))}
      <button onClick={add} className="text-xs text-amber-400 hover:underline">+ Add item</button>
    </div>
  );
}

const emptyForm = { supplier_name: '', expected_date: '', items: [], notes: '', status: 'scheduled', received_date: '' };

export default function Deliveries() {
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [modal, setModal]           = useState(null);
  const [form, setForm]             = useState(emptyForm);
  const [busy, setBusy]             = useState(false);
  const [receiveModal, setReceiveModal] = useState(null);

  const load = async () => {
    try { setDeliveries(await api.get('/api/deliveries')); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const openAdd = () => { setForm({ ...emptyForm, items: [] }); setModal('add'); };
  const openEdit = (d) => {
    setForm({ supplier_name: d.supplier_name || d.supplier_name_fk || '', expected_date: d.expected_date?.split('T')[0] || '',
              items: d.items || [], notes: d.notes || '', status: d.status, received_date: d.received_date?.split('T')[0] || '' });
    setModal(d);
  };

  const save = async () => {
    setBusy(true);
    try {
      const items = form.items.filter((it) => it.name && it.quantity);
      const body = { ...form, items, expected_date: form.expected_date || undefined };
      if (modal === 'add') await api.post('/api/deliveries', body);
      else await api.patch(`/api/deliveries/${modal.id}`, body);
      setModal(null);
      await load();
    } catch (e) { alert(e.message); }
    finally { setBusy(false); }
  };

  const receive = async (d) => {
    setBusy(true);
    try {
      const items = (d.items || []).map((it) => ({ ...it, received: true }));
      await api.patch(`/api/deliveries/${d.id}`, {
        status: 'received', received_date: new Date().toISOString(), items,
      });
      setReceiveModal(null);
      await load();
    } catch (e) { alert(e.message); }
    finally { setBusy(false); }
  };

  if (loading) return <div className="text-slate-400">Loading…</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold text-amber-400">Vendor Deliveries</h1>
        <button onClick={openAdd} className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold rounded-md text-sm">
          + Schedule
        </button>
      </div>

      <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400 text-left">
              <th className="px-4 py-3">Supplier</th>
              <th className="px-4 py-3">Expected</th>
              <th className="px-4 py-3">Items</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Notes</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {deliveries.map((d) => (
              <tr key={d.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                <td className="px-4 py-2.5 font-medium">{d.supplier_name || d.supplier_name_fk || '—'}</td>
                <td className="px-4 py-2.5 text-slate-300">{d.expected_date?.split('T')[0]}</td>
                <td className="px-4 py-2.5 text-slate-400">{(d.items || []).length} items</td>
                <td className="px-4 py-2.5">
                  <span className={`text-xs px-2 py-0.5 rounded ${STATUS_COLORS[d.status]}`}>{d.status}</span>
                </td>
                <td className="px-4 py-2.5 text-slate-400 max-w-xs truncate">{d.notes || '—'}</td>
                <td className="px-4 py-2.5">
                  <div className="flex gap-2">
                    {d.status === 'scheduled' && (
                      <button onClick={() => setReceiveModal(d)} className="text-xs text-emerald-400 hover:underline">Receive</button>
                    )}
                    <button onClick={() => openEdit(d)} className="text-xs text-amber-400 hover:underline">Edit</button>
                  </div>
                </td>
              </tr>
            ))}
            {deliveries.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No deliveries scheduled.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Modal */}
      {modal !== null && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-xl border border-slate-700 p-6 w-full max-w-lg space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold">{modal === 'add' ? 'Schedule Delivery' : 'Edit Delivery'}</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm text-slate-300 mb-1">Supplier</label>
                <input value={form.supplier_name} onChange={(e) => setForm((f) => ({ ...f, supplier_name: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm" />
              </div>
              <div>
                <label className="block text-sm text-slate-300 mb-1">Expected Date</label>
                <input type="date" value={form.expected_date} onChange={(e) => setForm((f) => ({ ...f, expected_date: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-sm text-slate-300 mb-2">Items</label>
              <ItemsEditor items={form.items} onChange={(items) => setForm((f) => ({ ...f, items }))} />
            </div>
            <div>
              <label className="block text-sm text-slate-300 mb-1">Status</label>
              <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm">
                {['scheduled','received','partial','cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-slate-300 mb-1">Notes</label>
              <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                rows={2} className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm resize-none" />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button onClick={() => setModal(null)} className="px-4 py-2 rounded bg-slate-700 hover:bg-slate-600 text-sm">Cancel</button>
              <button onClick={save} disabled={busy}
                className="px-4 py-2 rounded bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold text-sm disabled:opacity-60">
                {busy ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receive Modal */}
      {receiveModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-xl border border-slate-700 p-6 w-full max-w-md space-y-4">
            <h2 className="text-lg font-semibold">Receive Delivery</h2>
            <p className="text-sm text-slate-400">From: <strong>{receiveModal.supplier_name || '—'}</strong></p>
            <div className="space-y-1">
              {(receiveModal.items || []).map((it, i) => (
                <div key={i} className="flex justify-between text-sm bg-slate-900 px-3 py-2 rounded">
                  <span>{it.name}</span>
                  <span className="text-slate-400">{it.quantity} {it.unit || ''}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-400">Marking as received will record the current timestamp.</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setReceiveModal(null)} className="px-4 py-2 rounded bg-slate-700 text-sm">Cancel</button>
              <button onClick={() => receive(receiveModal)} disabled={busy}
                className="px-4 py-2 rounded bg-emerald-600 hover:bg-emerald-700 font-semibold text-sm disabled:opacity-60">
                {busy ? 'Saving…' : 'Confirm Received'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
