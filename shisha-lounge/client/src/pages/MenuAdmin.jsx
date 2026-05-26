// Menu Manager — categories, flavor groups, items with availability.

import { useEffect, useState, useCallback } from 'react';
import { api } from '../api/client';

const money = (c) => `$${((c || 0) / 100).toFixed(2)}`;

const AVAIL_CFG = {
  in_stock:    { label: 'In Stock',     color: '#22c55e', bg: 'rgba(34,197,94,0.12)'  },
  out_of_stock:{ label: 'Out of Stock', color: '#ef4444', bg: 'rgba(239,68,68,0.12)'  },
  coming_soon: { label: 'Coming Soon',  color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' },
};

function AvailBadge({ value }) {
  const cfg = AVAIL_CFG[value] || AVAIL_CFG.in_stock;
  return (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ color: cfg.color, background: cfg.bg }}>
      {cfg.label}
    </span>
  );
}

// ── Shared Modal shell ────────────────────────────────────────────────────────
function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)' }} onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl p-6 space-y-4" style={{ background: '#1a1a1a', border: '1px solid #2a2a2a' }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-stone-100">{title}</h3>
          <button onClick={onClose} className="text-stone-500 hover:text-stone-300 text-xl leading-none">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="block text-xs text-stone-400 mb-1">{label}</label>
      {children}
    </div>
  );
}

const inp = 'w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-sm text-stone-100 focus:outline-none focus:border-amber-500';
const btn = (variant = 'default') => ({
  default:  'px-4 py-2 rounded-lg text-sm font-semibold bg-stone-700 hover:bg-stone-600 text-stone-100',
  primary:  'px-4 py-2 rounded-lg text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-stone-900',
  danger:   'px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-900/40 hover:bg-red-800/60 text-red-300',
  ghost:    'px-3 py-1.5 rounded-lg text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-stone-300',
}[variant]);

