-- Cleaning Zones system — replaces the washroom-specific module with a
-- general-purpose cleaning management system. Old washroom tables are kept
-- intact (for safety) but the new system operates independently.

-- ── Core Tables ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS cleaning_zones (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  location   VARCHAR(100),
  icon       VARCHAR(50)  NOT NULL DEFAULT '🧹',
  color      VARCHAR(7)   NOT NULL DEFAULT '#c9a227',
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS zone_checklists (
  id               SERIAL PRIMARY KEY,
  zone_id          INTEGER NOT NULL REFERENCES cleaning_zones(id) ON DELETE CASCADE,
  task_order       INTEGER NOT NULL DEFAULT 0,
  task_description VARCHAR(255) NOT NULL,
  UNIQUE (zone_id, task_description)
);

CREATE TABLE IF NOT EXISTS cleaning_assignments (
  id          SERIAL PRIMARY KEY,
  zone_id     INTEGER NOT NULL REFERENCES cleaning_zones(id) ON DELETE CASCADE,
  staff_id    INTEGER NOT NULL REFERENCES staff(id)          ON DELETE CASCADE,
  shift_date  DATE    NOT NULL,
  UNIQUE (zone_id, staff_id, shift_date)
);

CREATE TABLE IF NOT EXISTS cleaning_logs (
  id               SERIAL PRIMARY KEY,
  zone_id          INTEGER NOT NULL REFERENCES cleaning_zones(id) ON DELETE CASCADE,
  staff_id         INTEGER          REFERENCES staff(id)          ON DELETE SET NULL,
  cleaned_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  completed_tasks  JSONB NOT NULL DEFAULT '[]',
  notes            TEXT
);

CREATE TABLE IF NOT EXISTS cleaning_requests (
  id           SERIAL PRIMARY KEY,
  zone_id      INTEGER REFERENCES cleaning_zones(id) ON DELETE SET NULL,
  table_number VARCHAR(30),
  message      TEXT,
  status       VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','acknowledged','completed')),
  created_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ── Seed Cleaning Zones ───────────────────────────────────────────────────────

INSERT INTO cleaning_zones (name, location, icon, color) VALUES
  ('Kitchen',     'Back of house',  '🍳', '#e74c3c'),
  ('Washroom 1',  'Near entrance',  '🚽', '#3498db'),
  ('Washroom 2',  'Back hallway',   '🚽', '#3498db'),
  ('Front Floor', 'Main dining',    '🧹', '#c9a227'),
  ('Bar Area',    'Service counter','🍹', '#9b59b6')
ON CONFLICT DO NOTHING;

-- ── Default Checklists ────────────────────────────────────────────────────────

-- Kitchen tasks
WITH z AS (SELECT id FROM cleaning_zones WHERE name = 'Kitchen' LIMIT 1)
INSERT INTO zone_checklists (zone_id, task_order, task_description)
SELECT z.id, row_number() OVER () - 1, task FROM z,
  (VALUES ('Wash dishes'),('Clean cooking surfaces'),('Mop floor'),('Arrange glasses'),('Empty trash'),('Sanitize sinks')) AS t(task)
ON CONFLICT DO NOTHING;

-- Washroom tasks (same checklist for both)
WITH z AS (SELECT id FROM cleaning_zones WHERE name IN ('Washroom 1','Washroom 2'))
INSERT INTO zone_checklists (zone_id, task_order, task_description)
SELECT z.id, row_number() OVER (PARTITION BY z.id) - 1, task FROM z,
  (VALUES ('Refill soap'),('Refill toilet paper'),('Mop floor'),('Empty trash'),('Check hand dryer'),('Wipe mirrors')) AS t(task)
ON CONFLICT DO NOTHING;

-- Front Floor tasks
WITH z AS (SELECT id FROM cleaning_zones WHERE name = 'Front Floor' LIMIT 1)
INSERT INTO zone_checklists (zone_id, task_order, task_description)
SELECT z.id, row_number() OVER () - 1, task FROM z,
  (VALUES ('Sweep floor'),('Wipe tables'),('Clean ashtrays'),('Arrange furniture'),('Empty trash bins')) AS t(task)
ON CONFLICT DO NOTHING;

-- Bar Area tasks
WITH z AS (SELECT id FROM cleaning_zones WHERE name = 'Bar Area' LIMIT 1)
INSERT INTO zone_checklists (zone_id, task_order, task_description)
SELECT z.id, row_number() OVER () - 1, task FROM z,
  (VALUES ('Wipe counter'),('Clean glasses'),('Restock supplies'),('Empty ice bucket'),('Sanitize surfaces')) AS t(task)
ON CONFLICT DO NOTHING;

-- ── Settings ─────────────────────────────────────────────────────────────────

INSERT INTO lounge_settings (key, value) VALUES
  ('cleaning_default_interval_minutes', '120'),
  ('cleaning_alert_delay_minutes',      '30'),
  ('notify_cleaning',                   'true')
ON CONFLICT (key) DO NOTHING;
