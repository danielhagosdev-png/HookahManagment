// Loyalty & New Customers page
// Tab 1: full searchable/sortable customer loyalty table
// Tab 2: new-customer date-range report

import { useEffect, useState, useCallback, useRef } from 'react';
import { api } from '../../api/client';
import Pagination from '../../components/Pagination.jsx';
import { Modal } from './Customers.jsx';

function money(cents) { return `$${((cents || 0) / 100).toFixed(2)}`; }
function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
function fmtDateShort(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

// ── Sort header helper ────────────────────────────────────────────────────────

function SortTh({ label, col, current, order, onSort, className = '' }) {
  const active = current === col;
  return (
    <th
      className={`px-4 py-3 text-left text-xs uppercase tracking-wider cursor-pointer select-none whitespace-nowrap ${className}`}
      onClick={() => onSort(col)}
    >
      <span className={active ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'}>
        {label}
        <span className="ml-1 inline-block w-3">
          {active ? (order === 'asc' ? '↑' : '↓') : ''}
        </span>
      </span>
    </th>
  );
}

// ── Customer detail modal (points history) ────────────────────────────────────

function CustomerDetailModal({ customer, onClose, onUpdated }) {
  const [history, setHistory] = useState([]);
  const [adjusting, setAdjusting] = useState(false);
  const [change, setChange]   = useState('');
  const [reason, setReason]   = useState('');
  const [busy, setBusy]       = useState(false);

  useEffect(() => {
    api.get(`/api/customers/${customer.id}`)
      .then((d) => setHistory(d.loyalty_transactions || []))
      .catch(() => {});
    // fetch loyalty transactions separately
    api.get(`/api/customer-transactions/${customer.id}`).catch(() => {});
  }, [customer.id]);

  const applyPoints = async (e) => {
    e.preventDefault();
    const pts = parseInt(change, 10);
    if (!pts) return;
    setBusy(true);
    try {
      await api.post(`/api/customers/${customer.id}/adjust-points`, {
        points_change: pts,
        reason: reason.trim() || 'Manual adjustment',
      });
      setChange(''); setReason(''); setAdjusting(false);
      onUpdated();
    } catch (err) { alert(err.message); }
    finally { setBusy(false); }
  };

  return (
    <Modal title={customer.name} onClose={onClose} wide>
      <div className="space-y-4">
        {/* Stats row */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-slate-900 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-amber-400">{customer.loyalty_points}</div>
            <div className="text-xs text-slate-400 mt-1">Points</div>
          </div>
          <div className="bg-slate-900 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-slate-100">{money(customer.total_spent_cents)}</div>
            <div className="text-xs text-slate-400 mt-1">Total Spent</div>
          </div>
          <div className="bg-slate-900 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-slate-100">{customer.visits_count ?? '—'}</div>
            <div className="text-xs text-slate-400 mt-1">Visits</div>
          </div>
        </div>

        {/* Contact */}
        <div className="text-sm space-y-1 text-slate-300">
          {customer.phone && <div>📞 {customer.phone}</div>}
          {customer.email && <div>✉️ {customer.email}</div>}
          <div className="text-slate-500">Joined {fmtDate(customer.created_at)}</div>
        </div>

        {/* Points adjust toggle */}
        <div>
          {!adjusting ? (
            <button
              onClick={() => setAdjusting(true)}
              className="text-xs px-3 py-1.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 hover:bg-amber-500/30"
            >
              ± Adjust Points
            </button>
          ) : (
            <form onSubmit={applyPoints} className="flex gap-2 items-end flex-wrap">
              <div>
                <div className="text-xs text-slate-400 mb-1">Change (+ or −)</div>
                <input
                  type="number" required value={change}
                  onChange={(e) => setChange(e.target.value)}
                  placeholder="e.g. 5 or -2"
                  className="w-28 px-2 py-1.5 bg-slate-900 border border-slate-600 rounded text-sm"
                />
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-1">Reason</div>
                <input
                  value={reason} onChange={(e) => setReason(e.target.value)}
                  placeholder="Manual adjustment"
                  className="w-44 px-2 py-1.5 bg-slate-900 border border-slate-600 rounded text-sm"
                />
              </div>
              <button disabled={busy} className="px-3 py-1.5 rounded bg-amber-500 text-slate-900 font-semibold text-sm disabled:opacity-50">
                {busy ? '…' : 'Apply'}
              </button>
              <button type="button" onClick={() => setAdjusting(false)} className="px-3 py-1.5 rounded bg-slate-700 text-slate-300 text-sm">
                Cancel
              </button>
            </form>
          )}
        </div>
      </div>
    </Modal>
  );
}

// ── Tab 1: All Customers ──────────────────────────────────────────────────────

function AllCustomersTab() {
  const [rows,       setRows]       = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page,       setPage]       = useState(1);
  const [search,     setSearch]     = useState('');
  const [inputVal,   setInputVal]   = useState('');
  const [sortBy,     setSortBy]     = useState('loyalty_points');
  const [sortOrder,  setSortOrder]  = useState('desc');
  const [loading,    setLoading]    = useState(true);
  const [selected,   setSelected]   = useState(null);
  const debounceRef  = useRef(null);

  const load = useCallback(async (pg = 1, s = search, sb = sortBy, so = sortOrder) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: pg, limit: 50, sort_by: sb, sort_order: so });
      if (s) params.set('search', s);
      const res = await api.get(`/api/manager/loyalty?${params}`);
      setRows(res.data || []);
      setPagination(res.pagination);
    } catch (err) { alert(err.message); }
    finally { setLoading(false); }
  }, [search, sortBy, sortOrder]);

  useEffect(() => { load(1, search, sortBy, sortOrder); }, [sortBy, sortOrder]);

  const handleSearch = () => { setSearch(inputVal); setPage(1); load(1, inputVal, sortBy, sortOrder); };

  const handleInputChange = (val) => {
    setInputVal(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearch(val); setPage(1); load(1, val, sortBy, sortOrder);
    }, 400);
  };

  const handleSort = (col) => {
    const newOrder = sortBy === col && sortOrder === 'desc' ? 'asc' : 'desc';
    setSortBy(col); setSortOrder(newOrder); setPage(1);
  };

  const goPage = (pg) => { setPage(pg); load(pg, search, sortBy, sortOrder); };

  const exportCsv = () => {
    const params = new URLSearchParams({ sort_by: sortBy, sort_order: sortOrder });
    if (search) params.set('search', search);
    window.open(`/api/manager/loyalty/export?${params}`, '_blank');
  };

  const sortProps = { current: sortBy, order: sortOrder, onSort: handleSort };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div className="flex gap-2">
          <input
            value={inputVal}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Search name, phone, email…"
            className="w-64 px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-sm"
          />
          <button onClick={handleSearch} className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded text-sm">
            Search
          </button>
        </div>
        <button
          onClick={exportCsv}
          className="flex items-center gap-2 px-4 py-1.5 rounded bg-emerald-700/40 border border-emerald-600/40 text-emerald-300 hover:bg-emerald-700/60 text-sm font-medium"
        >
          ⬇ Export CSV
        </button>
      </div>

      {/* Table */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-700 bg-slate-800/80">
            <tr>
              <SortTh label="Name"        col="name"             {...sortProps} className="pl-4" />
              <SortTh label="Phone"       col="phone"            {...sortProps} />
              <th className="px-4 py-3 text-left text-xs uppercase tracking-wider text-slate-400">Email</th>
              <th className="px-4 py-3 text-left text-xs uppercase tracking-wider text-slate-400">
                PIN
              </th>
              <SortTh label="Points"      col="loyalty_points"   {...sortProps} />
              <SortTh label="Total Spent" col="total_spent_cents" {...sortProps} />
              <SortTh label="Visits"      col="visits_count"     {...sortProps} />
              <SortTh label="Last Visit"  col="last_visit"       {...sortProps} />
              <SortTh label="Joined"      col="created_at"       {...sortProps} />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700">
            {loading ? (
              <tr><td colSpan={9} className="px-4 py-8 text-center text-slate-400">Loading…</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={9} className="px-4 py-8 text-center text-slate-500">No customers found.</td></tr>
            ) : rows.map((c) => (
              <tr
                key={c.id}
                className="hover:bg-slate-700/30 cursor-pointer transition-colors"
                onClick={() => setSelected(c)}
              >
                <td className="px-4 py-2.5 font-medium text-slate-100">{c.name}</td>
                <td className="px-4 py-2.5 text-slate-300 whitespace-nowrap">{c.phone || '—'}</td>
                <td className="px-4 py-2.5 text-slate-400 max-w-[180px] truncate">{c.email || '—'}</td>
                <td className="px-4 py-2.5 text-slate-600 font-mono text-xs">••••</td>
                <td className="px-4 py-2.5">
                  <span className="text-amber-400 font-bold">{c.loyalty_points}</span>
                  <span className="text-slate-500 text-xs ml-1">pts</span>
                </td>
                <td className="px-4 py-2.5 text-slate-300">{money(c.total_spent_cents)}</td>
                <td className="px-4 py-2.5 text-slate-400">{c.visits_count}</td>
                <td className="px-4 py-2.5 text-slate-400 whitespace-nowrap">{fmtDateShort(c.last_visit)}</td>
                <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{fmtDateShort(c.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination && (
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={pagination.limit}
          onPage={goPage}
        />
      )}

      {selected && (
        <CustomerDetailModal
          customer={selected}
          onClose={() => setSelected(null)}
          onUpdated={() => { setSelected(null); load(page, search, sortBy, sortOrder); }}
        />
      )}
    </div>
  );
}

// ── Tab 2: New Customers Report ───────────────────────────────────────────────

function firstOfMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}
function today() {
  return new Date().toISOString().slice(0, 10);
}

function NewCustomersTab() {
  const [start,   setStart]   = useState(firstOfMonth);
  const [end,     setEnd]     = useState(today);
  const [result,  setResult]  = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/api/manager/new-customers-summary')
      .then(setSummary).catch(() => {});
    handleFilter();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleFilter = async () => {
    setLoading(true);
    try {
      const data = await api.get(`/api/manager/new-customers?start_date=${start}&end_date=${end}`);
      setResult(data);
    } catch (err) { alert(err.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="space-y-5">
      {/* Summary badges */}
      {summary && (
        <div className="flex gap-3 flex-wrap">
          <div className="bg-slate-800 border border-slate-700 rounded-xl px-5 py-3 flex items-center gap-4">
            <div>
              <div className="text-2xl font-bold text-amber-400">{summary.today}</div>
              <div className="text-xs text-slate-400">New today</div>
            </div>
            <div className="w-px h-10 bg-slate-700" />
            <div>
              <div className="text-2xl font-bold text-amber-400">{summary.this_month}</div>
              <div className="text-xs text-slate-400">This month</div>
            </div>
          </div>
        </div>
      )}

      {/* Filter bar */}
      <div className="flex flex-wrap gap-3 items-end bg-slate-800 border border-slate-700 rounded-xl p-4">
        <div>
          <div className="text-xs text-slate-400 uppercase tracking-widest mb-1">From</div>
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)}
            className="px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-sm" />
        </div>
        <div>
          <div className="text-xs text-slate-400 uppercase tracking-widest mb-1">To</div>
          <input type="date" value={end} onChange={(e) => setEnd(e.target.value)}
            className="px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-sm" />
        </div>
        <button onClick={handleFilter}
          className="px-4 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-900 font-semibold text-sm">
          Filter
        </button>
      </div>

      {/* Results */}
      {result && (
        <>
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold text-amber-400">{result.count}</span>
            <span className="text-slate-400">new customer{result.count !== 1 ? 's' : ''} joined</span>
            <span className="text-slate-600 text-sm">
              {fmtDate(start)} → {fmtDate(end)}
            </span>
          </div>

          <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
            {loading ? (
              <div className="px-4 py-8 text-center text-slate-400">Loading…</div>
            ) : result.customers.length === 0 ? (
              <div className="px-4 py-8 text-center text-slate-500">No new customers in this range.</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="border-b border-slate-700">
                  <tr className="text-slate-400 text-left text-xs uppercase tracking-wider">
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Date Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700">
                  {result.customers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-700/20">
                      <td className="px-4 py-2.5 font-medium text-slate-100">{c.name}</td>
                      <td className="px-4 py-2.5 text-slate-300">{c.phone || '—'}</td>
                      <td className="px-4 py-2.5 text-slate-400">{c.email || '—'}</td>
                      <td className="px-4 py-2.5 text-slate-400 whitespace-nowrap">
                        {new Date(c.created_at).toLocaleString(undefined, {
                          month: 'short', day: 'numeric', year: 'numeric',
                          hour: '2-digit', minute: '2-digit',
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ── Page root ─────────────────────────────────────────────────────────────────

export default function Loyalty() {
  const [tab, setTab] = useState('customers');

  return (
    <div className="space-y-5">
      <div className="flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold text-amber-400">Loyalty</h1>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 border-b border-slate-700">
        {[
          { key: 'customers', label: 'All Customers' },
          { key: 'new',       label: 'New Customers Report' },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-5 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === key
                ? 'border-amber-500 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'customers' ? <AllCustomersTab /> : <NewCustomersTab />}
    </div>
  );
}
