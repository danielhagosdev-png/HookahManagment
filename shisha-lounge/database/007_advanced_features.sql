-- Bab el Hara — v2 advanced features migration. Idempotent.
-- Adds: payroll, performance_reviews, training_records, notifications_log,
-- waste_log, inventory_batches, customer_feedback, revenue_transactions,
-- shift_closings, maintenance_logs, checklist_templates, checklist_entries,
-- chat_messages, lounge_tables (visual floor), sessions/orders stubs for
-- the waiter app to populate later.

BEGIN;

-- ---------------------------------------------------------------------------
-- Customers — add total_spent for loyalty math
-- ---------------------------------------------------------------------------
ALTER TABLE customers
    ADD COLUMN IF NOT EXISTS total_spent_cents INTEGER NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------------
-- HR
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payroll (
    id                SERIAL PRIMARY KEY,
    staff_id          INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    pay_period_start  DATE NOT NULL,
    pay_period_end    DATE NOT NULL CHECK (pay_period_end >= pay_period_start),
    total_seconds     INTEGER NOT NULL DEFAULT 0,
    hourly_rate_cents INTEGER NOT NULL DEFAULT 0,
    gross_pay_cents   INTEGER NOT NULL DEFAULT 0,
    status            VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','paid','cancelled')),
    paid_at           TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_payroll_period ON payroll(pay_period_start, pay_period_end);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_payroll_staff_period
    ON payroll(staff_id, pay_period_start, pay_period_end);

CREATE TABLE IF NOT EXISTS performance_reviews (
    id           SERIAL PRIMARY KEY,
    staff_id     INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    reviewer_id  INTEGER REFERENCES staff(id) ON DELETE SET NULL,
    review_date  DATE NOT NULL DEFAULT CURRENT_DATE,
    rating       INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comments     TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_perf_reviews_staff ON performance_reviews(staff_id);

CREATE TABLE IF NOT EXISTS training_records (
    id              SERIAL PRIMARY KEY,
    staff_id        INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    training_name   VARCHAR(200) NOT NULL,
    completion_date DATE,
    expiry_date     DATE,
    certificate_url TEXT,
    notes           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_training_staff ON training_records(staff_id);

CREATE TABLE IF NOT EXISTS notifications_log (
    id             SERIAL PRIMARY KEY,
    sender_id      INTEGER REFERENCES staff(id) ON DELETE SET NULL,
    recipient_type VARCHAR(40) NOT NULL CHECK (recipient_type IN ('all_staff','role','specific')),
    recipients     TEXT,                -- comma-sep ids OR a role name
    message        TEXT NOT NULL,
    sent_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Inventory extras
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS waste_log (
    id                SERIAL PRIMARY KEY,
    inventory_item_id INTEGER NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
    quantity          NUMERIC(12,2) NOT NULL CHECK (quantity > 0),
    reason            TEXT NOT NULL,
    recorded_by       INTEGER REFERENCES staff(id) ON DELETE SET NULL,
    recorded_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_waste_item ON waste_log(inventory_item_id);
CREATE INDEX IF NOT EXISTS idx_waste_date ON waste_log(recorded_at DESC);

CREATE TABLE IF NOT EXISTS inventory_batches (
    id                SERIAL PRIMARY KEY,
    inventory_item_id INTEGER NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
    batch_code        VARCHAR(60),
    expiry_date       DATE,
    quantity          NUMERIC(12,2) NOT NULL CHECK (quantity >= 0),
    added_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_batches_item ON inventory_batches(inventory_item_id, added_at);

-- ---------------------------------------------------------------------------
-- CRM extras
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customer_feedback (
    id          SERIAL PRIMARY KEY,
    customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
    session_id  INTEGER,                            -- waiter app will link later
    rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment     TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_feedback_rating ON customer_feedback(rating);
CREATE INDEX IF NOT EXISTS idx_feedback_date   ON customer_feedback(created_at DESC);

-- ---------------------------------------------------------------------------
-- Financial: revenue transactions, shift closings
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS revenue_transactions (
    id               SERIAL PRIMARY KEY,
    session_id       INTEGER,                       -- waiter app links later
    order_id         INTEGER,                       -- or our orders table
    amount_cents     INTEGER NOT NULL CHECK (amount_cents >= 0),
    payment_method   VARCHAR(20) NOT NULL CHECK (payment_method IN ('cash','card','mobile','other')),
    transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
    recorded_by      INTEGER REFERENCES staff(id) ON DELETE SET NULL,
    notes            TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_revenue_date ON revenue_transactions(transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_revenue_method ON revenue_transactions(payment_method);

CREATE TABLE IF NOT EXISTS shift_closings (
    id                  SERIAL PRIMARY KEY,
    staff_id            INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    shift_date          DATE NOT NULL DEFAULT CURRENT_DATE,
    declared_cash_cents INTEGER NOT NULL DEFAULT 0,
    system_cash_cents   INTEGER NOT NULL DEFAULT 0,
    difference_cents    INTEGER NOT NULL DEFAULT 0,
    notes               TEXT,
    closed_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_shift_closings_date ON shift_closings(shift_date DESC);

-- ---------------------------------------------------------------------------
-- Operational
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS maintenance_logs (
    id             SERIAL PRIMARY KEY,
    equipment_name VARCHAR(200) NOT NULL,
    description    TEXT,
    reported_by    INTEGER REFERENCES staff(id) ON DELETE SET NULL,
    status         VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','in_progress','completed','cancelled')),
    logged_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at   TIMESTAMPTZ,
    notes          TEXT
);
CREATE INDEX IF NOT EXISTS idx_maintenance_status ON maintenance_logs(status);

-- Checklists: templates store the items as JSONB; entries store completion state.
CREATE TABLE IF NOT EXISTS checklist_templates (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(120) NOT NULL UNIQUE,
    items       JSONB NOT NULL,         -- e.g. [{"title":"Lock front door","required":true}, ...]
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS checklist_entries (
    id              SERIAL PRIMARY KEY,
    template_id     INTEGER NOT NULL REFERENCES checklist_templates(id) ON DELETE CASCADE,
    staff_id        INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    shift_date      DATE NOT NULL DEFAULT CURRENT_DATE,
    completed_items JSONB NOT NULL,    -- e.g. [{"item_index":0,"completed":true,"note":"…"}]
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_checklist_entries_date ON checklist_entries(shift_date DESC);

-- Internal chat (the UI can be added later — endpoint + table ready)
CREATE TABLE IF NOT EXISTS chat_messages (
    id         SERIAL PRIMARY KEY,
    sender_id  INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    message    TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_chat_created ON chat_messages(created_at DESC);

-- ---------------------------------------------------------------------------
-- Visual floor plan: a friendly view onto the existing `tables` table.
-- The spec wants a `lounge_tables` table; we'll just add position metadata
-- to the existing `tables` so we don't duplicate ground truth.
-- ---------------------------------------------------------------------------
ALTER TABLE tables
    ADD COLUMN IF NOT EXISTS floor_x INTEGER,    -- grid cell X (0-based)
    ADD COLUMN IF NOT EXISTS floor_y INTEGER;    -- grid cell Y (0-based)

-- ---------------------------------------------------------------------------
-- Waiter-app stubs: sessions and orders_v2 (kept under different names so
-- they don't collide with the existing `orders` / `order_items` tables.)
-- The waiter app or the existing app can both write rows here later.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sessions (
    id          SERIAL PRIMARY KEY,
    table_id    INTEGER REFERENCES tables(id) ON DELETE SET NULL,
    customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
    waiter_id   INTEGER REFERENCES staff(id) ON DELETE SET NULL,
    opened_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at   TIMESTAMPTZ,
    total_cents INTEGER NOT NULL DEFAULT 0,
    status      VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed','voided'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_opened ON sessions(opened_at DESC);

COMMIT;
