// Manager alert notifications via WhatsApp webhook and/or Telegram.
const { query } = require('../db');

async function getNotifySettings() {
  const { rows } = await query(
    `SELECT key, value FROM lounge_settings
      WHERE key IN ('whatsapp_enabled','whatsapp_webhook_url',
                    'telegram_enabled','telegram_bot_token','telegram_chat_id',
                    'notify_low_stock','notify_incident','notify_washroom','notify_cleaning')`
  );
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

async function sendManagerAlert(message, type) {
  try {
    const s = await getNotifySettings();
    const shouldSend =
      (type === 'low_stock' && s.notify_low_stock  === 'true') ||
      (type === 'incident'  && s.notify_incident   === 'true') ||
      (type === 'washroom'  && s.notify_washroom   === 'true') ||
      (type === 'cleaning'  && s.notify_cleaning   !== 'false') ||
      !type;
    if (!shouldSend) return;

    if (s.whatsapp_enabled === 'true' && s.whatsapp_webhook_url) {
      fetch(s.whatsapp_webhook_url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      }).catch((e) => console.error('[notify] WhatsApp error:', e.message));
    }

    if (s.telegram_enabled === 'true' && s.telegram_bot_token && s.telegram_chat_id) {
      fetch(`https://api.telegram.org/bot${s.telegram_bot_token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: s.telegram_chat_id, text: message }),
      }).catch((e) => console.error('[notify] Telegram error:', e.message));
    }
  } catch (err) {
    console.error('[notify] sendManagerAlert failed:', err.message);
  }
}

module.exports = { sendManagerAlert };
