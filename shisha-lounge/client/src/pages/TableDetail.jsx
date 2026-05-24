import { useEffect, useState, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api, loungeErrorMessage } from '../api/client';
import { getSocket } from '../api/socket';
import { useAuth } from '../context/AuthContext.jsx';

function money(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

const ITEM_STATUS_STYLES = {
  pending:    'bg-slate-700 text-slate-100',
  preparing:  'bg-amber-600/70 text-amber-50',
  served:     'bg-emerald-700/70 text-emerald-50',
  voided:     'bg-red-900/70 text-red-100 line-through',
};

const NEXT_STATUS = { pending: 'preparing', preparing: 'served' };

export default function TableDetail() {
  const { tableId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [table,       setTable]       = useState(null);
  const [menu,        setMenu]        = useState([]);
  const [order,       setOrder]       = useState(null);
  const [busy,        setBusy]        = useState(false);
  const [error,       setError]       = useState(null);
  const [payMethod,   setPayMethod]   = useState('cash');   // 'cash'|'card'|'loan'
  const [showPayment, setShowPayment] = useState(false);

  // ---- Initial load --------------------------------------------------
  const refresh = useCallback(async () => {
    setError(null);
    try {
      const tables = await api.get('/api/tables');
      const t = tables.find((row) => row.id === Number(tableId));
      if (!t) throw new Error('Table not found');
      setTable(t);

      if (t.open_order_id) {
        const o = await api.get(`/api/orders/${t.open_order_id}`);
        setOrder(o);
      } else {
        setOrder(null);
      }
    } catch (err) {
      setError(err.message);
    }
  }, [tableId]);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    let cancelled = false;
    api.get('/api/menu').then((data) => { if (!cancelled) setMenu(data); }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  // ---- Live updates --------------------------------------------------
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;

    const onOrderUpdated = ({ order: updated }) => {
      if (updated && updated.table_id === Number(tableId)) {
        setOrder(updated);
      }
    };
    const onOrderClosed = ({ tableId: closedTableId }) => {
      if (closedTableId === Number(tableId)) {
        setOrder(null);
        refresh();
      }
    };

    socket.on('orders:updated', onOrderUpdated);
    socket.on('orders:created', onOrderUpdated);
    socket.on('orders:closed',  onOrderClosed);

    return () => {
      socket.off('orders:updated', onOrderUpdated);
      socket.off('orders:created', onOrderUpdated);
      socket.off('orders:closed',  onOrderClosed);
    };
  }, [tableId, refresh]);

  // ---- Actions -------------------------------------------------------
  const openTab = async () => {
    setBusy(true);
    try {
      const created = await api.post('/api/orders', { table_id: Number(tableId) });
      setOrder(created);
    } catch (err) {
      alert(loungeErrorMessage(err));
    } finally { setBusy(false); }
  };

  const addItem = async (menuItemId) => {
    if (!order) return;
    try {
      const updated = await api.post(`/api/orders/${order.id}/items`, {
        menu_item_id: menuItemId, quantity: 1,
      });
      setOrder(updated);
    } catch (err) { alert(loungeErrorMessage(err)); }
  };

  const advanceItem = async (item) => {
    const next = NEXT_STATUS[item.status];
    if (!next) return;
    try {
      const updated = await api.patch(`/api/orders/items/${item.id}`, { status: next });
      setOrder(updated);
    } catch (err) { alert(loungeErrorMessage(err)); }
  };

  const voidItem = async (item) => {
    if (user.role !== 'manager') return alert('Only managers can void items.');
    if (!window.confirm(`Void "${item.name_snapshot}"?`)) return;
    try {
      const updated = await api.patch(`/api/orders/items/${item.id}`, { status: 'voided' });
      setOrder(updated);
    } catch (err) { alert(loungeErrorMessage(err)); }
  };

  const closeTab = async () => {
    if (!order) return;
    setBusy(true);
    try {
      await api.post(`/api/orders/${order.id}/close`, { payment_method: payMethod });
      navigate('/staff/tables');
    } catch (err) {
      alert(loungeErrorMessage(err));
    } finally { setBusy(false); setShowPayment(false); }
  };

  const voidOrder = async () => {
    if (!order) return;
    if (user.role !== 'manager') return alert('Only managers can void an order.');
    if (!window.confirm('Void this entire order? This cannot be undone.')) return;
    setBusy(true);
    try {
      await api.post(`/api/orders/${order.id}/void`);
      navigate('/staff/tables');
    } catch (err) {
      alert(loungeErrorMessage(err));
    } finally { setBusy(false); }
  };

  // ---- Totals --------------------------------------------------------
  const HST_RATE = 13;
  const totals = useMemo(() => {
    if (!order) return { subtotal: 0, hst: 0, cardTotal: 0 };
    const subtotal = order.items
      .filter((i) => i.status !== 'voided')
      .reduce((s, i) => s + i.unit_price_cents * i.quantity, 0);
    const hst = Math.round(subtotal * HST_RATE / 100);
    return { subtotal, hst, cardTotal: subtotal + hst };
  }, [order]);

  const finalTotal = payMethod === 'card' ? totals.cardTotal : totals.subtotal;

  if (error)  return <div className="text-red-300">Error: {error}</div>;
  if (!table) return <div className="text-brand-200">Loading…</div>;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      {/* Order column */}
      <section className="lg:col-span-2">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h1 className="text-xl font-semibold">{table.label}</h1>
            <div className="text-sm text-brand-200 capitalize">{table.status} · {table.seats} seats</div>
          </div>
          <button
            onClick={() => navigate('/staff/tables')}
            className="text-sm px-3 py-1.5 rounded bg-brand-700 hover:bg-brand-600"
          >
            ← Back
          </button>
        </div>

        {!order ? (
          <div className="bg-brand-800 rounded-xl border border-brand-700 p-6 text-center">
            <p className="text-brand-100 mb-4">No open tab for this table.</p>
            <button
              onClick={openTab}
              disabled={busy}
              className="px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-600 text-brand-900 font-semibold disabled:opacity-60"
            >
              Open tab
            </button>
          </div>
        ) : (
          <div className="bg-brand-800 rounded-xl border border-brand-700 overflow-hidden">
            <div className="px-4 py-3 border-b border-brand-700 flex items-center justify-between">
              <div>
                <div className="text-sm text-brand-200">Tab #{order.id}</div>
                <div className="text-xs text-brand-300">Opened by {order.opened_by_name}</div>
              </div>
              <div className="text-xs text-brand-300">
                {new Date(order.opened_at).toLocaleTimeString()}
              </div>
            </div>
            <ul className="divide-y divide-brand-700">
              {order.items.length === 0 && (
                <li className="px-4 py-6 text-center text-brand-300 text-sm">
                  No items yet. Add from the menu →
                </li>
              )}
              {order.items.map((it) => (
                <li key={it.id} className="px-4 py-3 flex items-start gap-3">
                  <div className="flex-1">
                    <div className="font-medium">
                      {it.quantity > 1 ? `${it.quantity}× ` : ''}{it.name_snapshot}
                      {it.is_shisha_snapshot && <span className="ml-2 text-amber-400 text-xs">SHISHA</span>}
                    </div>
                    <div className="text-xs text-brand-300">
                      {money(it.unit_price_cents)} · {money(it.unit_price_cents * it.quantity)} total
                    </div>
                    {it.notes && <div className="text-xs text-brand-200 italic mt-1">"{it.notes}"</div>}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className={`text-[10px] px-2 py-0.5 rounded uppercase tracking-wider ${ITEM_STATUS_STYLES[it.status]}`}>
                      {it.status}
                    </span>
                    {NEXT_STATUS[it.status] && (
                      <button
                        onClick={() => advanceItem(it)}
                        className="text-xs px-2 py-1 rounded bg-brand-700 hover:bg-brand-600"
                      >
                        → {NEXT_STATUS[it.status]}
                      </button>
                    )}
                    {it.status !== 'voided' && user.role === 'manager' && (
                      <button
                        onClick={() => voidItem(it)}
                        className="text-xs px-2 py-1 rounded bg-red-900/60 hover:bg-red-800"
                      >
                        Void
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <div className="px-4 py-3 border-t border-brand-700 bg-brand-900/40">
              {/* Running subtotal — no tax yet */}
              <Row label="Subtotal" value={money(totals.subtotal)} />

              {/* Payment method selector */}
              {!showPayment ? (
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => setShowPayment(true)}
                    disabled={busy || order.items.filter((i) => i.status !== 'voided').length === 0}
                    className="flex-1 py-2 rounded-md bg-amber-500 hover:bg-amber-600 text-brand-900 font-semibold disabled:opacity-50"
                  >
                    Close tab & collect
                  </button>
                  {user.role === 'manager' && (
                    <button
                      onClick={voidOrder}
                      disabled={busy}
                      className="px-3 py-2 rounded-md bg-red-900/60 hover:bg-red-800 text-red-100 text-sm"
                    >
                      Void
                    </button>
                  )}
                </div>
              ) : (
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-brand-200 uppercase tracking-wider mb-2">Select payment method</p>

                  {/* Cash */}
                  <label className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 cursor-pointer transition-colors ${payMethod === 'cash' ? 'border-emerald-500 bg-emerald-900/20' : 'border-brand-600 bg-brand-800 hover:border-brand-500'}`}>
                    <div className="flex items-center gap-2">
                      <input type="radio" name="payMethod" value="cash" checked={payMethod === 'cash'} onChange={() => setPayMethod('cash')} className="accent-emerald-500" />
                      <span className="text-sm font-semibold text-emerald-300">💵 Cash</span>
                      <span className="text-xs text-brand-300">No tax</span>
                    </div>
                    <span className="font-bold text-emerald-300">{money(totals.subtotal)}</span>
                  </label>

                  {/* Card */}
                  <label className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 cursor-pointer transition-colors ${payMethod === 'card' ? 'border-blue-500 bg-blue-900/20' : 'border-brand-600 bg-brand-800 hover:border-brand-500'}`}>
                    <div className="flex items-center gap-2">
                      <input type="radio" name="payMethod" value="card" checked={payMethod === 'card'} onChange={() => setPayMethod('card')} className="accent-blue-500" />
                      <span className="text-sm font-semibold text-blue-300">💳 Card</span>
                      <span className="text-xs text-brand-300">+{HST_RATE}% HST</span>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-blue-300">{money(totals.cardTotal)}</div>
                      <div className="text-[10px] text-brand-400">incl. {money(totals.hst)} HST</div>
                    </div>
                  </label>

                  {/* On Account */}
                  <label className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 cursor-pointer transition-colors ${payMethod === 'loan' ? 'border-orange-500 bg-orange-900/20' : 'border-brand-600 bg-brand-800 hover:border-brand-500'}`}>
                    <div className="flex items-center gap-2">
                      <input type="radio" name="payMethod" value="loan" checked={payMethod === 'loan'} onChange={() => setPayMethod('loan')} className="accent-orange-500" />
                      <span className="text-sm font-semibold text-orange-300">📋 On Account</span>
                      <span className="text-xs text-brand-300">Pays later</span>
                    </div>
                    <span className="font-bold text-orange-300">{money(totals.subtotal)}</span>
                  </label>

                  <div className="flex gap-2 mt-1">
                    <button
                      onClick={() => setShowPayment(false)}
                      className="px-3 py-2 rounded-md bg-brand-700 hover:bg-brand-600 text-brand-100 text-sm"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={closeTab}
                      disabled={busy}
                      className="flex-1 py-2 rounded-md bg-amber-500 hover:bg-amber-600 text-brand-900 font-bold disabled:opacity-50"
                    >
                      {busy ? 'Closing…' : `Confirm — ${money(finalTotal)}`}
                    </button>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-brand-300 mt-2">
                All items must be served (or voided) before closing.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Menu column */}
      <section className="lg:col-span-3">
        <h2 className="text-lg font-semibold mb-3">Menu</h2>
        {!order ? (
          <p className="text-sm text-brand-300">Open a tab to start adding items.</p>
        ) : (
          <div className="space-y-5">
            {menu.map((cat) => (
              <div key={cat.id}>
                <h3 className="text-sm uppercase tracking-wider text-brand-200 mb-2">{cat.name}</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {cat.items.map((it) => (
                    <button
                      key={it.id}
                      onClick={() => addItem(it.id)}
                      className="text-left bg-brand-800 border border-brand-700 hover:border-amber-500 rounded-lg px-3 py-2 transition-colors"
                    >
                      <div className="font-medium text-sm">{it.name}</div>
                      <div className="text-xs text-brand-300 flex justify-between mt-1">
                        <span>{money(it.price_cents)}</span>
                        {it.is_shisha && <span className="text-amber-400">SHISHA</span>}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Row({ label, value, bold }) {
  return (
    <div className={`flex justify-between text-sm ${bold ? 'font-semibold text-base mt-1' : 'text-brand-100'}`}>
      <span>{label}</span><span>{value}</span>
    </div>
  );
}
