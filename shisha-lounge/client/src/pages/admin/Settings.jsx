import { useEffect, useState, useCallback } from 'react';
import { api } from '../../api/client';
import NotificationSettings from './NotificationSettings.jsx';

const LOUNGE_KEYS = [
  { key: 'lounge_name',       label: 'Lounge Name' },
  { key: 'lounge_address',    label: 'Address' },
  { key: 'lounge_phone',      label: 'Phone' },
  { key: 'business_hours',    label: 'Business Hours' },
  { key: 'wifi_ssid',         label: 'Wi-Fi SSID' },
  { key: 'wifi_password',     label: 'Wi-Fi Password' },
  { key: 'display_currency',  label: 'Display Currency (e.g. USD)' },
  { key: 'social_instagram',  label: 'Instagram URL' },
  { key: 'social_twitter',    label: 'Twitter / X URL' },
  { key: 'social_facebook',   label: 'Facebook URL' },
];

const RECEIPT_KEYS = [
  { key: 'header',   label: 'Receipt Header' },
  { key: 'footer',   label: 'Receipt Footer' },
  { key: 'tax_id',   label: 'Tax / VAT Number' },
  { key: 'tax_rate', label: 'Tax Rate (%)' },
];

function SettingsSection({ title, keys, values, onSave }) {
  const [draft, setDraft] = useState({});
  const [saving, setSaving] = useState({});
  const [saved, setSaved] = useState({});

  useEffect(() => { setDraft({ ...values }); }, [values]);

  const save = async (key) => {
    setSaving((s) => ({ ...s, [key]: true }));
    try {
      await onSave(key, draft[key] ?? '');
      setSaved((s) => ({ ...s, [key]: true }));
      setTimeout(() => setSaved((s) => ({ ...s, [key]: false })), 2000);
    } catch (e) {
      alert(e.message);
    } finally {
      setSaving((s) => ({ ...s, [key]: false }));
    }
  };

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 p-6">
      <h2 className="text-lg font-semibold text-amber-400 mb-4">{title}</h2>
      <div className="space-y-4">
        {keys.map(({ key, label }) => (
          <div key={key}>
            <label className="block text-sm text-slate-300 mb-1">{label}</label>
            <div className="flex gap-2">
              <input
                value={draft[key] ?? ''}
                onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                className="flex-1 px-3 py-2 bg-slate-900 border border-slate-600 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <button
                onClick={() => save(key)}
                disabled={saving[key]}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold rounded-md text-sm disabled:opacity-60"
              >
                {saved[key] ? '✓ Saved' : saving[key] ? '…' : 'Save'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TableQRSection() {
  const [tableNum, setTableNum] = useState('1');
  const [baseUrl, setBaseUrl] = useState(window.location.origin);

  const menuUrl = `${baseUrl}/menu?table=${tableNum}`;
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(menuUrl)}`;

  const print = () => {
    const w = window.open('', '_blank');
    w.document.write(`
      <html><head><title>Table ${tableNum} QR</title></head>
      <body style="text-align:center;font-family:sans-serif;padding:40px">
        <h2>Table ${tableNum}</h2>
        <p>Scan to view our menu</p>
        <img src="${qrSrc}" width="200" height="200" />
        <p style="font-size:12px;color:#666">${menuUrl}</p>
        <script>window.onload=()=>window.print()</script>
      </body></html>
    `);
    w.document.close();
  };

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 p-6">
      <h2 className="text-lg font-semibold text-amber-400 mb-4">Table QR Code Generator</h2>
      <div className="flex flex-wrap gap-4 items-end mb-4">
        <div>
          <label className="block text-sm text-slate-300 mb-1">Table Number / Label</label>
          <input
            value={tableNum}
            onChange={(e) => setTableNum(e.target.value)}
            className="px-3 py-2 bg-slate-900 border border-slate-600 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 w-32"
          />
        </div>
        <div>
          <label className="block text-sm text-slate-300 mb-1">Base URL</label>
          <input
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            className="px-3 py-2 bg-slate-900 border border-slate-600 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 w-64"
          />
        </div>
      </div>
      <div className="flex items-start gap-6">
        <div className="bg-white p-3 rounded-xl">
          <img src={qrSrc} alt={`QR for table ${tableNum}`} width={160} height={160} />
        </div>
        <div className="flex flex-col gap-3">
          <div className="text-sm text-slate-400 break-all">{menuUrl}</div>
          <button
            onClick={print}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold rounded-md text-sm w-fit"
          >
            🖨 Print QR
          </button>
        </div>
      </div>
    </div>
  );
}

function BackupSection() {
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState([]);
  const [loaded, setLoaded] = useState(false);

  const loadFiles = async () => {
    try {
      const data = await api.get('/api/admin/');
      setFiles(data);
      setLoaded(true);
    } catch { /* pg_dump might not be installed */ }
  };

  useEffect(() => { loadFiles(); }, []);

  const triggerBackup = async () => {
    setBusy(true);
    try {
      const token = sessionStorage.getItem('token');
      const res = await fetch('/api/admin/', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) { const j = await res.json(); throw new Error(j.error || 'Backup failed'); }
      const blob = await res.blob();
      const cd = res.headers.get('content-disposition') || '';
      const name = (cd.match(/filename="?([^"]+)"?/) || [])[1] || 'backup.sql';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name; a.click();
      URL.revokeObjectURL(url);
      await loadFiles();
    } catch (e) {
      alert(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 p-6">
      <h2 className="text-lg font-semibold text-amber-400 mb-4">Database Backup</h2>
      <p className="text-sm text-slate-400 mb-4">
        Downloads a full SQL dump of the database. Requires <code className="bg-slate-700 px-1 rounded">pg_dump</code> to be installed and in PATH.
        Automated daily backups run at 03:00.
      </p>
      <button
        onClick={triggerBackup}
        disabled={busy}
        className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold rounded-md text-sm disabled:opacity-60"
      >
        {busy ? 'Creating backup…' : '⬇ Download Backup Now'}
      </button>
      {loaded && files.length > 0 && (
        <div className="mt-4">
          <div className="text-sm text-slate-400 mb-2">Recent backups ({files.length})</div>
          <div className="space-y-1">
            {files.slice(0, 5).map((f) => (
              <div key={f.filename} className="flex justify-between text-xs text-slate-400 bg-slate-900 px-3 py-1.5 rounded">
                <span>{f.filename}</span>
                <span>{(f.size_bytes / 1024).toFixed(1)} KB</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Loyalty Settings ──────────────────────────────────────────────────────────

const DEFAULT_BRACKETS = [
  { min: 0,   max: 19.99, points: 0 },
  { min: 20,  max: 39.99, points: 1 },
  { min: 40,  max: 59.99, points: 2 },
  { min: 60,  max: 79.99, points: 3 },
  { min: 80,  max: 99.99, points: 4 },
  { min: 100, max: null,  points: 5, overflow_per_20: 1 },
];

function LoyaltySettingsSection() {
  const [brackets,    setBrackets]    = useState(DEFAULT_BRACKETS);
  const [pointsReq,   setPointsReq]   = useState(20);
  const [itemId,      setItemId]      = useState('');
  const [loading,     setLoading]     = useState(true);
  const [saving,      setSaving]      = useState(false);
  const [saved,       setSaved]       = useState(false);
  const [error,       setError]       = useState(null);

  const load = useCallback(async () => {
    try {
      const d = await api.get('/api/manager/loyalty-settings');
      setBrackets(d.points_brackets || DEFAULT_BRACKETS);
      setPointsReq(d.points_for_free_hookah ?? 20);
      setItemId(d.free_hookah_item_id ?? '');
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const updateBracket = (i, field, raw) => {
    const val = field === 'overflow_per_20' || field === 'points'
      ? parseInt(raw, 10) || 0
      : raw === '' ? null : parseFloat(raw);
    setBrackets((prev) => prev.map((b, idx) => idx === i ? { ...b, [field]: val } : b));
  };

  const addRow = () => setBrackets((prev) => [
    ...prev, { min: 0, max: null, points: 0 },
  ]);

  const removeRow = (i) => setBrackets((prev) => prev.filter((_, idx) => idx !== i));

  const save = async () => {
    setSaving(true); setError(null);
    try {
      await api.put('/api/manager/loyalty-settings', {
        points_brackets:        brackets,
        points_for_free_hookah: parseInt(pointsReq, 10) || 20,
        free_hookah_item_id:    itemId ? parseInt(itemId, 10) : null,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  };

  const reset = () => { setBrackets(DEFAULT_BRACKETS); setPointsReq(20); setItemId(''); };

  if (loading) return null;

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-amber-400">Loyalty Points</h2>
        <button onClick={reset} className="text-xs text-slate-400 hover:text-slate-200 underline">Reset to default</button>
      </div>

      {error && <div className="text-rose-300 bg-rose-900/30 border border-rose-700/40 rounded px-3 py-2 text-sm">{error}</div>}

      {/* Points brackets table */}
      <div>
        <p className="text-xs text-slate-400 mb-2 uppercase tracking-widest">Points earned by bill amount</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-400 text-left text-xs uppercase tracking-wider">
                <th className="pb-2 pr-3">Min ($)</th>
                <th className="pb-2 pr-3">Max ($)</th>
                <th className="pb-2 pr-3">Points</th>
                <th className="pb-2 pr-3">+1 pt / $20 over min</th>
                <th className="pb-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700">
              {brackets.map((b, i) => (
                <tr key={i}>
                  <td className="py-1.5 pr-3">
                    <input type="number" min="0" step="0.01" value={b.min ?? ''}
                      onChange={(e) => updateBracket(i, 'min', e.target.value)}
                      className="w-24 px-2 py-1 bg-slate-900 border border-slate-600 rounded text-sm" />
                  </td>
                  <td className="py-1.5 pr-3">
                    <input type="number" min="0" step="0.01" value={b.max ?? ''}
                      placeholder="∞"
                      onChange={(e) => updateBracket(i, 'max', e.target.value)}
                      className="w-24 px-2 py-1 bg-slate-900 border border-slate-600 rounded text-sm" />
                  </td>
                  <td className="py-1.5 pr-3">
                    <input type="number" min="0" step="1" value={b.points ?? 0}
                      onChange={(e) => updateBracket(i, 'points', e.target.value)}
                      className="w-20 px-2 py-1 bg-slate-900 border border-slate-600 rounded text-sm" />
                  </td>
                  <td className="py-1.5 pr-3">
                    <input type="checkbox"
                      checked={!!b.overflow_per_20}
                      onChange={(e) => updateBracket(i, 'overflow_per_20', e.target.checked ? 1 : 0)}
                      className="accent-amber-500" />
                  </td>
                  <td className="py-1.5">
                    <button onClick={() => removeRow(i)} className="text-rose-400 hover:text-rose-300 text-xs">✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button onClick={addRow} className="mt-2 text-xs text-amber-400 hover:underline">+ Add tier</button>
      </div>

      {/* Points for free hookah */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-slate-400 uppercase tracking-widest mb-1">Points needed for free hookah</label>
          <input type="number" min="1" value={pointsReq}
            onChange={(e) => setPointsReq(e.target.value)}
            className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 uppercase tracking-widest mb-1">Free hookah menu item ID</label>
          <input type="number" min="1" value={itemId}
            placeholder="Optional — leave blank"
            onChange={(e) => setItemId(e.target.value)}
            className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded text-sm" />
          <p className="text-xs text-slate-500 mt-1">Find the ID on the Menu page.</p>
        </div>
      </div>

      <div className="flex justify-end">
        <button onClick={save} disabled={saving}
          className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-900 font-semibold rounded text-sm disabled:opacity-50">
          {saved ? '✓ Saved' : saving ? 'Saving…' : 'Save Loyalty Settings'}
        </button>
      </div>
    </div>
  );
}

export default function Settings() {
  const [loungeSettings, setLoungeSettings] = useState({});
  const [receiptSettings, setReceiptSettings] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/api/settings'),
      api.get('/api/settings/receipt'),
    ]).then(([ls, rs]) => {
      setLoungeSettings(ls);
      setReceiptSettings(rs);
    }).catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const saveLoungeKey = async (key, value) => {
    const updated = await api.put(`/api/settings/${key}`, { value });
    setLoungeSettings((s) => ({ ...s, [updated.key]: updated.value }));
  };

  const saveReceiptKey = async (key, value) => {
    const updated = await api.put(`/api/settings/receipt/${key}`, { value });
    setReceiptSettings((s) => ({ ...s, [updated.key]: updated.value }));
  };

  if (loading) return <div className="text-slate-400">Loading settings…</div>;

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-semibold text-amber-400">Settings</h1>

      <SettingsSection
        title="Lounge Information"
        keys={LOUNGE_KEYS}
        values={loungeSettings}
        onSave={saveLoungeKey}
      />

      <SettingsSection
        title="Receipt Settings"
        keys={RECEIPT_KEYS}
        values={receiptSettings}
        onSave={saveReceiptKey}
      />

      <LoyaltySettingsSection />

      <TableQRSection />

      <BackupSection />

      <NotificationSettings />
    </div>
  );
}
