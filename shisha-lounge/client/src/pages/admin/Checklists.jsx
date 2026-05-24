import { useEffect, useState } from 'react';
import { api } from '../../api/client';

export default function Checklists() {
  const [templates, setTemplates] = useState([]);
  const [entries, setEntries]     = useState([]);
  const [loading, setLoading]     = useState(true);
  const [filling, setFilling]     = useState(null);   // template being completed
  const [checks, setChecks]       = useState([]);      // [{item_index, completed, note}]
  const [busy, setBusy]           = useState(false);
  const [editModal, setEditModal] = useState(null);
  const [editForm, setEditForm]   = useState({ name: '', items: [] });

  const today = new Date().toISOString().split('T')[0];

  const load = async () => {
    try {
      const [tpls, ents] = await Promise.all([
        api.get('/api/checklists/templates'),
        api.get(`/api/checklists/entries?date=${today}`),
      ]);
      setTemplates(tpls);
      setEntries(ents);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const startFilling = (tpl) => {
    setFilling(tpl);
    setChecks(tpl.items.map((_, i) => ({ item_index: i, completed: false, note: '' })));
  };

  const submit = async () => {
    setBusy(true);
    try {
      await api.post('/api/checklists/entries', {
        template_id: filling.id,
        shift_date:  today,
        completed_items: checks,
      });
      setFilling(null);
      await load();
    } catch (e) { alert(e.message); }
    finally { setBusy(false); }
  };

  const openEdit = (tpl) => {
    setEditForm({ name: tpl.name, items: tpl.items.map((it) => ({ ...it })) });
    setEditModal(tpl);
  };

  const saveTemplate = async () => {
    setBusy(true);
    try {
      await api.patch(`/api/checklists/templates/${editModal.id}`, editForm);
      setEditModal(null);
      await load();
    } catch (e) { alert(e.message); }
    finally { setBusy(false); }
  };

  const addNewTemplate = async () => {
    const name = prompt('Template name:');
    if (!name) return;
    try {
      await api.post('/api/checklists/templates', { name, items: [{ title: 'First item', required: false }] });
      await load();
    } catch (e) { alert(e.message); }
  };

  if (loading) return <div className="text-slate-400">Loading…</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold text-amber-400">Checklists</h1>
        <button onClick={addNewTemplate} className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold rounded-md text-sm">
          + Template
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {templates.map((tpl) => {
          const todayEntries = entries.filter((e) => e.template_id === tpl.id);
          return (
            <div key={tpl.id} className="bg-slate-800 rounded-xl border border-slate-700 p-4">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-slate-100">{tpl.name}</h3>
                  <div className="text-xs text-slate-400">{tpl.items.length} items</div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => openEdit(tpl)} className="text-xs text-slate-400 hover:text-amber-400">Edit</button>
                  <button onClick={() => startFilling(tpl)}
                    className="text-xs px-3 py-1 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold rounded">
                    Complete
                  </button>
                </div>
              </div>

              <div className="space-y-1 mb-3">
                {tpl.items.slice(0, 5).map((it, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-slate-400">
                    <span className="w-4 h-4 rounded border border-slate-600 shrink-0" />
                    {it.title}
                    {it.required && <span className="text-red-400 text-xs">*</span>}
                  </div>
                ))}
                {tpl.items.length > 5 && (
                  <div className="text-xs text-slate-500">…and {tpl.items.length - 5} more</div>
                )}
              </div>

              {todayEntries.length > 0 && (
                <div className="border-t border-slate-700 pt-2 mt-2">
                  <div className="text-xs text-slate-400">Completed today ({todayEntries.length}×)</div>
                  {todayEntries.slice(0, 3).map((e) => {
                    const done = (e.completed_items || []).filter((c) => c.completed).length;
                    return (
                      <div key={e.id} className="text-xs text-slate-500 mt-1">
                        {e.staff_name || 'Staff'} — {done}/{tpl.items.length} items · {new Date(e.created_at).toLocaleTimeString()}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Fill Modal */}
      {filling && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-xl border border-slate-700 p-6 w-full max-w-md max-h-[90vh] overflow-y-auto space-y-4">
            <h2 className="text-lg font-semibold">{filling.name}</h2>
            <div className="space-y-3">
              {filling.items.map((it, i) => (
                <div key={i} className={`flex items-start gap-3 p-3 rounded-lg border ${checks[i]?.completed ? 'border-emerald-700 bg-emerald-900/20' : 'border-slate-700 bg-slate-900'}`}>
                  <input type="checkbox" checked={checks[i]?.completed || false}
                    onChange={(e) => setChecks((c) => c.map((ch, idx) => idx === i ? { ...ch, completed: e.target.checked } : ch))}
                    className="mt-0.5 w-4 h-4 accent-amber-500" />
                  <div className="flex-1">
                    <div className="text-sm text-slate-200">
                      {it.title}
                      {it.required && <span className="text-red-400 ml-1 text-xs">*required</span>}
                    </div>
                    <input placeholder="Note (optional)" value={checks[i]?.note || ''}
                      onChange={(e) => setChecks((c) => c.map((ch, idx) => idx === i ? { ...ch, note: e.target.value } : ch))}
                      className="mt-1 w-full px-2 py-1 bg-slate-800 border border-slate-600 rounded text-xs" />
                  </div>
                </div>
              ))}
            </div>
            <div className="text-sm text-slate-400">
              {checks.filter((c) => c.completed).length} / {filling.items.length} completed
            </div>
            <div className="flex justify-end gap-3">
              <button onClick={() => setFilling(null)} className="px-4 py-2 rounded bg-slate-700 text-sm">Cancel</button>
              <button onClick={submit} disabled={busy}
                className="px-4 py-2 rounded bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold text-sm disabled:opacity-60">
                {busy ? 'Saving…' : 'Submit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Template Modal */}
      {editModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-xl border border-slate-700 p-6 w-full max-w-md max-h-[90vh] overflow-y-auto space-y-4">
            <h2 className="text-lg font-semibold">Edit Template</h2>
            <div>
              <label className="block text-sm text-slate-300 mb-1">Name</label>
              <input value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm" />
            </div>
            <div>
              <label className="block text-sm text-slate-300 mb-2">Items</label>
              {editForm.items.map((it, i) => (
                <div key={i} className="flex items-center gap-2 mb-2">
                  <input value={it.title}
                    onChange={(e) => setEditForm((f) => ({ ...f, items: f.items.map((x, xi) => xi === i ? { ...x, title: e.target.value } : x) }))}
                    className="flex-1 px-2 py-1.5 bg-slate-900 border border-slate-600 rounded text-sm" />
                  <label className="flex items-center gap-1 text-xs text-slate-400">
                    <input type="checkbox" checked={it.required || false}
                      onChange={(e) => setEditForm((f) => ({ ...f, items: f.items.map((x, xi) => xi === i ? { ...x, required: e.target.checked } : x) }))}
                    /> Req
                  </label>
                  <button onClick={() => setEditForm((f) => ({ ...f, items: f.items.filter((_, xi) => xi !== i) }))}
                    className="text-red-400 text-xs">✕</button>
                </div>
              ))}
              <button onClick={() => setEditForm((f) => ({ ...f, items: [...f.items, { title: '', required: false }] }))}
                className="text-xs text-amber-400 hover:underline">+ Add item</button>
            </div>
            <div className="flex justify-end gap-3">
              <button onClick={() => setEditModal(null)} className="px-4 py-2 rounded bg-slate-700 text-sm">Cancel</button>
              <button onClick={saveTemplate} disabled={busy}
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
