// Manager-only: add/edit staff, set PINs, deactivate.

import { useEffect, useState, useCallback } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext.jsx';

export default function StaffAdmin() {
  const { user } = useAuth();
  const [staff, setStaff]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState(null);

  const refresh = useCallback(async () => {
    try {
      const data = await api.get('/api/staff');
      setStaff(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  if (loading) return <div className="text-brand-200">Loading…</div>;
  if (error)   return <div className="text-red-300">Error: {error}</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Staff</h1>
      <section className="bg-brand-800 rounded-xl border border-brand-700 p-4">
        <ul className="divide-y divide-brand-700">
          {staff.map((s) => (
            <StaffRow key={s.id} staff={s} isSelf={s.id === user.id} onChange={refresh} />
          ))}
        </ul>
        <NewStaffForm onCreate={refresh} />
      </section>
    </div>
  );
}

function StaffRow({ staff, isSelf, onChange }) {
  const [name, setName] = useState(staff.name);
  const [role, setRole] = useState(staff.role);
  const [newPin, setNewPin] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const payload = {};
      if (name !== staff.name) payload.name = name;
      if (role !== staff.role) payload.role = role;
      if (newPin) {
        if (!/^\d{4,8}$/.test(newPin)) { alert('PIN must be 4–8 digits'); setBusy(false); return; }
        payload.pin = newPin;
      }
      if (Object.keys(payload).length === 0) { setBusy(false); return; }
      await api.patch(`/api/staff/${staff.id}`, payload);
      setNewPin('');
      onChange();
    } catch (err) { alert(err.message); }
    finally { setBusy(false); }
  };

  const toggleActive = async () => {
    try {
      await api.patch(`/api/staff/${staff.id}`, { is_active: !staff.is_active });
      onChange();
    } catch (err) { alert(err.message); }
  };

  return (
    <li className="py-3 flex flex-wrap gap-2 items-center">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="flex-1 min-w-[8rem] bg-brand-900 border border-brand-700 rounded px-2 py-1"
      />
      <select
        value={role}
        onChange={(e) => setRole(e.target.value)}
        className="bg-brand-900 border border-brand-700 rounded px-2 py-1"
        disabled={isSelf}
        title={isSelf ? "You can't change your own role." : ''}
      >
        <option value="staff">Staff</option>
        <option value="manager">Manager</option>
      </select>
      <input
        type="password"
        placeholder="New PIN (leave blank to keep)"
        inputMode="numeric"
        maxLength={8}
        value={newPin}
        onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
        className="w-48 bg-brand-900 border border-brand-700 rounded px-2 py-1"
      />
      <button onClick={save} disabled={busy} className="text-xs px-2 py-1 rounded bg-brand-700 hover:bg-brand-600 disabled:opacity-50">
        Save
      </button>
      <button
        onClick={toggleActive}
        disabled={isSelf}
        title={isSelf ? "You can't deactivate yourself." : ''}
        className={`text-xs px-2 py-1 rounded ${staff.is_active ? 'bg-red-900/60 hover:bg-red-800' : 'bg-emerald-700 hover:bg-emerald-600'} disabled:opacity-40`}
      >
        {staff.is_active ? 'Deactivate' : 'Reactivate'}
      </button>
    </li>
  );
}

function NewStaffForm({ onCreate }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('staff');
  const [pin, setPin]   = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (!/^\d{4,8}$/.test(pin)) { alert('PIN must be 4–8 digits'); return; }
    setBusy(true);
    try {
      await api.post('/api/staff', { name: name.trim(), role, pin });
      setName(''); setPin(''); setRole('staff');
      onCreate();
    } catch (err) { alert(err.message); }
    finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="mt-4 pt-4 border-t border-brand-700 flex flex-wrap gap-2 items-center">
      <input
        placeholder="New staff name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="flex-1 min-w-[10rem] bg-brand-900 border border-brand-700 rounded px-2 py-1"
      />
      <select
        value={role}
        onChange={(e) => setRole(e.target.value)}
        className="bg-brand-900 border border-brand-700 rounded px-2 py-1"
      >
        <option value="staff">Staff</option>
        <option value="manager">Manager</option>
      </select>
      <input
        type="password"
        placeholder="PIN (4–8 digits)"
        inputMode="numeric"
        maxLength={8}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
        className="w-40 bg-brand-900 border border-brand-700 rounded px-2 py-1"
        required
      />
      <button disabled={busy} className="text-xs px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-600 text-brand-900 font-semibold disabled:opacity-50">
        Add staff
      </button>
    </form>
  );
}
