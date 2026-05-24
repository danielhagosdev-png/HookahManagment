-- Washroom cleaning module.

CREATE TABLE IF NOT EXISTS washrooms (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  location   VARCHAR(100),
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS washroom_assignments (
  id          SERIAL PRIMARY KEY,
  staff_id    INTEGER NOT NULL REFERENCES staff(id)     ON DELETE CASCADE,
  washroom_id INTEGER NOT NULL REFERENCES washrooms(id) ON DELETE CASCADE,
  shift_date  DATE    NOT NULL,
  UNIQUE (staff_id, washroom_id, shift_date)
);

CREATE TABLE IF NOT EXISTS washroom_cleaning_logs (
  id               SERIAL PRIMARY KEY,
  washroom_id      INTEGER NOT NULL REFERENCES washrooms(id) ON DELETE CASCADE,
  staff_id         INTEGER          REFERENCES staff(id)     ON DELETE SET NULL,
  cleaned_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  checklist_items  JSONB,
  notes            TEXT
);

CREATE TABLE IF NOT EXISTS washroom_requests (
  id          SERIAL PRIMARY KEY,
  washroom_id INTEGER          REFERENCES washrooms(id) ON DELETE SET NULL,
  table_number VARCHAR(30),
  message     TEXT,
  status      VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','acknowledged','completed')),
  created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Seed two default washrooms (idempotent).
INSERT INTO washrooms (name, location) VALUES
  ('Washroom 1', 'Near entrance'),
  ('Washroom 2', 'Back hallway')
ON CONFLICT DO NOTHING;

-- Settings.
INSERT INTO lounge_settings (key, value) VALUES
  ('washroom_clean_interval_minutes', '120'),
  ('washroom_alert_delay_minutes',    '30'),
  ('notify_washroom',                 'true'),
  ('washroom_checklist',              '["Refill soap","Refill toilet paper","Mop floor","Empty trash","Check hand dryer"]')
ON CONFLICT (key) DO NOTHING;
