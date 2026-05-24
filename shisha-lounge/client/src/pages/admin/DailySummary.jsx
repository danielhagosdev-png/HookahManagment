// Printable Daily Summary — /admin/daily-summary
// Dark theme for screen; clean white for @media print.

import { useEffect, useState } from 'react';
import { api } from '../../api/client';

function money(cents) { return `$${((cents || 0) / 100).toFixed(2)}`; }
function fmtH(h)      { return h ? `${parseFloat(h).toFixed(1)}h` : '—'; }

const METHOD_LABELS = { cash: '💵 Cash', card: '💳 Card', loan: '📋 On Account', other: 'Other' };

export default function DailySummary() {
  const [date,    setDate]    = useState(new Date().toISOString().slice(0, 10));
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  const load = async (d = date) => {
    setLoading(true); setError(null); setData(null);
    try {
      const res = await api.get(`/api/reports/daily-summary?date=${d}`);
      setData(res);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; color: black !important; }
          .print-section { background: white !important; border-color: #ddd !important; color: black !important; }
          .print-light { color: #333 !important; }
        }
      `}</style>

      <div className="space-y-6 max-w-4xl">
        {/* Controls */}
        <div className="no-print flex flex-wrap items-end gap-3 justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-amber-400">Daily Summary</h1>
            <p className="text-sm text-slate-400 mt-1">End-of-day report — printable &amp; PDF-ready.</p>
          </div>
          <div className="flex gap-2 items-end flex-wrap">
            <div>
              <div className="text-xs text-slate-400 mb-1">Date</div>
              <input
                type="date" value={date} onChange={(e) => setDate(e.target.value)}
                className="px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-sm"
              />
            </div>
            <button onClick={() => load(date)}
              className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-900 font-semibold rounded text-sm">
              Load
            </button>
            {data && (
              <>
                <button onClick={() => window.print()}
                  className="px-4 py-1.5 bg-slate-700 hover:bg-slate-600 rounded text-sm">
                  🖨 Print / PDF
                </button>
              </>
            )}
          </div>
        </div>

        {loading && <div className="text-slate-400 py-8 text-center">Loading…</div>}
        {error   && <div className="text-rose-300 bg-rose-900/30 border border-rose-700/40 rounded px-4 py-3 text-sm">{error}</div>}

        {data && (
          <div className="space-y-6">
            {/* Report header */}
            <div className="print-section bg-slate-800 border border-slate-700 rounded-xl p-6">
              <div className="text-center space-y-1">
                <div className="text-2xl font-black text-amber-400">Cloud 9 Hookah Lounge</div>
                <div className="text-slate-300 font-semibold">Daily Summary Report</div>
                <div className="text-slate-400 text-sm">
                  {new Date(data.date).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                </div>
              </div>
            </div>

            {/* Revenue */}
            <div className="print-section bg-slate-800 border border-slate-700 rounded-xl p-6">
              <h2 className="text-lg font-semibold text-amber-400 mb-4">💰 Revenue</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
                {[
                  { label: 'Total Revenue', val: money(data.total_revenue),  accent: true },
                  { label: 'HST Collected', val: money(data.total_tax)                    },
                  { label: 'Tips Collected', val: money(data.total_tips)                   },
                  { label: 'Sessions',       val: data.sessions_count                      },
                ].map(({ label, val, accent }) => (
                  <div key={label} className="bg-slate-900/60 rounded-lg p-4 text-center">
                    <div className={`text-2xl font-bold ${accent ? 'text-amber-400' : 'text-slate-100'}`}>{val}</div>
                    <div className="text-xs text-slate-400 mt-1">{label}</div>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <div className="text-xs text-slate-400 uppercase tracking-widest mb-2">By payment method</div>
                {data.payment_breakdown.map((m) => (
                  <div key={m.payment_method} className="flex justify-between text-sm py-1 border-b border-slate-700/40">
                    <span className="text-slate-300">{METHOD_LABELS[m.payment_method] || m.payment_method}</span>
                    <span>
                      <span className="text-amber-300 font-semibold">{money(m.total)}</span>
                      <span className="text-slate-500 ml-2">({m.cnt} orders)</span>
                    </span>
                  </div>
                ))}
                {data.payment_breakdown.length === 0 && (
                  <div className="text-slate-500 text-sm">No payments recorded.</div>
                )}
              </div>
            </div>

            {/* Top flavors */}
            {data.top_flavors.length > 0 && (
              <div className="print-section bg-slate-800 border border-slate-700 rounded-xl p-6">
                <h2 className="text-lg font-semibold text-amber-400 mb-4">🫧 Top Shisha Flavors</h2>
                <div className="space-y-2">
                  {data.top_flavors.map((f, i) => (
                    <div key={f.name} className="flex items-center gap-3">
                      <span className="text-slate-600 text-sm w-5 text-right">{i + 1}</span>
                      <div className="flex-1 bg-slate-700/40 rounded-full overflow-hidden h-2">
                        <div
                          className="h-full bg-amber-500 rounded-full"
                          style={{ width: `${Math.round((f.qty_sold / data.top_flavors[0].qty_sold) * 100)}%` }}
                        />
                      </div>
                      <span className="text-slate-200 text-sm font-medium w-36 truncate">{f.name}</span>
                      <span className="text-slate-400 text-sm w-12 text-right">×{f.qty_sold}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Staff hours */}
            <div className="print-section bg-slate-800 border border-slate-700 rounded-xl p-6">
              <h2 className="text-lg font-semibold text-amber-400 mb-4">👥 Staff Hours</h2>
              {data.staff_hours.length === 0 ? (
                <div className="text-slate-500 text-sm">No attendance records for this date.</div>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-slate-400 text-left text-xs uppercase tracking-wider border-b border-slate-700">
                      <th className="pb-2">Name</th>
                      <th className="pb-2">Role</th>
                      <th className="pb-2 text-right">Hours</th>
                      <th className="pb-2 text-right">Est. Pay</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/50">
                    {data.staff_hours.map((s) => (
                      <tr key={s.name}>
                        <td className="py-2 font-medium text-slate-100">{s.name}</td>
                        <td className="py-2 text-slate-400 capitalize">{s.role}</td>
                        <td className="py-2 text-right text-slate-300">{fmtH(s.hours_worked)}</td>
                        <td className="py-2 text-right text-amber-300 font-semibold">
                          {s.gross_pay_cents != null ? money(s.gross_pay_cents) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Customer stats */}
            <div className="print-section bg-slate-800 border border-slate-700 rounded-xl p-6">
              <h2 className="text-lg font-semibold text-amber-400 mb-4">⭐ Customers</h2>
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-slate-900/60 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-emerald-400">{data.new_customers}</div>
                  <div className="text-xs text-slate-400 mt-1">New customers</div>
                </div>
                <div className="bg-slate-900/60 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-slate-100">{data.redemptions?.cnt ?? 0}</div>
                  <div className="text-xs text-slate-400 mt-1">Redemptions</div>
                </div>
                <div className="bg-slate-900/60 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-amber-400">{data.redemptions?.points_total ?? 0}</div>
                  <div className="text-xs text-slate-400 mt-1">Points redeemed</div>
                </div>
              </div>
            </div>

            {/* Complaints */}
            {data.complaints.length > 0 && (
              <div className="print-section bg-rose-900/10 border border-rose-700/30 rounded-xl p-6">
                <h2 className="text-lg font-semibold text-rose-400 mb-4">⚠️ Complaints &amp; Low Ratings</h2>
                <div className="space-y-3">
                  {data.complaints.map((c, i) => (
                    <div key={i} className="bg-slate-900/60 rounded-lg p-4">
                      <div className="flex justify-between mb-1">
                        <span className="font-medium text-slate-200">{c.customer_name}</span>
                        <span className="text-rose-400">{'★'.repeat(c.rating)}{'☆'.repeat(5 - c.rating)}</span>
                      </div>
                      <p className="text-slate-400 text-sm">{c.comment}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="text-center text-xs text-slate-600 pb-4 print-light">
              Generated {new Date().toLocaleString()} · Cloud 9 Hookah Lounge
            </div>
          </div>
        )}
      </div>
    </>
  );
}
