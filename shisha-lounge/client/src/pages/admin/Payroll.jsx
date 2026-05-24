// Payroll management page — generate, view, and mark-as-paid.

import { useEffect, useState, useCallback } from 'react';
import { api } from '../../api/client';

function money(cents) {
  return `$${((cents || 0) / 100).toFixed(2)}`;
}

function hrs(seconds) {
  const h = Math.floor((seconds || 0) / 3600);
  const m = Math.round(((seconds || 0) % 3600) / 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

const today = new Date().toISOString().slice(0, 10);
const firstOfMonth = today.slice(0, 8) + '01';

export default function Payroll() {
  const [periods,     setPeriods]     = useState([]);
  const [rows,        setRows]        = useState([]);
  const [loading,     setLoading]     = useState(false);
  const [generating,  setGenerating]  = useState(false);
  const [error,       setError]       = useState(null);
  const [start,       setStart]       = useState(firstOfMonth);
  const [end,         setEnd]         = useState(today);
  const [selectedPeriod, setSelectedPeriod] = useState('');

  // Load existing periods for the dropdown.
  const loadPeriods = useCallback(async () => {
    try {
      const data = await api.get('/api/payroll/periods');
      setPeriods(data);
    } catch { /* non-fatal */ }
  }, []);

  // Load payroll rows for a given period.
  const loadRows = useCallback(async (ps, pe) => {
    if (!ps || !pe) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.get(`/api/payroll?period_start=${ps}&period_end=${pe}`);
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadPeriods(); }, [loadPeriods]);

  // When the period dropdown changes, populate the date inputs and load rows.
  const handlePeriodSelect = (val) => {
    setSelectedPeriod(val);
    if (val) {
      const [ps, pe] = val.split('|');
      setStart(ps);
      setEnd(pe);
      loadRows(ps, pe);
    } else {
      setRows([]);
    }
  };

  const handleGenerate = async () => {
    if (!start || !end) return;
    setGenerating(true);
    setError(null);
    try {
      const result = await api.post('/api/payroll/generate', { period_start: start, period_end: end });
      await loadPeriods();
      setRows(result.rows || []);
      setSelectedPeriod(`${start}|${end}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const markPaid = async (id) => {
    try {
      await api.put(`/api/payroll/${id}`, { status: 'paid' });
      setRows((prev) => prev.map((r) => r.id === id ? { ...r, status: 'paid', paid_at: new Date().toISOString() } : r));
    } catch (err) {
      alert(err.message);
    }
  };

  const totalGross = rows.reduce((s, r) => s + Number(r.gross_pay_cents || 0), 0);
  const draftCount = rows.filter((r) => r.status === 'draft').length;
  const paidCount  = rows.filter((r) => r.status === 'paid').length;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Payroll</h1>

      {/* Controls */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-xs uppercase tracking-widest text-slate-400 mb-1">Period start</label>
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-widest text-slate-400 mb-1">Period end</label>
            <input type="date" value={end} onChange={(e) => setEnd(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm" />
          </div>
          <button
            onClick={handleGenerate}
            disabled={generating || !start || !end}
            className="px-4 py-2 rounded bg-amber-500 text-slate-900 font-semibold hover:bg-amber-400 disabled:opacity-50 text-sm"
          >
            {generating ? 'Generating…' : '⚡ Generate Payroll'}
          </button>

          <div className="ml-auto">
            <label className="block text-xs uppercase tracking-widest text-slate-400 mb-1">View existing period</label>
            <select
              value={selectedPeriod}
              onChange={(e) => handlePeriodSelect(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm min-w-[220px]"
            >
              <option value="">— select a period —</option>
              {periods.map((p) => {
                const key = `${p.pay_period_start.slice(0,10)}|${p.pay_period_end.slice(0,10)}`;
                return (
                  <option key={key} value={key}>
                    {p.pay_period_start.slice(0,10)} → {p.pay_period_end.slice(0,10)}
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {error && (
          <div className="text-rose-200 bg-rose-900/40 border border-rose-700/50 rounded px-3 py-2 text-sm">{error}</div>
        )}
      </div>

      {/* Summary chips */}
      {rows.length > 0 && (
        <div className="flex flex-wrap gap-3">
          <Chip label="Total employees" value={rows.length} />
          <Chip label="Draft" value={draftCount} tone="amber" />
          <Chip label="Paid" value={paidCount} tone="green" />
          <Chip label="Total gross pay" value={money(totalGross)} tone="blue" />
        </div>
      )}

      {/* Payroll table */}
      {loading ? (
        <div className="text-slate-400 py-12 text-center">Loading…</div>
      ) : rows.length > 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-700/50">
              <tr>
                <Th>Employee</Th>
                <Th>Pay type</Th>
                <Th>Rate / Salary</Th>
                <Th>Hours worked</Th>
                <Th>Gross pay</Th>
                <Th>Status</Th>
                <Th>Action</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700">
              {rows.map((row) => {
                const isMonthly = row.pay_type === 'monthly';
                const rate = row.salary_amount != null
                  ? `$${Number(row.salary_amount).toFixed(2)}/${isMonthly ? 'mo' : 'hr'}`
                  : row.hourly_rate_cents
                    ? `${money(row.hourly_rate_cents)}/hr`
                    : '—';
                return (
                  <tr key={row.id} className="hover:bg-slate-700/30 transition-colors">
                    <Td>
                      <div className="font-medium">{row.staff_name}</div>
                      <div className="text-xs text-slate-400 capitalize">{row.role?.replace('_', ' ')}</div>
                    </Td>
                    <Td>
                      <span className={`text-xs px-2 py-0.5 rounded-full border ${isMonthly
                        ? 'bg-purple-900/40 border-purple-600/40 text-purple-200'
                        : 'bg-blue-900/40 border-blue-600/40 text-blue-200'}`}>
                        {isMonthly ? 'Monthly' : 'Hourly'}
                      </span>
                    </Td>
                    <Td>{rate}</Td>
                    <Td>{isMonthly ? <span className="text-slate-400 text-xs">n/a</span> : hrs(row.total_seconds)}</Td>
                    <Td><span className="font-semibold text-amber-300">{money(row.gross_pay_cents)}</span></Td>
                    <Td>
                      <StatusPill status={row.status} />
                      {row.paid_at && (
                        <div className="text-[10px] text-slate-500 mt-0.5">{new Date(row.paid_at).toLocaleDateString()}</div>
                      )}
                    </Td>
                    <Td>
                      {row.status === 'draft' && (
                        <button
                          onClick={() => markPaid(row.id)}
                          className="text-xs px-3 py-1.5 rounded bg-emerald-700/60 hover:bg-emerald-600 text-emerald-100 border border-emerald-600/40"
                        >
                          Mark paid
                        </button>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-slate-700/30 border-t border-slate-600">
              <tr>
                <Td colSpan={4}><span className="font-semibold text-slate-300">Total</span></Td>
                <Td><span className="font-bold text-amber-300 text-base">{money(totalGross)}</span></Td>
                <Td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-10 text-center text-slate-400">
          Select a period and click <strong className="text-amber-400">Generate Payroll</strong> to create draft entries for all active employees.
        </div>
      )}
    </div>
  );
}

function Chip({ label, value, tone = 'default' }) {
  const tones = {
    default: 'bg-slate-700 border-slate-600 text-slate-200',
    amber:   'bg-amber-900/40 border-amber-600/40 text-amber-200',
    green:   'bg-emerald-900/40 border-emerald-600/40 text-emerald-200',
    blue:    'bg-blue-900/40 border-blue-600/40 text-blue-200',
  };
  return (
    <div className={`border rounded-lg px-4 py-2 text-sm ${tones[tone]}`}>
      <div className="text-xs opacity-70 mb-0.5">{label}</div>
      <div className="font-bold">{value}</div>
    </div>
  );
}

function StatusPill({ status }) {
  const tone =
    status === 'paid'      ? 'bg-emerald-700/40 border-emerald-500/40 text-emerald-200' :
    status === 'cancelled' ? 'bg-slate-700/60 border-slate-600 text-slate-400' :
                              'bg-amber-700/40 border-amber-500/40 text-amber-200';
  return (
    <span className={`text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full border ${tone}`}>
      {status}
    </span>
  );
}

function Th({ children }) {
  return <th className="px-4 py-3 text-left text-xs uppercase tracking-wider text-slate-400">{children}</th>;
}
function Td({ children, colSpan }) {
  return <td className="px-4 py-3 text-sm" colSpan={colSpan}>{children}</td>;
}
