// Salary Report — monthly breakdown of payroll by employee.

import { useEffect, useState, useCallback } from 'react';
import { api } from '../../api/client';

function money(cents) {
  return `$${((cents || 0) / 100).toFixed(2)}`;
}

export default function SalaryReport() {
  const currentYear = new Date().getFullYear();
  const [year,    setYear]    = useState(currentYear);
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  const load = useCallback(async (y) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/api/reports/salary?year=${y}`);
      setData(res);
    } catch (err) {
      setError(err.message);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(year); }, [load, year]);

  const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

  return (
    <div className="space-y-5">
      <div className="flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold">Salary Report</h1>
        <div className="flex items-center gap-3">
          <label className="text-xs text-slate-400 uppercase tracking-wider">Year</label>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="bg-slate-800 border border-slate-700 rounded px-3 py-1.5 text-sm"
          >
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {error && (
        <div className="text-rose-200 bg-rose-900/40 border border-rose-700/50 rounded px-3 py-2 text-sm">{error}</div>
      )}

      {loading && <div className="text-slate-400 py-12 text-center">Loading…</div>}

      {!loading && data && (
        <>
          {/* Grand total chip */}
          <div className="flex gap-3 flex-wrap">
            <div className="bg-amber-900/30 border border-amber-600/40 rounded-lg px-5 py-3">
              <div className="text-xs text-amber-300/70 uppercase tracking-wider mb-0.5">Grand total {year}</div>
              <div className="text-2xl font-bold text-amber-300">{money(data.grand_total_cents)}</div>
            </div>
            <div className="bg-slate-800 border border-slate-700 rounded-lg px-5 py-3">
              <div className="text-xs text-slate-400 uppercase tracking-wider mb-0.5">Months with data</div>
              <div className="text-2xl font-bold text-slate-200">{data.months.length}</div>
            </div>
          </div>

          {data.months.length === 0 ? (
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-10 text-center text-slate-400">
              No payroll data for {year}. Generate payroll periods first.
            </div>
          ) : (
            <div className="space-y-6">
              {data.months.map((month) => (
                <div key={month.month} className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
                  {/* Month header */}
                  <div className="px-4 py-3 bg-slate-700/50 flex items-center justify-between">
                    <h2 className="font-semibold text-base">{month.label}</h2>
                    <span className="text-amber-300 font-bold">{money(month.subtotal_cents)}</span>
                  </div>

                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-700">
                        <Th>Employee</Th>
                        <Th>Role</Th>
                        <Th>Pay type</Th>
                        <Th>Rate / Salary</Th>
                        <Th>Hours</Th>
                        <Th>Gross pay</Th>
                        <Th>Status</Th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700/60">
                      {month.employees.map((emp) => {
                        const isMonthly = emp.pay_type === 'monthly';
                        const rate = emp.salary_amount != null
                          ? `$${Number(emp.salary_amount).toFixed(2)}/${isMonthly ? 'mo' : 'hr'}`
                          : '—';
                        return (
                          <tr key={`${month.month}-${emp.staff_id}`} className="hover:bg-slate-700/20">
                            <Td><span className="font-medium">{emp.staff_name}</span></Td>
                            <Td><span className="capitalize text-slate-400">{emp.role?.replace('_', ' ')}</span></Td>
                            <Td>
                              <span className={`text-xs px-2 py-0.5 rounded-full border ${isMonthly
                                ? 'bg-purple-900/40 border-purple-600/40 text-purple-200'
                                : 'bg-blue-900/40 border-blue-600/40 text-blue-200'}`}>
                                {isMonthly ? 'Monthly' : 'Hourly'}
                              </span>
                            </Td>
                            <Td>{rate}</Td>
                            <Td>{isMonthly ? <span className="text-slate-500">—</span> : `${Number(emp.total_hours || 0).toFixed(1)}h`}</Td>
                            <Td><span className="font-semibold text-amber-300">{money(emp.gross_pay_cents)}</span></Td>
                            <Td>
                              <span className={`text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full border ${
                                emp.status === 'paid'
                                  ? 'bg-emerald-700/40 border-emerald-500/40 text-emerald-200'
                                  : 'bg-amber-700/40 border-amber-500/40 text-amber-200'
                              }`}>{emp.status}</span>
                            </Td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="border-t border-slate-600 bg-slate-700/20">
                      <tr>
                        <td colSpan={5} className="px-4 py-2.5 text-sm font-semibold text-slate-300">Month subtotal</td>
                        <td className="px-4 py-2.5 font-bold text-amber-300">{money(month.subtotal_cents)}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ))}

              {/* Grand total row */}
              <div className="bg-slate-800 border border-amber-500/30 rounded-xl px-5 py-4 flex justify-between items-center">
                <span className="font-bold text-slate-200">Grand Total — {year}</span>
                <span className="text-2xl font-bold text-amber-400">{money(data.grand_total_cents)}</span>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Th({ children }) {
  return <th className="px-4 py-2.5 text-left text-xs uppercase tracking-wider text-slate-400">{children}</th>;
}
function Td({ children }) {
  return <td className="px-4 py-3">{children}</td>;
}
