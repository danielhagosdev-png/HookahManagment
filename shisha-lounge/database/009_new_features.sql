-- 009_new_features.sql — Lounge Settings, Wi-Fi QR, Call Waiter, Equipment,
-- Vendor Deliveries, Incidents, Audit Log, Uniforms, Receipt Settings.
-- Idempotent: safe to re-run.

BEGIN;

-- ---------------------------------------------------------------------------
-- Lounge Settings (dynamic key/value store — Wi-Fi, name, hours, etc.)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS lounge_settings (
    key   VARCHAR(80) PRIMARY KEY,
    value TEXT NOT NULL DEFAULT ''
);

INSERT INTO lounge_settings (key, value) VALUES
  ('wifi_ssid',        'Lounge-Guest'),
  ('wifi_password',    'change-me'),
  ('lounge_name',      'Bab el Hara'),
  ('lounge_address',   '123 Example St, Ottawa, ON'),
  ('lounge_phone',     '(613) 555-0100'),
  ('business_hours',   'Sun–Thu 5 pm – 2 am  ·  Fri–Sat 5 pm – 3 am'),
  ('display_currency', 'USD')
ON CONFLICT (key) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Receipt Settings
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS receipt_settings (
    key   VARCHAR(80) PRIMARY KEY,
    value TEXT NOT NULL DEFAULT ''
);

INSERT INTO receipt_settings (key, value) VALUES
  ('header',   'Bab el Hara Hookah Lounge'),
  ('footer',   'Thank you for visiting — see you next time!'),
  ('tax_id',   '123456789'),
  ('tax_rate', '10')
ON CONFLICT (key) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Call Waiter Requests
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS call_waiter_requests (
    id              SERIAL PRIMARY KEY,
    table_number    VARCHAR(30)  NOT NULL,
    message         TEXT         NOT NULL DEFAULT 'Service needed',
    status          VARCHAR(20)  NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','acknowledged','completed')),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    acknowledged_at TIMESTAMPTZ,
    completed_at    TIMESTAMPTZ,
    acknowledged_by INTEGER      REFERENCES staff(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_cwr_status     ON call_waiter_requests (status);
CREATE INDEX IF NOT EXISTS idx_cwr_created_at ON call_waiter_requests (created_at DESC);

-- ---------------------------------------------------------------------------
-- Equipment Tracking
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS equipment (
    id            SERIAL PRIMARY KEY,
    type          VARCHAR(50)  NOT NULL,
    name          VARCHAR(100) NOT NULL,
    status        VARCHAR(20)  NOT NULL DEFAULT 'clean'
                  CHECK (status IN ('clean','in_use','maintenance','broken')),
    current_table INTEGER      REFERENCES tables(id) ON DELETE SET NULL,
    notes         TEXT,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_equipment_type   ON equipment (type);
CREATE INDEX IF NOT EXISTS idx_equipment_status ON equipment (status);

INSERT INTO equipment (type, name, status) VALUES
  ('pipe',  'Pipe #1',  'clean'),
  ('pipe',  'Pipe #2',  'clean'),
  ('pipe',  'Pipe #3',  'clean'),
  ('pipe',  'Pipe #4',  'maintenance'),
  ('base',  'Base A',   'clean'),
  ('base',  'Base B',   'clean'),
  ('bowl',  'Bowl #1',  'clean'),
  ('bowl',  'Bowl #2',  'clean'),
  ('tongs', 'Tongs #1', 'clean'),
  ('tongs', 'Tongs #2', 'clean'),
  ('hmd',   'HMD #1',   'clean'),
  ('hmd',   'HMD #2',   'broken')
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- Vendor Deliveries
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vendor_deliveries (
    id            SERIAL PRIMARY KEY,
    supplier_id   INTEGER      REFERENCES suppliers(id) ON DELETE SET NULL,
    supplier_name VARCHAR(120) NOT NULL DEFAULT '',
    expected_date DATE         NOT NULL,
    received_date TIMESTAMPTZ,
    received_by   INTEGER      REFERENCES staff(id) ON DELETE SET NULL,
    items         JSONB        NOT NULL DEFAULT '[]',
    status        VARCHAR(20)  NOT NULL DEFAULT 'scheduled'
                  CHECK (status IN ('scheduled','received','partial','cancelled')),
    notes         TEXT,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vd_expected_date ON vendor_deliveries (expected_date);
CREATE INDEX IF NOT EXISTS idx_vd_status        ON vendor_deliveries (status);

-- ---------------------------------------------------------------------------
-- Incidents
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS incidents (
    id            SERIAL PRIMARY KEY,
    reported_by   INTEGER      REFERENCES staff(id) ON DELETE SET NULL,
    table_number  VARCHAR(30),
    customer_name VARCHAR(120),
    description   TEXT         NOT NULL,
    severity      VARCHAR(20)  NOT NULL DEFAULT 'low'
                  CHECK (severity IN ('low','medium','high')),
    status        VARCHAR(20)  NOT NULL DEFAULT 'open'
                  CHECK (status IN ('open','resolved')),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    resolved_at   TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_incidents_status   ON incidents (status);
CREATE INDEX IF NOT EXISTS idx_incidents_severity ON incidents (severity);
CREATE INDEX IF NOT EXISTS idx_incidents_created  ON incidents (created_at DESC);

-- ---------------------------------------------------------------------------
-- Audit Log
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_log (
    id          SERIAL PRIMARY KEY,
    employee_id INTEGER      REFERENCES staff(id) ON DELETE SET NULL,
    action      VARCHAR(50)  NOT NULL,
    table_name  VARCHAR(60)  NOT NULL,
    record_id   INTEGER,
    old_values  JSONB,
    new_values  JSONB,
    changed_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_table_name ON audit_log (table_name);
CREATE INDEX IF NOT EXISTS idx_audit_changed_at ON audit_log (changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_employee   ON audit_log (employee_id);

-- ---------------------------------------------------------------------------
-- Uniform Items
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS uniform_items (
    id            SERIAL PRIMARY KEY,
    employee_id   INTEGER      NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    item_name     VARCHAR(100) NOT NULL,
    size          VARCHAR(20),
    issued_date   DATE         NOT NULL DEFAULT CURRENT_DATE,
    returned_date DATE,
    condition     VARCHAR(20)  NOT NULL DEFAULT 'good'
                  CHECK (condition IN ('new','good','worn','damaged'))
);

CREATE INDEX IF NOT EXISTS idx_uniforms_employee ON uniform_items (employee_id);

-- ---------------------------------------------------------------------------
-- Daily Health & Safety checklist (uses existing checklist_templates table)
-- ---------------------------------------------------------------------------
INSERT INTO checklist_templates (name, items)
SELECT 'Daily Health & Safety', '[
  {"title":"Fire extinguisher checked","required":true},
  {"title":"First aid kit stocked","required":true},
  {"title":"Floor clean and dry","required":true},
  {"title":"All exits clear","required":true},
  {"title":"Ventilation system checked","required":true},
  {"title":"Hand sanitizer stations stocked","required":false},
  {"title":"Waste bins emptied","required":false}
]'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM checklist_templates WHERE name = 'Daily Health & Safety');

COMMIT;
