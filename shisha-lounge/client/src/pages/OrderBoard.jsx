// Prep board: every open order's pending and preparing items, live.
// Bar staff and hookah staff can filter by "channel".

import { useEffect, useState, useCallback, useMemo } from 'react';
import { api } from '../api/client';
import { getSocket } from '../api/socket';

const FILTERS = [
  { key: 'all',    label: 'All' },
  { key: 'hookah', label: 'Hookah' },
  { key: 'bar',    label: 'Bar / Kitchen' },
];

const NEXT_STATUS = { pending: 'preparing', preparing: 'served' };

function timeAgo(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.floor(ms / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

export default function OrderBoard() {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await api.get('/api/orders/active');
      setOrders(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;
    const reload = () => load();
    socket.on('orders:created', reload);
    socket.on('orders:updated', reload);
    socket.on('orders:closed',  reload);
    return () => {
      socket.off('orders:created', reload);
      socket.off('orders:updated', reload);
      socket.off('orders:closed',  reload);
    };
  }, [load]);

  const advance = async (item) => {
    const next = NEXT_STATUS[item.status];
    if (!next) return;
    try {
      await api.patch(`/api/orders/items/${item.id}`, { status: next });
      // Socket event will refresh.
    } catch (err) { alert(err.message); }
  };

  const visibleOrders = useMemo(() => {
    return orders
      .map((o) => ({
        ...o,
        items: o.items.filter((it) => {
          if (it.status !== 'pending' && it.status !== 'preparing') return false;
          if (filter === 'hookah') return it.is_shisha_snapshot;
          if (filter === 'bar')    return !it.is_shisha_snapshot;
          return true;
        }),
      }))
      .filter((o) => o.items.length > 0);
  }, [orders, filter]);

  if (loading) return <div className="text-brand-200">Loading prep board…</div>;
  if (error)   return <div className="text-red-300">Error: {error}</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold">Prep board</h1>
        <div className="flex gap-1 bg-brand-800 rounded-lg p-1 border border-brand-700">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`px-3 py-1.5 rounded-md text-sm transition-colors ${
                filter === f.key
                  ? 'bg-amber-500 text-brand-900 font-semibold'
                  : 'text-brand-100 hover:bg-brand-700'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
      {visibleOrders.length === 0 ? (
        <div className="text-brand-300 bg-brand-800 rounded-xl border border-brand-700 p-8 text-center">
          Nothing to prep right now. ✨
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {visibleOrders.map((o) => (
            <div key={o.id} className="bg-brand-800 rounded-xl border border-brand-700 overflow-hidden">
              <div className="px-4 py-2 border-b border-brand-700 flex justify-between items-center">
                <div className="font-semibold">{o.table_label}</div>
                <div className="text-xs text-brand-300">{timeAgo(o.opened_at)} · {o.opened_by_name}</div>
              </div>
              <ul className="divide-y divide-brand-700">
                {o.items.map((it) => (
                  <li key={it.id} className="px-4 py-2 flex items-center gap-3">
                    <div className="flex-1">
                      <div className="font-medium">
                        {it.quantity > 1 ? `${it.quantity}× ` : ''}{it.name_snapshot}
                        {it.is_shisha_snapshot && <span className="ml-2 text-amber-400 text-[10px]">SHISHA</span>}
                      </div>
                      {it.notes && <div className="text-xs italic text-brand-200">"{it.notes}"</div>}
                    </div>
                    <button
                      onClick={() => advance(it)}
                      className={`text-xs px-2 py-1 rounded ${
                        it.status === 'pending'
                          ? 'bg-amber-500 hover:bg-amber-600 text-brand-900 font-semibold'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-emerald-50 font-semibold'
                      }`}
                    >
                      {it.status === 'pending' ? 'Start' : 'Mark served'}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
