import { useEffect, useState } from 'react';
import HookahIcon from '../components/HookahIcon.jsx';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../api/client';

function WifiCard() {
  const [ssid, setSsid]         = useState('');
  const [password, setPassword] = useState('');
  const [copied, setCopied]     = useState('');

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((s) => { setSsid(s.wifi_ssid || ''); setPassword(s.wifi_password || ''); })
      .catch(() => {});
  }, []);

  const copy = async (text, label) => {
    try { await navigator.clipboard.writeText(text); }
    catch { /* fallback: show the value */ }
    setCopied(label);
    setTimeout(() => setCopied(''), 2000);
  };

  if (!ssid && !password) return null;

  const wifiData = `WIFI:S:${encodeURIComponent(ssid)};T:WPA;P:${encodeURIComponent(password)};;`;
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(wifiData)}`;

  return (
    <div className="mt-6 bg-slate-800/60 border border-slate-700 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-base">📶</span>
        <span className="text-sm font-medium text-amber-400">Wi-Fi</span>
      </div>
      <div className="flex items-start gap-4">
        <div className="bg-white p-1.5 rounded-lg shrink-0">
          <img src={qrSrc} alt="Wi-Fi QR" width={80} height={80} />
        </div>
        <div className="flex-1 space-y-2 text-sm">
          <div>
            <div className="text-xs text-slate-400 mb-0.5">Network</div>
            <button onClick={() => copy(ssid, 'ssid')}
              className="font-medium text-slate-100 hover:text-amber-300 transition-colors">
              {ssid} {copied === 'ssid' ? '✓' : ''}
            </button>
          </div>
          <div>
            <div className="text-xs text-slate-400 mb-0.5">Password</div>
            <button onClick={() => copy(password, 'pass')}
              className="font-medium text-slate-100 hover:text-amber-300 transition-colors">
              {password} {copied === 'pass' ? '✓' : ''}
            </button>
          </div>
          <div className="text-xs text-slate-500">Tap to copy · Or scan QR to auto-connect</div>
        </div>
      </div>
    </div>
  );
}

export default function Login() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/staff/tables';

  const [activeStaff, setActiveStaff] = useState([]);
  const [staffId, setStaffId]         = useState('');
  const [pin, setPin]                 = useState('');
  const [error, setError]             = useState(null);
  const [busy, setBusy]               = useState(false);

  // If already signed in, bounce away from /login.
  useEffect(() => { if (user) navigate(from, { replace: true }); }, [user, from, navigate]);

  useEffect(() => {
    let cancelled = false;
    api.get('/api/staff/active')
      .then((rows) => { if (!cancelled) setActiveStaff(rows); })
      .catch((e) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!staffId) { setError('Choose your name.'); return; }
    if (!/^\d{4,8}$/.test(pin)) { setError('PIN must be 4–8 digits.'); return; }
    setBusy(true);
    try {
      await login(parseInt(staffId, 10), pin);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed.');
      setPin('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-brand-800 rounded-2xl shadow-xl p-6 border border-brand-700">
        <div className="text-center mb-6">
          <div className="flex justify-center"><HookahIcon size={52} /></div>
          <h1 className="text-xl font-semibold mt-2">Bab el Hara</h1>
          <p className="text-sm text-brand-200">Staff sign-in</p>
        </div>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Who's here?</label>
            <select
              value={staffId}
              onChange={(e) => setStaffId(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-brand-900 border border-brand-700 focus:outline-none focus:ring-2 focus:ring-amber-500"
              required
            >
              <option value="">— Select your name —</option>
              {activeStaff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}{s.role === 'manager' ? ' (Manager)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">PIN</label>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={8}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              className="w-full px-3 py-2 rounded-md bg-brand-900 border border-brand-700 tracking-widest text-center text-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              required
            />
          </div>
          {error && (
            <div className="text-sm text-red-300 bg-red-900/40 border border-red-700/50 rounded-md px-3 py-2">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2 rounded-md bg-amber-500 hover:bg-amber-600 text-brand-900 font-semibold disabled:opacity-60"
          >
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <WifiCard />
      </div>
    </div>
  );
}
