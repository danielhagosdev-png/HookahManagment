import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, loungeErrorMessage } from '../api/client';
import { getSocket } from '../api/socket';

function WaiterCallsPanel({ calls, onAck, onComplete }) {
  if (calls.length === 0) return null;
  return (
    <div className="mb-4 bg-amber-900/30 border border-amber-600/60 rounded-xl p-3">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-base animate-pulse">🔔</span>
        <span className="text-sm font-semibold text-amber-300">Waiter Calls ({calls.length})</span>
      </div>
      <div className="space-y-1.5">
        {calls.map((c) => (
          <div key={c.id} className="flex items-center justify-between bg-slate-900/60 rounded-lg px-3 py-2">
            <div>
              <span className="text-sm font-medium">Table {c.table_number}</span>
              {c.message !== 'Service needed' && (
                <span className="text-xs text-slate-400 ml-2">— {c.message}</span>
              )}
              <span className="text-xs text-slate-500 ml-2">{new Date(c.created_at).toLocaleTimeString()}</span>
            </div>
            <div className="flex gap-2">
              {c.status === 'pending' && (
                <button onClick={() => onAck(c.id)}
                  className="text-xs px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-600/40 rounded hover:bg-amber-500/30">
                  Ack
                </button>
              )}
              <button onClick={() => onComplete(c.id)}
                className="text-xs px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-600/40 rounded hover:bg-emerald-500/30">
                Done
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const STATUS_STYLES = {
  available: 'bg-emerald-700/30 border-emerald-500/50 text-emerald-100',
  occupied:  'bg-amber-700/30 border-amber-500/50 text-amber-100',
  reserved:  'bg-sky-700/30 border-sky-500/50 text-sky-100',
  cleaning:  'bg-slate-700/40 border-slate-500/50 text-slate-100',
};

export default function Tables() {
  const navigate = useNavigate();
  const [tables, setTables]   = useState([]);
  const [calls, setCalls]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  const load = useCallback(async () => {
    try {
      const [data, callData] = await Promise.all([
        api.get('/api/tables'),
        api.get('/api/call-waiter?status=pending').catch(() => []),
      ]);
      setTables(data);
      setCalls(callData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Live updates from the server.
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;

    const onTable = ({ table }) => {
      setTables((prev) => {
        const idx = prev.findIndex((t) => t.id === table.id);
        // We don't know open_order_id from the table-only payload; reload
        // that one table's relationship from the server is overkill — just
        // re-fetch the list (cheap).
        if (idx === -1) return [...prev, table];
        return prev.map((t) => (t.id === table.id ? { ...t, ...table } : t));
      });
    };
    const onOrderChange = () => { load(); };

    const onWaiterCall = ({ request }) => {
      setCalls((prev) => {
        const exists = prev.find((c) => c.id === request.id);
        return exists ? prev : [request, ...prev];
      });
    };

    socket.on('tables:updated', onTable);
    socket.on('orders:created', onOrderChange);
    socket.on('orders:closed',  onOrderChange);
    socket.on('waiter_call',    onWaiterCall);

    return () => {
      socket.off('tables:updated', onTable);
      socket.off('orders:created', onOrderChange);
      socket.off('orders:closed',  onOrderChange);
      socket.off('waiter_call',    onWaiterCall);
    };
  }, [load]);

  const ackCall = async (id) => {
    try {
      await api.put(`/api/call-waiter/${id}/acknowledge`);
      setCalls((prev) => prev.map((c) => c.id === id ? { ...c, status: 'acknowledged' } : c));
    } catch (e) { alert(e.message); }
  };

  const completeCall = async (id) => {
    try {
      await api.put(`/api/call-waiter/${id}/complete`);
      setCalls((prev) => prev.filter((c) => c.id !== id));
    } catch (e) { alert(e.message); }
  };

  const markAvailable = async (table) => {
    try {
      await api.patch(`/api/tables/${table.id}/status`, { status: 'available' });
    } catch (err) {
      alert(loungeErrorMessage(err));
    }
  };

  if (loading) return <div className="text-brand-200">Loading tables…</div>;
  if (error)   return <div className="text-red-300">Error: {error}</div>;

  return (
    <div>
      <WaiterCallsPanel calls={calls} onAck={ackCall} onComplete={completeCall} />
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold">Tables</h1>
        <div className="text-sm text-brand-200">
          Tap a table to open or view its tab.
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {tables.map((t) => (
          <button
            key={t.id}
            onClick={() => navigate(`/staff/tables/${t.id}`)}
            className={`text-left rounded-xl border p-4 transition-transform hover:-translate-y-0.5 ${STATUS_STYLES[t.status] || 'bg-brand-800 border-brand-700'}`}
          >
            <div className="flex items-baseline justify-between">
              <div className="text-lg font-semibold">{t.label}</div>
              <div className="text-xs uppercase tracking-wider opacity-80">{t.status}</div>
            </div>
            <div className="text-xs opacity-80 mt-1">{t.seats} seats</div>
            {t.open_order_id ? (
              <div className="text-xs mt-2 font-medium">Open tab #{t.open_order_id}</div>
            ) : t.status === 'cleaning' ? (
              <div
                role="button"
                tabIndex={0}
                onClick={(e) => { e.stopPropagation(); markAvailable(t); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); markAvailable(t); } }}
                className="inline-block mt-2 text-xs px-2 py-1 rounded bg-brand-900/60 hover:bg-brand-900"
              >
                Mark available
              </div>
            ) : (
              <div className="text-xs opacity-60 mt-2">Tap to open tab</div>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