// ── Main page ─────────────────────────────────────────────────────────────────
export default function MenuAdmin() {
  const [tab, setTab]             = useState('items');
  const [categories, setCategories] = useState([]);
  const [groups, setGroups]       = useState([]);
  const [items, setItems]         = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);

  const refresh = useCallback(async () => {
    try {
      const [c, g, i] = await Promise.all([
        api.get('/api/menu/categories'),
        api.get('/api/menu/flavor-groups'),
        api.get('/api/menu/items'),
      ]);
      setCategories(c); setGroups(g); setItems(i);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  if (loading) return <div className="text-stone-400 p-6">Loading menu…</div>;
  if (error)   return <div className="text-red-400 p-6">Error: {error}</div>;

  const TABS = [
    { key: 'items',   label: `Items (${items.length})` },
    { key: 'cats',    label: `Categories (${categories.length})` },
    { key: 'groups',  label: `Flavor Groups (${groups.length})` },
  ];

  return (
    <div className="space-y-6 p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-stone-100">Menu Manager</h1>
      </div>

      {/* Tab bar */}
      <div className="flex gap-2 border-b border-stone-800 pb-0">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-semibold rounded-t-lg border-b-2 transition-colors ${
              tab === t.key
                ? 'border-amber-500 text-amber-400'
                : 'border-transparent text-stone-500 hover:text-stone-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'items'  && <ItemsTab  categories={categories} groups={groups} items={items} onRefresh={refresh} />}
      {tab === 'cats'   && <CatsTab   categories={categories} onRefresh={refresh} />}
      {tab === 'groups' && <GroupsTab groups={groups}         onRefresh={refresh} />}
    </div>
  );
}

// ── Items Tab ─────────────────────────────────────────────────────────────────
function ItemsTab({ categories, groups, items, onRefresh }) {
  const [filterCat,  setFilterCat]  = useState('');
  const [filterAvail,setFilterAvail]= useState('');
  const [search,     setSearch]     = useState('');
  const [editItem,   setEditItem]   = useState(null);  // null=closed, {}=new, item=edit
  const [delId,      setDelId]      = useState(null);

  const visible = items.filter((it) => {
    if (filterCat   && String(it.category_id) !== filterCat) return false;
    if (filterAvail && it.availability !== filterAvail)       return false;
    if (search && !it.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const quickAvail = async (item, value) => {
    try { await api.patch(`/api/menu/items/${item.id}`, { availability: value }); onRefresh(); }
    catch (err) { alert(err.message); }
  };

  const doDelete = async () => {
    try { await api.delete(`/api/menu/items/${delId}`); setDelId(null); onRefresh(); }
    catch (err) { alert(err.message); }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap gap-3 items-center">
        <input
          placeholder="Search items…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${inp} w-48`}
        />
        <select value={filterCat} onChange={(e) => setFilterCat(e.target.value)} className={`${inp} w-44`}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={filterAvail} onChange={(e) => setFilterAvail(e.target.value)} className={`${inp} w-44`}>
          <option value="">All statuses</option>
          {Object.entries(AVAIL_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <div className="ml-auto">
          <button className={btn('primary')} onClick={() => setEditItem({})}>+ Add Item</button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-stone-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead style={{ background: '#141414' }}>
            <tr className="text-stone-400 text-xs uppercase tracking-wider">
              <th className="text-left px-4 py-3">Name</th>
              <th className="text-left px-4 py-3">Category</th>
              <th className="text-left px-4 py-3">Group</th>
              <th className="text-right px-4 py-3">Price</th>
              <th className="text-center px-4 py-3">Shisha</th>
              <th className="text-left px-4 py-3">Availability</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-800/60">
            {visible.length === 0 && (
              <tr><td colSpan={7} className="text-center py-8 text-stone-500">No items found</td></tr>
            )}
            {visible.map((it) => (
              <tr key={it.id} className="hover:bg-stone-900/40 transition-colors">
                <td className="px-4 py-3">
                  <div className="font-medium text-stone-100">{it.name}</div>
                  {it.description && <div className="text-xs text-stone-500 truncate max-w-xs mt-0.5">{it.description}</div>}
                </td>
                <td className="px-4 py-3 text-stone-400">
                  {categories.find((c) => c.id === it.category_id)?.name || '—'}
                </td>
                <td className="px-4 py-3 text-stone-400">{it.flavor_group_name || '—'}</td>
                <td className="px-4 py-3 text-right font-semibold text-amber-400">{money(it.price_cents)}</td>
                <td className="px-4 py-3 text-center">{it.is_shisha ? '✓' : ''}</td>
                <td className="px-4 py-3">
                  <select
                    value={it.availability || 'in_stock'}
                    onChange={(e) => quickAvail(it, e.target.value)}
                    className="text-xs rounded-lg px-2 py-1 border border-stone-700 bg-stone-900 text-stone-200 focus:outline-none focus:border-amber-500"
                  >
                    {Object.entries(AVAIL_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <button className={`${btn('ghost')} mr-1`} onClick={() => setEditItem(it)}>Edit</button>
                  <button className={btn('danger')} onClick={() => setDelId(it.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add / Edit modal */}
      {editItem !== null && (
        <ItemModal
          item={editItem}
          categories={categories}
          groups={groups}
          onClose={() => setEditItem(null)}
          onSaved={() => { setEditItem(null); onRefresh(); }}
        />
      )}

      {/* Delete confirm */}
      {delId && (
        <Modal title="Delete item?" onClose={() => setDelId(null)}>
          <p className="text-stone-400 text-sm">This cannot be undone.</p>
          <div className="flex gap-3 justify-end pt-2">
            <button className={btn('default')} onClick={() => setDelId(null)}>Cancel</button>
            <button className={btn('danger')} onClick={doDelete}>Delete</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ItemModal({ item, categories, groups, onClose, onSaved }) {
  const isNew = !item.id;
  const [name,        setName]       = useState(item.name || '');
  const [catId,       setCatId]      = useState(item.category_id || categories[0]?.id || '');
  const [groupId,     setGroupId]    = useState(item.flavor_group_id || '');
  const [price,       setPrice]      = useState(item.price_cents ? (item.price_cents / 100).toFixed(2) : '5.00');
  const [desc,        setDesc]       = useState(item.description || '');
  const [isShisha,    setIsShisha]   = useState(item.is_shisha || false);
  const [avail,       setAvail]      = useState(item.availability || 'in_stock');
  const [imageUrl,    setImageUrl]   = useState(item.image_url || '');
  const [busy,        setBusy]       = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const cents = Math.round(parseFloat(price) * 100);
    if (!name.trim() || !Number.isFinite(cents) || cents < 0) return alert('Check name and price');
    setBusy(true);
    const body = {
      category_id:     Number(catId),
      name:            name.trim(),
      description:     desc.trim() || null,
      price_cents:     cents,
      is_shisha:       isShisha,
      availability:    avail,
      flavor_group_id: groupId ? Number(groupId) : null,
      image_url:       imageUrl.trim() || null,
    };
    try {
      if (isNew) await api.post('/api/menu/items', body);
      else       await api.patch(`/api/menu/items/${item.id}`, body);
      onSaved();
    } catch (err) { alert(err.message); }
    finally { setBusy(false); }
  };

  return (
    <Modal title={isNew ? 'Add Item' : 'Edit Item'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Name *">
          <input value={name} onChange={(e) => setName(e.target.value)} className={inp} required />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category *">
            <select value={catId} onChange={(e) => setCatId(e.target.value)} className={inp}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Flavor Group">
            <select value={groupId} onChange={(e) => setGroupId(e.target.value)} className={inp}>
              <option value="">— None —</option>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price (CAD) *">
            <input type="number" step="0.01" min="0" value={price} onChange={(e) => setPrice(e.target.value)} className={inp} required />
          </Field>
          <Field label="Availability">
            <select value={avail} onChange={(e) => setAvail(e.target.value)} className={inp}>
              {Object.entries(AVAIL_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Description">
          <textarea rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} className={inp} placeholder="Optional description…" />
        </Field>
        <Field label="Image URL (optional)">
          <div className="flex gap-2 items-center">
            <input
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className={inp}
              placeholder="https://example.com/photo.jpg"
            />
            {imageUrl && (
              <img src={imageUrl} alt="preview" className="w-10 h-10 rounded object-cover shrink-0 border border-stone-600" onError={(e) => { e.target.style.display = 'none'; }} />
            )}
          </div>
        </Field>
        <label className="flex items-center gap-2 text-sm text-stone-300 cursor-pointer">
          <input type="checkbox" checked={isShisha} onChange={(e) => setIsShisha(e.target.checked)} className="accent-amber-500" />
          This is a shisha/flavor item
        </label>
        <div className="flex gap-3 justify-end pt-2">
          <button type="button" className={btn('default')} onClick={onClose}>Cancel</button>
          <button type="submit" disabled={busy} className={btn('primary')}>
            {busy ? 'Saving…' : isNew ? 'Add Item' : 'Save Changes'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ── Categories Tab ────────────────────────────────────────────────────────────
function CatsTab({ categories, onRefresh }) {
  const [editCat, setEditCat] = useState(null);
  const [delId,   setDelId]   = useState(null);

  const doDelete = async () => {
    try { await api.delete(`/api/menu/categories/${delId}`); setDelId(null); onRefresh(); }
    catch (err) { alert(err.message); }
  };

  const toggle = async (cat) => {
    try { await api.patch(`/api/menu/categories/${cat.id}`, { is_active: !cat.is_active }); onRefresh(); }
    catch (err) { alert(err.message); }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button className={btn('primary')} onClick={() => setEditCat({})}>+ Add Category</button>
      </div>
      <div className="rounded-xl border border-stone-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead style={{ background: '#141414' }}>
            <tr className="text-stone-400 text-xs uppercase tracking-wider">
              <th className="text-left px-4 py-3">Name</th>
              <th className="text-left px-4 py-3">Description</th>
              <th className="text-center px-4 py-3">Order</th>
              <th className="text-center px-4 py-3">Items</th>
              <th className="text-center px-4 py-3">Active</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-800/60">
            {categories.map((c) => (
              <tr key={c.id} className="hover:bg-stone-900/40 transition-colors">
                <td className="px-4 py-3 font-medium text-stone-100">{c.name}</td>
                <td className="px-4 py-3 text-stone-500 text-xs">{c.description || '—'}</td>
                <td className="px-4 py-3 text-center text-stone-400">{c.sort_order}</td>
                <td className="px-4 py-3 text-center text-stone-400">{c.item_count}</td>
                <td className="px-4 py-3 text-center">
                  <button onClick={() => toggle(c)} className={`text-xs font-semibold px-2 py-0.5 rounded-full ${c.is_active ? 'text-green-400 bg-green-900/30' : 'text-stone-500 bg-stone-800'}`}>
                    {c.is_active ? 'Active' : 'Hidden'}
                  </button>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <button className={`${btn('ghost')} mr-1`} onClick={() => setEditCat(c)}>Edit</button>
                  <button className={btn('danger')} onClick={() => setDelId(c.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editCat !== null && (
        <CatModal cat={editCat} onClose={() => setEditCat(null)} onSaved={() => { setEditCat(null); onRefresh(); }} />
      )}
      {delId && (
        <Modal title="Delete category?" onClose={() => setDelId(null)}>
          <p className="text-stone-400 text-sm">Items in this category will be unlinked.</p>
          <div className="flex gap-3 justify-end pt-2">
            <button className={btn('default')} onClick={() => setDelId(null)}>Cancel</button>
            <button className={btn('danger')} onClick={doDelete}>Delete</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function CatModal({ cat, onClose, onSaved }) {
  const isNew = !cat.id;
  const [name, setName]   = useState(cat.name || '');
  const [desc, setDesc]   = useState(cat.description || '');
  const [order, setOrder] = useState(cat.sort_order ?? 0);
  const [busy, setBusy]   = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    const body = { name: name.trim(), description: desc.trim() || null, sort_order: Number(order) };
    try {
      if (isNew) await api.post('/api/menu/categories', body);
      else       await api.patch(`/api/menu/categories/${cat.id}`, body);
      onSaved();
    } catch (err) { alert(err.message); }
    finally { setBusy(false); }
  };

  return (
    <Modal title={isNew ? 'Add Category' : 'Edit Category'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Name *"><input value={name} onChange={(e) => setName(e.target.value)} className={inp} required /></Field>
        <Field label="Description"><textarea rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} className={inp} /></Field>
        <Field label="Display Order"><input type="number" value={order} onChange={(e) => setOrder(e.target.value)} className={inp} /></Field>
        <div className="flex gap-3 justify-end pt-2">
          <button type="button" className={btn('default')} onClick={onClose}>Cancel</button>
          <button type="submit" disabled={busy} className={btn('primary')}>{busy ? 'Saving…' : isNew ? 'Add' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ── Flavor Groups Tab ─────────────────────────────────────────────────────────
function GroupsTab({ groups, onRefresh }) {
  const [editGroup, setEditGroup] = useState(null);
  const [delId,     setDelId]     = useState(null);

  const doDelete = async () => {
    try { await api.delete(`/api/menu/flavor-groups/${delId}`); setDelId(null); onRefresh(); }
    catch (err) { alert(err.message); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-stone-500 text-sm">Flavor groups let you sub-categorize shisha items (e.g. Classic Flavors, Premium Flavors).</p>
        <button className={btn('primary')} onClick={() => setEditGroup({})}>+ Add Group</button>
      </div>
      <div className="rounded-xl border border-stone-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead style={{ background: '#141414' }}>
            <tr className="text-stone-400 text-xs uppercase tracking-wider">
              <th className="text-left px-4 py-3">Name</th>
              <th className="text-left px-4 py-3">Description</th>
              <th className="text-center px-4 py-3">Order</th>
              <th className="text-center px-4 py-3">Items</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-800/60">
            {groups.map((g) => (
              <tr key={g.id} className="hover:bg-stone-900/40 transition-colors">
                <td className="px-4 py-3 font-medium text-stone-100">{g.name}</td>
                <td className="px-4 py-3 text-stone-500 text-xs">{g.description || '—'}</td>
                <td className="px-4 py-3 text-center text-stone-400">{g.display_order}</td>
                <td className="px-4 py-3 text-center text-stone-400">{g.item_count}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <button className={`${btn('ghost')} mr-1`} onClick={() => setEditGroup(g)}>Edit</button>
                  <button className={btn('danger')} onClick={() => setDelId(g.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editGroup !== null && (
        <GroupModal group={editGroup} onClose={() => setEditGroup(null)} onSaved={() => { setEditGroup(null); onRefresh(); }} />
      )}
      {delId && (
        <Modal title="Delete flavor group?" onClose={() => setDelId(null)}>
          <p className="text-stone-400 text-sm">Items will be unlinked from this group.</p>
          <div className="flex gap-3 justify-end pt-2">
            <button className={btn('default')} onClick={() => setDelId(null)}>Cancel</button>
            <button className={btn('danger')} onClick={doDelete}>Delete</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function GroupModal({ group, onClose, onSaved }) {
  const isNew = !group.id;
  const [name,  setName]  = useState(group.name || '');
  const [desc,  setDesc]  = useState(group.description || '');
  const [order, setOrder] = useState(group.display_order ?? 0);
  const [busy,  setBusy]  = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    const body = { name: name.trim(), description: desc.trim() || null, display_order: Number(order) };
    try {
      if (isNew) await api.post('/api/menu/flavor-groups', body);
      else       await api.patch(`/api/menu/flavor-groups/${group.id}`, body);
      onSaved();
    } catch (err) { alert(err.message); }
    finally { setBusy(false); }
  };

  return (
    <Modal title={isNew ? 'Add Flavor Group' : 'Edit Flavor Group'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Name *"><input value={name} onChange={(e) => setName(e.target.value)} className={inp} required /></Field>
        <Field label="Description"><textarea rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} className={inp} /></Field>
        <Field label="Display Order"><input type="number" value={order} onChange={(e) => setOrder(e.target.value)} className={inp} /></Field>
        <div className="flex gap-3 justify-end pt-2">
          <button type="button" className={btn('default')} onClick={onClose}>Cancel</button>
          <button type="submit" disabled={busy} className={btn('primary')}>{busy ? 'Saving…' : isNew ? 'Add' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}
