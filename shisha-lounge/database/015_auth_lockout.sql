ALTER TABLE staff
  ADD COLUMN IF NOT EXISTS login_attempts INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS locked_until TIMESTAMP NULL;

INSERT INTO lounge_settings (key, value) VALUES
  ('whatsapp_enabled', 'false'),
  ('whatsapp_webhook_url', ''),
  ('telegram_enabled', 'false'),
  ('telegram_bot_token', ''),
  ('telegram_chat_id', ''),
  ('notify_low_stock', 'true'),
  ('notify_incident', 'true')
ON CONFLICT (key) DO NOTHING;
