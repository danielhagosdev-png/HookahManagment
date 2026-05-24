// Public page — no auth required.
// Accessible at /call?table=1 (printed on table as QR).

import { useState } from 'react';
import HookahIcon from '../components/HookahIcon.jsx';
import { useSearchParams } from 'react-router-dom';

export default function CallWaiter() {
  const [params] = useSearchParams();
  const table = params.get('table') || '?';

  const [message, setMessage]   = useState('');
  const [sent, setSent]         = useState(false);
  const [busy, setBusy]         = useState(false);
  const [error, setError]       = useState(null);

  const call = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/call-waiter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ table_number: table, message: message.trim() || 'Service needed' }),
      });
      if (!res.ok) { const j = await res.json(); throw new Error(j.error || 'Failed'); }
      setSent(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="flex justify-center mb-3"><HookahIcon size={64} /></div>
          <h1 className="text-2xl font-bold text-amber-400">Bab el Hara</h1>
          <p className="text-slate-400 text-sm mt-1">Table {table}</p>
        </div>

        {sent ? (
          <div className="bg-emerald-900/40 border border-emerald-700 rounded-2xl p-8 text-center">
            <div className="text-4xl mb-3">✓</div>
            <h2 className="text-xl font-semibold text-emerald-300 mb-2">Your waiter is on the way!</h2>
            <p className="text-slate-400 text-sm">We've notified your server. They'll be with you shortly.</p>
            <button
              onClick={() => { setSent(false); setMessage(''); }}
              className="mt-6 text-sm text-slate-400 hover:text-slate-200 underline"
            >
              Call again
            </button>
          </div>
        ) : (
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 space-y-5">
            <div className="text-center">
              <h2 className="text-xl font-semibold">Need something?</h2>
              <p className="text-slate-400 text-sm mt-1">Tap the button and your waiter will come to you.</p>
            </div>

            <div>
              <label className="block text-sm text-slate-300 mb-1.5">Optional message</label>
              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="e.g. Extra napkins, refill please…"
                maxLength={200}
                className="w-full px-4 py-3 bg-slate-900 border border-slate-600 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            {error && (
              <div className="bg-red-900/40 border border-red-700 rounded-lg px-4 py-2 text-sm text-red-300">
                {error}
              </div>
            )}

            <button
              onClick={call}
              disabled={busy}
              className="w-full py-4 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold text-lg disabled:opacity-60 transition-colors"
            >
              {busy ? 'Calling…' : '🔔 Call Waiter'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
