// Employee management — list + per-employee detail panel with photo
// upload, documents list, and field editor.

import { useEffect, useState, useCallback } from 'react';
import { api, ApiError } from '../../api/client';
import { SkeletonTable } from '../../components/Skeleton.jsx';

const ROLES = ['admin', 'manager', 'waiter', 'hookah_master', 'cleaner', 'staff'];
const STATUSES = ['active', 'on_leave', 'terminated'];

function money(cents) { return `$${((cents || 0) / 100).toFixed(2)}`; }

export default function Employees() {
  const [list,      setList]      = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await api.get('/api/staff');
      setList(rows);
      if (selectedId) {
        const d = await api.get(`/api/staff/${selectedId}`);
        setDetail(d);
      }
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, [selectedId]);

  useEffect(() => { refresh(); }, [refresh]);

  const select = async (id) => {
    setSelectedId(id);
    setAdding(false);
    try {
      const d = await api.get(`/api/staff/${id}`);
      setDetail(d);
    } catch (err) { setError(err.message); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold">Employees</h1>
        <button
          onClick={() => { setAdding(true); setSelectedId(null); setDetail(null); }}
          className="text-sm px-4 py-2 rounded bg-amber-500 text-slate-900 font-semibold hover:bg-amber-400"
        >
          + Add employee
        </button>
      </div>

      {error && <Err>{error}</Err>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* List */}
        {loading ? (
          <div className="lg:col-span-1"><SkeletonTable rows={6} cols={2} /></div>
        ) : (
        <div className="lg:col-span-1 bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
          <ul className="divide-y divide-slate-700">
            {list.map((e) => (
              <li
                key={e.id}
                onClick={() => select(e.id)}
                className={`px-4 py-3 cursor-pointer flex items-center gap-3 hover:bg-slate-700/40 ${
                  selectedId === e.id ? 'bg-slate-700/60' : ''
                }`}
              >
                <Avatar url={e.photo_url} name={e.name} />
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{e.name}</div>
                  <div className="text-xs text-slate-400 capitalize">{e.role.replace('_', ' ')}</div>
                </div>
                <StatusPill status={e.employment_status} />
              </li>
            ))}
            {list.length === 0 && (
              <li className="px-4 py-6 text-sm text-slate-400">No employees yet.</li>
            )}
          </ul>
        </div>
        )}

        {/* Detail / Add panel */}
        <div className="lg:col-span-2 space-y-4">
          {adding && <AddForm onSaved={async () => { setAdding(false); await refresh(); }} />}
          {detail && !adding && (
            <DetailPanel
              employee={detail}
              onChange={refresh}
              onTerminated={async () => { setSelectedId(null); setDetail(null); await refresh(); }}
            />
          )}
          {!adding && !detail && (
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center text-slate-400">
              Select an employee to view details, or add a new one.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatusPill({ status }) {
  const tone =
    status === 'active'      ? 'bg-emerald-700/40 border-emerald-500/40 text-emerald-200' :
    status === 'on_leave'    ? 'bg-amber-700/40 border-amber-500/40 text-amber-200' :
                                'bg-slate-700/60 border-slate-600 text-slate-300';
  return (
    <span className={`text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full border ${tone}`}>
      {status?.replace('_', ' ') || '—'}
    </span>
  );
}

function Avatar({ url, name }) {
  if (url) {
    return <img src={url} alt={name} className="w-9 h-9 rounded-full object-cover bg-slate-700" />;
  }
  const initials = (name || '?').split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return (
    <div className="w-9 h-9 rounded-full bg-slate-700 flex items-center justify-center text-xs font-semibold">
      {initials}
    </div>
  );
}

const DAY_NAMES = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

function AddForm({ onSaved }) {
  const [f, setF] = useState({
    name: '', role: 'waiter', pin: '', email: '', phone: '', address: '',
    hire_date: new Date().toISOString().slice(0, 10),
    pay_type: 'hourly',
    salary_amount: '',
    default_day_off: '',
    emergency_contact: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const set = (k) => (e) => setF((prev) => ({ ...prev, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const amt = parseFloat(f.salary_amount);
      const payload = {
        name: f.name.trim(),
        role: f.role,
        pin: f.pin,
        email: f.email.trim() || undefined,
        phone: f.phone.trim() || undefined,
        address: f.address.trim() || undefined,
        hire_date: f.hire_date || undefined,
        pay_type: f.pay_type,
        salary_amount: f.salary_amount ? amt : undefined,
        hourly_rate_cents: f.salary_amount && f.pay_type === 'hourly' ? Math.round(amt * 100) : undefined,
        default_day_off: f.default_day_off !== '' ? Number(f.default_day_off) : undefined,
        emergency_contact: f.emergency_contact.trim() || undefined,
      };
      await api.post('/api/staff', payload);
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Save failed');
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="bg-slate-800 border border-slate-700 rounded-xl p-5 space-y-3">
      <h2 className="text-lg font-semibold">New employee</h2>
      {error && <Err>{error}</Err>}
      <div className="grid grid-cols-2 gap-3">
        <L label="Full name"><input required value={f.name} onChange={set('name')} className={inp} /></L>
        <L label="Role">
          <select value={f.role} onChange={set('role')} className={inp}>
            {ROLES.map((r) => <option key={r} value={r}>{r.replace('_',' ')}</option>)}
          </select>
        </L>
        <L label="PIN (4–8 digits)"><input required value={f.pin} onChange={(e) => setF((p) => ({ ...p, pin: e.target.value.replace(/\D/g, '') }))} maxLength={8} className={inp} /></L>
        <L label="Email"><input type="email" value={f.email} onChange={set('email')} className={inp} /></L>
        <L label="Phone"><input value={f.phone} onChange={set('phone')} className={inp} /></L>
        <L label="Hire date"><input type="date" value={f.hire_date} onChange={set('hire_date')} className={inp} /></L>
        <L label="Pay type">
          <select value={f.pay_type} onChange={set('pay_type')} className={inp}>
            <option value="hourly">Hourly</option>
            <option value="monthly">Monthly (salary)</option>
          </select>
        </L>
        <L label={f.pay_type === 'monthly' ? 'Monthly salary (CAD)' : 'Hourly rate (CAD)'}>
          <input type="number" step="0.01" min="0" required value={f.salary_amount} onChange={set('salary_amount')} className={inp} placeholder="e.g. 18.50" />
        </L>
        <L label="Default day off">
          <select value={f.default_day_off} onChange={set('default_day_off')} className={inp}>
            <option value="">None</option>
            {DAY_NAMES.map((d, i) => <option key={i} value={i}>{d}</option>)}
          </select>
        </L>
        <L label="Emergency contact"><input value={f.emergency_contact} onChange={set('emergency_contact')} className={inp} /></L>
        <L label="Address" cls="col-span-2"><textarea rows={2} value={f.address} onChange={set('address')} className={inp} /></L>
      </div>
      <div className="flex justify-end">
        <button disabled={busy} className="px-4 py-2 rounded bg-amber-500 text-slate-900 font-semibold hover:bg-amber-400 disabled:opacity-50">
          {busy ? 'Saving…' : 'Save employee'}
        </button>
      </div>
    </form>
  );
}

function DetailPanel({ employee, onChange, onTerminated }) {
  const [f, setF] = useState({
    name:              employee.name || '',
    role:              employee.role || 'waiter',
    email:             employee.email || '',
    phone:             employee.phone || '',
    address:           employee.address || '',
    hire_date:         employee.hire_date ? employee.hire_date.slice(0,10) : '',
    pay_type:          employee.pay_type || 'hourly',
    salary_amount:     employee.salary_amount != null ? Number(employee.salary_amount).toFixed(2) : (employee.hourly_rate_cents ? (employee.hourly_rate_cents / 100).toFixed(2) : ''),
    default_day_off:   employee.default_day_off != null ? String(employee.default_day_off) : '',
    emergency_contact: employee.emergency_contact || '',
    employment_status: employee.employment_status || 'active',
    is_active:         !!employee.is_active,
    pin:               '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  // Sync when a different employee is selected.
  useEffect(() => {
    setF({
      name:              employee.name || '',
      role:              employee.role || 'waiter',
      email:             employee.email || '',
      phone:             employee.phone || '',
      address:           employee.address || '',
      hire_date:         employee.hire_date ? employee.hire_date.slice(0,10) : '',
      pay_type:          employee.pay_type || 'hourly',
      salary_amount:     employee.salary_amount != null ? Number(employee.salary_amount).toFixed(2) : (employee.hourly_rate_cents ? (employee.hourly_rate_cents / 100).toFixed(2) : ''),
      default_day_off:   employee.default_day_off != null ? String(employee.default_day_off) : '',
      emergency_contact: employee.emergency_contact || '',
      employment_status: employee.employment_status || 'active',
      is_active:         !!employee.is_active,
      pin:               '',
    });
    setError(null);
  }, [employee.id]);   // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const save = async () => {
    setError(null);
    setBusy(true);
    try {
      const amt = parseFloat(f.salary_amount);
      const payload = {
        name: f.name.trim(),
        role: f.role,
        email: f.email.trim() || null,
        phone: f.phone.trim() || null,
        address: f.address.trim() || null,
        hire_date: f.hire_date || null,
        pay_type: f.pay_type,
        salary_amount: f.salary_amount ? amt : null,
        hourly_rate_cents: f.salary_amount && f.pay_type === 'hourly' ? Math.round(amt * 100) : null,
        default_day_off: f.default_day_off !== '' ? Number(f.default_day_off) : null,
        emergency_contact: f.emergency_contact.trim() || null,
        employment_status: f.employment_status,
        is_active: f.is_active,
      };
      if (f.pin) payload.pin = f.pin;
      await api.patch(`/api/staff/${employee.id}`, payload);
      onChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Save failed');
    } finally { setBusy(false); }
  };

  const terminate = async () => {
    if (!window.confirm(`Terminate ${employee.name}? They will no longer be able to sign in.`)) return;
    try {
      await api.del(`/api/staff/${employee.id}`);
      onTerminated();
    } catch (err) {
      setError(err.message);
    }
  };

  const uploadPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('photo', file);
    try {
      const res = await fetch(`/api/staff/${employee.id}/photo`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionStorage.getItem('shisha.token')}` },
        body: fd,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Upload failed');
      }
      onChange();
    } catch (err) { setError(err.message); }
  };

  const uploadDoc = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const docType = window.prompt('Document type (id_copy, contract, health_cert, other):', 'other');
    if (!docType) return;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('doc_type', docType);
    try {
      const res = await fetch(`/api/staff/${employee.id}/documents`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionStorage.getItem('shisha.token')}` },
        body: fd,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Upload failed');
      }
      onChange();
    } catch (err) { setError(err.message); }
  };

  const deleteDoc = async (docId) => {
    if (!window.confirm('Delete this document?')) return;
    try {
      await api.del(`/api/staff/${employee.id}/documents/${docId}`);
      onChange();
    } catch (err) { setError(err.message); }
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-5">
        <div className="flex items-start gap-4">
          <div>
            <Avatar url={employee.photo_url} name={employee.name} />
            <label className="block mt-2 text-xs text-amber-400 hover:underline cursor-pointer">
              {employee.photo_url ? 'Replace photo' : 'Upload photo'}
              <input type="file" accept="image/*" className="hidden" onChange={uploadPhoto} />
            </label>
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-semibold">{employee.name}</h2>
            <div className="text-sm text-slate-400 capitalize">{employee.role.replace('_',' ')}</div>
            <div className="text-xs text-slate-500 mt-1">
              Hired {employee.hire_date ? new Date(employee.hire_date).toLocaleDateString() : '—'}
              {employee.salary_amount != null
                ? <> · ${Number(employee.salary_amount).toFixed(2)}/{employee.pay_type === 'monthly' ? 'mo' : 'hr'}</>
                : employee.hourly_rate_cents != null
                  ? <> · {money(employee.hourly_rate_cents)}/hr</>
                  : null
              }
              {employee.default_day_off != null && (
                <> · Day off: {DAY_NAMES[employee.default_day_off]}</>
              )}
            </div>
          </div>
          <div className="text-right">
            <StatusPill status={employee.employment_status} />
          </div>
        </div>

        {error && <div className="mt-3"><Err>{error}</Err></div>}

        <div className="grid grid-cols-2 gap-3 mt-5">
          <L label="Full name"><input value={f.name} onChange={set('name')} className={inp} /></L>
          <L label="Role">
            <select value={f.role} onChange={set('role')} className={inp}>
              {ROLES.map((r) => <option key={r} value={r}>{r.replace('_',' ')}</option>)}
            </select>
          </L>
          <L label="Email"><input type="email" value={f.email} onChange={set('email')} className={inp} /></L>
          <L label="Phone"><input value={f.phone} onChange={set('phone')} className={inp} /></L>
          <L label="Hire date"><input type="date" value={f.hire_date} onChange={set('hire_date')} className={inp} /></L>
          <L label="Pay type">
            <select value={f.pay_type} onChange={set('pay_type')} className={inp}>
              <option value="hourly">Hourly</option>
              <option value="monthly">Monthly (salary)</option>
            </select>
          </L>
          <L label={f.pay_type === 'monthly' ? 'Monthly salary (CAD)' : 'Hourly rate (CAD)'}>
            <input type="number" step="0.01" min="0" value={f.salary_amount} onChange={set('salary_amount')} className={inp} placeholder="e.g. 18.50" />
          </L>
          <L label="Default day off">
            <select value={f.default_day_off} onChange={set('default_day_off')} className={inp}>
              <option value="">None</option>
              {DAY_NAMES.map((d, i) => <option key={i} value={i}>{d}</option>)}
            </select>
          </L>
          <L label="Emergency contact"><input value={f.emergency_contact} onChange={set('emergency_contact')} className={inp} /></L>
          <L label="Employment status">
            <select value={f.employment_status} onChange={set('employment_status')} className={inp}>
              {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_',' ')}</option>)}
            </select>
          </L>
          <L label="Address" cls="col-span-2"><textarea rows={2} value={f.address} onChange={set('address')} className={inp} /></L>
          <L label="Reset PIN (optional)"><input value={f.pin} onChange={(e) => setF((p) => ({ ...p, pin: e.target.value.replace(/\D/g, '') }))} maxLength={8} placeholder="Leave blank to keep current" className={inp} /></L>
          <label className="flex items-end gap-2 text-sm">
            <input type="checkbox" checked={f.is_active} onChange={set('is_active')} /> Can sign in
          </label>
        </div>

        <div className="mt-5 flex flex-wrap gap-2 justify-end">
          <button onClick={terminate} className="text-xs px-3 py-2 rounded bg-rose-900/70 hover:bg-rose-800 text-rose-100">
            Terminate
          </button>
          <button onClick={save} disabled={busy} className="text-sm px-4 py-2 rounded bg-amber-500 text-slate-900 font-semibold hover:bg-amber-400 disabled:opacity-50">
            {busy ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>

      {/* Documents */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm uppercase tracking-widest text-slate-400">Documents</h3>
          <label className="text-xs text-amber-400 hover:underline cursor-pointer">
            + Upload document
            <input type="file" className="hidden" onChange={uploadDoc} accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx" />
          </label>
        </div>
        {(!employee.documents || employee.documents.length === 0) ? (
          <div className="text-sm text-slate-400">No documents on file.</div>
        ) : (
          <ul className="divide-y divide-slate-700">
            {employee.documents.map((d) => (
              <li key={d.id} className="py-2 flex items-center justify-between text-sm">
                <div>
                  <a href={d.file_url} target="_blank" rel="noreferrer" className="text-amber-400 hover:underline">
                    {d.original_name || d.file_url.split('/').pop()}
                  </a>
                  <div className="text-xs text-slate-500">
                    {d.doc_type}{d.size_bytes ? ` · ${(d.size_bytes/1024).toFixed(0)} KB` : ''} · {new Date(d.uploaded_at).toLocaleString()}
                  </div>
                </div>
                <button onClick={() => deleteDoc(d.id)} className="text-xs text-rose-300 hover:text-rose-200">Delete</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// ---- shared form atoms ----------------------------------------------------
const inp = 'w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-sm';
function L({ label, children, cls = '' }) {
  return (
    <label className={`block ${cls}`}>
      <span className="block text-xs uppercase tracking-widest text-slate-400 mb-1">{label}</span>
      {children}
    </label>
  );
}
function Err({ children }) {
  return <div className="text-rose-200 bg-rose-900/40 border border-rose-700/50 rounded-md px-3 py-2 text-sm">{children}</div>;
}
