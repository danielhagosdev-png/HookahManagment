import { useEffect, useState } from 'react';
import { api } from '../../api/client';

const KEYS = [
  { key: 'whatsapp_enabled',     label: 'Enable WhatsApp',       type: 'toggle' },
  { key: 'whatsapp_webhook_url', label: 'WhatsApp Webhook URL',  type: 'text', placeholder: 'https://api.callmebot.com/...' },
  { key: 'telegram_enabled',     label: 'Enable Telegram',       type: 'toggle' },
  { key: 'telegram_bot_token',   label: 'Telegram Bot Token',    type: 'text', placeholder: '1234567890:AAB...' },
  { key: 'telegram_chat_id',     label: 'Telegram Chat ID',      type: 'text', placeholder: '-1001234567890' },
  { key: 'notify_low_stock',     label: 'Alert on Low Stock',              type: 'toggle' },
  { key: 'notify_incident',      label: 'Alert on High Severity Incident', type: 'toggle' },
  { key: 'notify_cleaning',      label: 'Alert on Cleaning Zone Overdue',  type: 'toggle' },
  { key: 'cleaning_default_interval_minutes', label: 'Cleaning interval (minutes)', type: 'text', placeholder: '120' },
  { key: 'cleaning_alert_delay_minutes',      label: 'Alert delay after overdue (minutes)', type: 'text', placeholder: '30' },
  { key: 'notify_washroom',      label: 'Alert on Washroom Overdue (legacy)', type: 'toggle' },
  { key: 'washroom_clean_interval_minutes', label: 'Washroom interval legacy (minutes)', type: 'text', placeholder: '120' },
  { key: 'washroom_alert_delay_minutes',    label: 'Washroom alert delay legacy (minutes)', type: 'text', placeholder: '30' },
];

export default function NotificationSettings() {
  const [values, setValues] = useState({});
  const [saving, setSaving] = useState({});
  const [saved, setSaved] = useState({});

  useEffect(() => {
    api.get('/api/settings').then((s) => {
      const v = {};
      KEYS.forEach(({ key }) => { v[key] = s[key] ?? (key.endsWith('_enabled') ? 'false' : ''); });
      setValues(v);
    }).catch(() => {});
  }, []);

  const save = async (key) => {
    setSaving((p) => ({ ...p, [key]: true }));
    try {
      await api.put(`/api/settings/${key}`, { value: values[key] });
      setSaved((p) => ({ ...p, [key]: true }));
      setTimeout(() => setSaved((p) => ({ ...p, [key]: false })), 2000);
    } catch (err) { alert(err.message); }
    finally { setSaving((p) => ({ ...p, [key]: false })); }
  };

  const inp = 'w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm';

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 space-y-4">
      <h2 className="text-lg font-semibold text-amber-400">Notification Settings</h2>
      <p className="text-xs text-slate-400">Configure WhatsApp and Telegram alerts for low stock and incidents.</p>
      {KEYS.map(({ key, label, type, placeholder }) => (
        <div key={key} className="flex items-center gap-3">
          <div className="flex-1">
            <label className="block text-xs uppercase tracking-widest text-slate-400 mb-1">{label}</label>
            {type === 'toggle' ? (
              <select
                value={values[key] || 'false'}
                onChange={(e) => setValues((p) => ({ ...p, [key]: e.target.value }))}
                className={inp}
              >
                <option value="true">Enabled</option>
                <option value="false">Disabled</option>
              </select>
            ) : (
              <input
                type="text"
                value={values[key] || ''}
                placeholder={placeholder}
                onChange={(e) => setValues((p) => ({ ...p, [key]: e.target.value }))}
                className={inp}
              />
            )}
          </div>
          <button
            onClick={() => save(key)}
            disabled={saving[key]}
            className="mt-5 px-3 py-2 rounded bg-amber-500 text-slate-900 text-xs font-semibold hover:bg-amber-400 disabled:opacity-50"
          >
            {saved[key] ? '✓' : saving[key] ? '…' : 'Save'}
          </button>
        </div>
      ))}
    </div>
  );
}
