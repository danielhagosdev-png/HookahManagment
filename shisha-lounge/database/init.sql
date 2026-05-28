-- Shisha Lounge — schema (idempotent reset)
-- Run against an empty database, or after dropping the public schema.

BEGIN;

DROP TABLE IF EXISTS order_items CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS menu_items CASCADE;
DROP TABLE IF EXISTS menu_categories CASCADE;
DROP TABLE IF EXISTS tables CASCADE;
DROP TABLE IF EXISTS staff CASCADE;

DROP TYPE IF EXISTS staff_role CASCADE;
DROP TYPE IF EXISTS table_status CASCADE;
DROP TYPE IF EXISTS order_status CASCADE;
DROP TYPE IF EXISTS order_item_status CASCADE;

-- -----------------------------------------------------------------------------
-- Enumerations
-- -----------------------------------------------------------------------------
CREATE TYPE staff_role        AS ENUM ('staff', 'manager');
CREATE TYPE table_status      AS ENUM ('available', 'occupied', 'reserved', 'cleaning');
CREATE TYPE order_status      AS ENUM ('open', 'closed', 'voided');
CREATE TYPE order_item_status AS ENUM ('pending', 'preparing', 'served', 'voided');

-- -----------------------------------------------------------------------------
-- Staff: PIN login (PIN hashed with bcrypt — never store plaintext)
-- -----------------------------------------------------------------------------
CREATE TABLE staff (
    id           SERIAL PRIMARY KEY,
    name         TEXT        NOT NULL,
    role         staff_role  NOT NULL DEFAULT 'staff',
    pin_hash     TEXT        NOT NULL,
    is_active    BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_staff_active ON staff (is_active);

-- -----------------------------------------------------------------------------
-- Tables (the physical seating)
-- -----------------------------------------------------------------------------
CREATE TABLE tables (
    id           SERIAL PRIMARY KEY,
    label        TEXT         NOT NULL UNIQUE,
    seats        INTEGER      NOT NULL CHECK (seats > 0),
    status       table_status NOT NULL DEFAULT 'available',
    notes        TEXT,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tables_status ON tables (status);

-- -----------------------------------------------------------------------------
-- Menu
-- -----------------------------------------------------------------------------
CREATE TABLE menu_categories (
    id           SERIAL PRIMARY KEY,
    name         TEXT    NOT NULL UNIQUE,
    sort_order   INTEGER NOT NULL DEFAULT 0,
    is_active    BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE menu_items (
    id           SERIAL PRIMARY KEY,
    category_id  INTEGER NOT NULL REFERENCES menu_categories(id) ON DELETE RESTRICT,
    name         TEXT    NOT NULL,
    description  TEXT,
    -- price stored in minor units (cents) to avoid float rounding bugs
    price_cents  INTEGER NOT NULL CHECK (price_cents >= 0),
    -- shisha items get routed to the hookah prep station; others to the bar
    is_shisha    BOOLEAN NOT NULL DEFAULT FALSE,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (category_id, name)
);

CREATE INDEX idx_menu_items_category ON menu_items (category_id);
CREATE INDEX idx_menu_items_available ON menu_items (is_available);

-- -----------------------------------------------------------------------------
-- Orders: one open order per table at a time, enforced by a partial unique index
-- -----------------------------------------------------------------------------
CREATE TABLE orders (
    id              SERIAL PRIMARY KEY,
    table_id        INTEGER     NOT NULL REFERENCES tables(id) ON DELETE RESTRICT,
    opened_by       INTEGER     NOT NULL REFERENCES staff(id)  ON DELETE RESTRICT,
    closed_by       INTEGER     REFERENCES staff(id)           ON DELETE RESTRICT,
    status          order_status NOT NULL DEFAULT 'open',
    -- snapshot of totals at close time; recomputed on demand while open
    subtotal_cents  INTEGER     NOT NULL DEFAULT 0,
    tax_cents       INTEGER     NOT NULL DEFAULT 0,
    total_cents     INTEGER     NOT NULL DEFAULT 0,
    notes           TEXT,
    opened_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at       TIMESTAMPTZ,
    CHECK (
        (status = 'open'   AND closed_at IS NULL AND closed_by IS NULL)
        OR
        (status <> 'open'  AND closed_at IS NOT NULL)
    )
);

-- Only one open order allowed per table at a time.
CREATE UNIQUE INDEX uniq_open_order_per_table
    ON orders (table_id)
    WHERE status = 'open';

CREATE INDEX idx_orders_status ON orders (status);
CREATE INDEX idx_orders_opened_at ON orders (opened_at);

-- -----------------------------------------------------------------------------
-- Order items: price is snapshotted at the time the item is added so menu
-- price changes don't retroactively change historical orders.
-- -----------------------------------------------------------------------------
CREATE TABLE order_items (
    id                  SERIAL PRIMARY KEY,
    order_id            INTEGER NOT NULL REFERENCES orders(id)     ON DELETE CASCADE,
    menu_item_id        INTEGER NOT NULL REFERENCES menu_items(id) ON DELETE RESTRICT,
    -- snapshot fields
    name_snapshot       TEXT    NOT NULL,
    unit_price_cents    INTEGER NOT NULL CHECK (unit_price_cents >= 0),
    is_shisha_snapshot  BOOLEAN NOT NULL,
    quantity            INTEGER NOT NULL CHECK (quantity > 0),
    status              order_item_status NOT NULL DEFAULT 'pending',
    notes               TEXT,
    created_by          INTEGER NOT NULL REFERENCES staff(id) ON DELETE RESTRICT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_order_items_order ON order_items (order_id);
CREATE INDEX idx_order_items_status ON order_items (status);

-- -----------------------------------------------------------------------------
-- Auto-update updated_at on UPDATE
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_staff_updated_at        BEFORE UPDATE ON staff
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_tables_updated_at       BEFORE UPDATE ON tables
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_menu_items_updated_at   BEFORE UPDATE ON menu_items
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_order_items_updated_at  BEFORE UPDATE ON order_items
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;
-- Seed data for local development.
-- PINs are hashed with bcrypt via the pgcrypto extension; bcryptjs in Node
-- verifies these hashes (both speak the $2a$ format).

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- Staff (default PINs — CHANGE before going to production)
--   Manager  PIN: 9999
--   Server   PIN: 1234
--   Server   PIN: 5678
-- -----------------------------------------------------------------------------
INSERT INTO staff (name, role, pin_hash) VALUES
    ('Lounge Manager', 'manager', crypt('9999', gen_salt('bf', 10))),
    ('Aiden Server',   'staff',   crypt('1234', gen_salt('bf', 10))),
    ('Maya Server',    'staff',   crypt('5678', gen_salt('bf', 10)));

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
INSERT INTO tables (label, seats) VALUES
    ('T1', 2), ('T2', 2), ('T3', 4), ('T4', 4),
    ('T5', 6), ('T6', 6), ('Booth A', 4), ('Booth B', 4),
    ('Patio 1', 4), ('Patio 2', 4);

-- -----------------------------------------------------------------------------
-- Menu
-- -----------------------------------------------------------------------------
INSERT INTO menu_categories (name, sort_order) VALUES
    ('Shisha',         10),
    ('Specialty Mixes', 20),
    ('Hot Drinks',     30),
    ('Cold Drinks',    40),
    ('Mocktails',      50),
    ('Snacks',         60);

INSERT INTO menu_items (category_id, name, description, price_cents, is_shisha) VALUES
    -- Shisha
    ((SELECT id FROM menu_categories WHERE name='Shisha'), 'Double Apple',     'Classic anise-forward apple', 2500, TRUE),
    ((SELECT id FROM menu_categories WHERE name='Shisha'), 'Mint',             'Cool, clean mint',            2500, TRUE),
    ((SELECT id FROM menu_categories WHERE name='Shisha'), 'Grape',            'Sweet grape',                 2500, TRUE),
    ((SELECT id FROM menu_categories WHERE name='Shisha'), 'Peach',            'Ripe peach',                  2500, TRUE),
    ((SELECT id FROM menu_categories WHERE name='Shisha'), 'Blueberry',        'Tart blueberry',              2500, TRUE),
    -- Specialty Mixes
    ((SELECT id FROM menu_categories WHERE name='Specialty Mixes'), 'Sunset',  'Peach + grape + mint',        3000, TRUE),
    ((SELECT id FROM menu_categories WHERE name='Specialty Mixes'), 'Oasis',   'Blueberry + lemon + mint',    3000, TRUE),
    -- Hot Drinks
    ((SELECT id FROM menu_categories WHERE name='Hot Drinks'), 'Mint Tea',     'Moroccan-style',               400, FALSE),
    ((SELECT id FROM menu_categories WHERE name='Hot Drinks'), 'Turkish Coffee','Traditional, served hot',    500, FALSE),
    -- Cold Drinks
    ((SELECT id FROM menu_categories WHERE name='Cold Drinks'), 'Sparkling Water','500ml bottle',             300, FALSE),
    ((SELECT id FROM menu_categories WHERE name='Cold Drinks'), 'Cola',         '330ml can',                   300, FALSE),
    ((SELECT id FROM menu_categories WHERE name='Cold Drinks'), 'Lemonade',     'House-made',                  450, FALSE),
    -- Mocktails
    ((SELECT id FROM menu_categories WHERE name='Mocktails'), 'Virgin Mojito',  'Mint, lime, soda',            700, FALSE),
    ((SELECT id FROM menu_categories WHERE name='Mocktails'), 'Berry Spritz',   'Mixed berry + tonic',         750, FALSE),
    -- Snacks
    ((SELECT id FROM menu_categories WHERE name='Snacks'), 'Hummus Plate',     'With warm pita',              900, FALSE),
    ((SELECT id FROM menu_categories WHERE name='Snacks'), 'Mixed Olives',     'Marinated',                   500, FALSE),
    ((SELECT id FROM menu_categories WHERE name='Snacks'), 'Baklava (2 pc)',   'Pistachio',                   600, FALSE);

COMMIT;
-- Bab el Hara — extensions migration
-- Adds: attendance (clock in/out), inventory (stockable items + link from menu).
-- Idempotent: safe to re-run, won't drop existing data in these new tables
-- (it will only create what's missing).

BEGIN;

-- -----------------------------------------------------------------------------
-- Attendance — one row per shift. clock_out is NULL while the shift is open.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS attendance (
    id           SERIAL PRIMARY KEY,
    staff_id     INTEGER     NOT NULL REFERENCES staff(id) ON DELETE RESTRICT,
    clocked_in_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    clocked_out_at TIMESTAMPTZ,
    notes        TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (clocked_out_at IS NULL OR clocked_out_at >= clocked_in_at)
);

CREATE INDEX IF NOT EXISTS idx_attendance_staff
    ON attendance (staff_id, clocked_in_at DESC);

-- Only one open shift per staff member at a time.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_open_attendance_per_staff
    ON attendance (staff_id)
    WHERE clocked_out_at IS NULL;

-- -----------------------------------------------------------------------------
-- Inventory — stockable physical things (tobacco flavors, coal, tips, etc.)
-- A menu_item may optionally point at an inventory_item, in which case adding
-- that item to an order auto-decrements stock.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inventory_items (
    id                 SERIAL PRIMARY KEY,
    name               TEXT     NOT NULL UNIQUE,
    unit               TEXT     NOT NULL DEFAULT 'unit',     -- e.g. 'g', 'kg', 'box', 'unit'
    current_stock      NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
    reorder_threshold  NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (reorder_threshold >= 0),
    reorder_quantity   NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (reorder_quantity >= 0),
    -- amount consumed per 1 menu_item ordered (e.g. 25g of tobacco per shisha)
    consume_per_order  NUMERIC(12,2) NOT NULL DEFAULT 1 CHECK (consume_per_order >= 0),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-update updated_at on UPDATE (reuses the function from 001_schema.sql).
DROP TRIGGER IF EXISTS trg_inventory_items_updated_at ON inventory_items;
CREATE TRIGGER trg_inventory_items_updated_at
    BEFORE UPDATE ON inventory_items
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Add the optional FK from menu_items to inventory_items.
ALTER TABLE menu_items
    ADD COLUMN IF NOT EXISTS inventory_item_id INTEGER
    REFERENCES inventory_items(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_menu_items_inventory
    ON menu_items (inventory_item_id);

-- -----------------------------------------------------------------------------
-- Optional log of stock movements — useful for the manager to audit.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inventory_movements (
    id                 SERIAL PRIMARY KEY,
    inventory_item_id  INTEGER NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
    -- positive = restock; negative = consumption
    change_amount      NUMERIC(12,2) NOT NULL,
    reason             TEXT NOT NULL,           -- 'order_added', 'order_voided', 'manual_adjust', 'restock'
    order_item_id      INTEGER REFERENCES order_items(id) ON DELETE SET NULL,
    staff_id           INTEGER REFERENCES staff(id) ON DELETE SET NULL,
    notes              TEXT,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_item
    ON inventory_movements (inventory_item_id, created_at DESC);

COMMIT;
-- Optional inventory seed — links the shisha flavors to stockable tobacco.
-- Safe to skip; the inventory feature works fine with manager-created items.

BEGIN;

-- Stockable items (tobacco per flavor, coal, disposable tips).
INSERT INTO inventory_items (name, unit, current_stock, reorder_threshold, reorder_quantity, consume_per_order)
VALUES
    ('Tobacco — Double Apple', 'g', 1000, 250, 1000, 25),
    ('Tobacco — Mint',         'g', 1000, 250, 1000, 25),
    ('Tobacco — Grape',        'g', 1000, 250, 1000, 25),
    ('Tobacco — Peach',        'g', 1000, 250, 1000, 25),
    ('Tobacco — Blueberry',    'g', 1000, 250, 1000, 25),
    ('Coconut Coal',           'box', 20, 5, 10, 1),
    ('Disposable Tips',        'box', 10, 3, 5, 1)
ON CONFLICT (name) DO NOTHING;

-- Link the matching shisha menu items to their tobacco. Match by name suffix.
UPDATE menu_items mi
   SET inventory_item_id = ii.id
  FROM inventory_items ii
 WHERE mi.is_shisha = TRUE
   AND mi.inventory_item_id IS NULL
   AND ii.name = 'Tobacco — ' || mi.name;

COMMIT;
-- Bab el Hara — admin module migration.
-- Idempotent. Extends existing tables and creates the new ones the internal
-- management dashboard needs (employees fields, documents, leaves, suppliers,
-- customers, reservations, expenses, shifts).

BEGIN;

-- -----------------------------------------------------------------------------
-- 1) Expand staff_role enum (additive — Postgres can't drop enum values, so
--    we only add). The existing rows keep working.
-- -----------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'admin' AND enumtypid = 'staff_role'::regtype) THEN
        ALTER TYPE staff_role ADD VALUE 'admin';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'waiter' AND enumtypid = 'staff_role'::regtype) THEN
        ALTER TYPE staff_role ADD VALUE 'waiter';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'hookah_master' AND enumtypid = 'staff_role'::regtype) THEN
        ALTER TYPE staff_role ADD VALUE 'hookah_master';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'cleaner' AND enumtypid = 'staff_role'::regtype) THEN
        ALTER TYPE staff_role ADD VALUE 'cleaner';
    END IF;
END$$;

-- -----------------------------------------------------------------------------
-- 2) Extend the staff table with HR fields. (Table is still called `staff` for
--    backward compatibility with everything we've built; the UI calls them
--    "employees".)
-- -----------------------------------------------------------------------------
ALTER TABLE staff
    ADD COLUMN IF NOT EXISTS email             VARCHAR(120) UNIQUE,
    ADD COLUMN IF NOT EXISTS phone             VARCHAR(40),
    ADD COLUMN IF NOT EXISTS address           TEXT,
    ADD COLUMN IF NOT EXISTS photo_url         TEXT,
    ADD COLUMN IF NOT EXISTS hire_date         DATE,
    ADD COLUMN IF NOT EXISTS hourly_rate_cents INTEGER CHECK (hourly_rate_cents IS NULL OR hourly_rate_cents >= 0),
    ADD COLUMN IF NOT EXISTS emergency_contact VARCHAR(120),
    -- 'active' / 'on_leave' / 'terminated' — separate from is_active so we can
    -- track leave status without forcing them out of the system entirely.
    ADD COLUMN IF NOT EXISTS employment_status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (employment_status IN ('active','on_leave','terminated'));

-- -----------------------------------------------------------------------------
-- 3) Employee documents (id_copy, contract, health_cert, etc.)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS employee_documents (
    id           SERIAL PRIMARY KEY,
    staff_id     INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    doc_type     VARCHAR(60) NOT NULL,
    file_url     TEXT NOT NULL,
    original_name TEXT,
    size_bytes   INTEGER,
    uploaded_by  INTEGER REFERENCES staff(id) ON DELETE SET NULL,
    uploaded_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_employee_documents_staff ON employee_documents(staff_id);

-- -----------------------------------------------------------------------------
-- 4) Leave requests
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS leave_requests (
    id          SERIAL PRIMARY KEY,
    staff_id    INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    start_date  DATE NOT NULL,
    end_date    DATE NOT NULL CHECK (end_date >= start_date),
    reason      TEXT,
    status      VARCHAR(20) NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','approved','rejected','cancelled')),
    reviewed_by INTEGER REFERENCES staff(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_leave_requests_staff   ON leave_requests(staff_id);
CREATE INDEX IF NOT EXISTS idx_leave_requests_status  ON leave_requests(status);

-- -----------------------------------------------------------------------------
-- 5) Suppliers
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS suppliers (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(120) NOT NULL,
    contact_person  VARCHAR(120),
    phone           VARCHAR(40),
    email           VARCHAR(120),
    address         TEXT,
    notes           TEXT,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
DROP TRIGGER IF EXISTS trg_suppliers_updated_at ON suppliers;
CREATE TRIGGER trg_suppliers_updated_at
    BEFORE UPDATE ON suppliers
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 6) Inventory: add category enum, supplier FK, pricing, reference on movements
-- -----------------------------------------------------------------------------
ALTER TABLE inventory_items
    ADD COLUMN IF NOT EXISTS category          VARCHAR(40) DEFAULT 'tobacco'
        CHECK (category IN ('tobacco','coal','hose','bowl','accessory','cleaning','beverage','snack','other')),
    ADD COLUMN IF NOT EXISTS supplier_id       INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS cost_price_cents  INTEGER CHECK (cost_price_cents IS NULL OR cost_price_cents >= 0),
    ADD COLUMN IF NOT EXISTS selling_price_cents INTEGER CHECK (selling_price_cents IS NULL OR selling_price_cents >= 0);

-- Add 'reference' for purchase orders / session refs on the audit log
ALTER TABLE inventory_movements
    ADD COLUMN IF NOT EXISTS reference VARCHAR(120);

-- -----------------------------------------------------------------------------
-- 7) Customers (loyalty CRM)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customers (
    id             SERIAL PRIMARY KEY,
    name           VARCHAR(120) NOT NULL,
    phone          VARCHAR(40),
    email          VARCHAR(120),
    birthday       DATE,
    notes          TEXT,
    loyalty_points INTEGER NOT NULL DEFAULT 0 CHECK (loyalty_points >= 0),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
CREATE INDEX IF NOT EXISTS idx_customers_name_lower ON customers(lower(name));
DROP TRIGGER IF EXISTS trg_customers_updated_at ON customers;
CREATE TRIGGER trg_customers_updated_at
    BEFORE UPDATE ON customers
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 8) Reservations
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reservations (
    id               SERIAL PRIMARY KEY,
    customer_id      INTEGER REFERENCES customers(id) ON DELETE SET NULL,
    -- Snapshot at booking time in case the customer is anonymous
    customer_name    VARCHAR(120),
    customer_phone   VARCHAR(40),
    table_id         INTEGER REFERENCES tables(id) ON DELETE SET NULL,
    reservation_date DATE NOT NULL,
    reservation_time TIME NOT NULL,
    party_size       INTEGER NOT NULL CHECK (party_size > 0),
    notes            TEXT,
    status           VARCHAR(20) NOT NULL DEFAULT 'confirmed'
                     CHECK (status IN ('confirmed','seated','cancelled','no_show','completed')),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_reservations_date    ON reservations(reservation_date);
CREATE INDEX IF NOT EXISTS idx_reservations_status  ON reservations(status);
DROP TRIGGER IF EXISTS trg_reservations_updated_at ON reservations;
CREATE TRIGGER trg_reservations_updated_at
    BEFORE UPDATE ON reservations
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 9) Expenses
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS expenses (
    id           SERIAL PRIMARY KEY,
    description  TEXT NOT NULL,
    amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
    category     VARCHAR(40) NOT NULL DEFAULT 'other'
                 CHECK (category IN ('rent','utilities','inventory','salary','maintenance','marketing','other')),
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    notes        TEXT,
    recorded_by  INTEGER REFERENCES staff(id) ON DELETE SET NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_expenses_date      ON expenses(expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_category  ON expenses(category);

-- -----------------------------------------------------------------------------
-- 10) Shifts (weekly roster)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS shifts (
    id          SERIAL PRIMARY KEY,
    staff_id    INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),  -- 0=Sun..6=Sat
    start_time  TIME NOT NULL,
    end_time    TIME NOT NULL,
    notes       TEXT,
    UNIQUE (staff_id, day_of_week, start_time)
);
CREATE INDEX IF NOT EXISTS idx_shifts_staff ON shifts(staff_id);

COMMIT;
-- Seed for the admin module — adds an admin user and a couple of staff
-- whose roles map to the new enum values. Idempotent.

BEGIN;

-- Admin user (PIN 1234). Skip if a row with that email already exists.
INSERT INTO staff (name, role, pin_hash, email, phone, hire_date, hourly_rate_cents, employment_status)
SELECT 'Admin', 'admin', crypt('1234', gen_salt('bf', 10)),
       'admin@babelhara.example', '(613) 555-0100', CURRENT_DATE, 0, 'active'
WHERE NOT EXISTS (SELECT 1 FROM staff WHERE email = 'admin@babelhara.example');

-- A hookah master and a cleaner so the role enum is exercised in the UI.
INSERT INTO staff (name, role, pin_hash, email, phone, hire_date, hourly_rate_cents, employment_status)
SELECT 'Hassan Hookah', 'hookah_master', crypt('2222', gen_salt('bf', 10)),
       'hassan@babelhara.example', '+1-613-555-0102', CURRENT_DATE - INTERVAL '90 days', 2500, 'active'
WHERE NOT EXISTS (SELECT 1 FROM staff WHERE email = 'hassan@babelhara.example');

INSERT INTO staff (name, role, pin_hash, email, phone, hire_date, hourly_rate_cents, employment_status)
SELECT 'Sami Cleaner', 'cleaner', crypt('3333', gen_salt('bf', 10)),
       'sami@babelhara.example', '+1-613-555-0103', CURRENT_DATE - INTERVAL '30 days', 1800, 'active'
WHERE NOT EXISTS (SELECT 1 FROM staff WHERE email = 'sami@babelhara.example');

-- Backfill new columns on existing staff (so the admin UI shows sensible defaults).
UPDATE staff SET hire_date = COALESCE(hire_date, created_at::date) WHERE hire_date IS NULL;
UPDATE staff SET employment_status = COALESCE(employment_status, 'active');

-- Two suppliers
INSERT INTO suppliers (name, contact_person, phone, email, address)
SELECT 'Mid-East Tobacco Co.', 'Karim Yusuf', '+1-613-555-0201',
       'karim@midtobacco.example', '120 Industrial Ave, Ottawa, ON'
WHERE NOT EXISTS (SELECT 1 FROM suppliers WHERE name = 'Mid-East Tobacco Co.');

INSERT INTO suppliers (name, contact_person, phone, email, address)
SELECT 'Capital Coal Imports',  'Lila Ahmed',  '+1-613-555-0202',
       'lila@coalimports.example', '88 Bayview Rd, Ottawa, ON'
WHERE NOT EXISTS (SELECT 1 FROM suppliers WHERE name = 'Capital Coal Imports');

-- A couple of sample customers
INSERT INTO customers (name, phone, loyalty_points)
SELECT 'Walk-in', '—', 0
WHERE NOT EXISTS (SELECT 1 FROM customers WHERE name = 'Walk-in');

INSERT INTO customers (name, phone, email, loyalty_points)
SELECT 'Ahmed Said', '+1-613-555-0301', 'ahmed.said@example.com', 60
WHERE NOT EXISTS (SELECT 1 FROM customers WHERE phone = '+1-613-555-0301');

INSERT INTO customers (name, phone, email, loyalty_points)
SELECT 'Lara K.', '+1-613-555-0302', 'lara.k@example.com', 25
WHERE NOT EXISTS (SELECT 1 FROM customers WHERE phone = '+1-613-555-0302');

-- A sample expense for "today" so the dashboard shows non-zero on first launch
INSERT INTO expenses (description, amount_cents, category, expense_date)
SELECT 'Bank St rent — partial', 250000, 'rent', CURRENT_DATE
WHERE NOT EXISTS (SELECT 1 FROM expenses WHERE description = 'Bank St rent — partial' AND expense_date = CURRENT_DATE);

COMMIT;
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
-- v2 seed. Mock data for the new features so the UI shows something useful.

BEGIN;

-- Default opening + closing checklists
INSERT INTO checklist_templates (name, items)
SELECT 'Opening', '[
  {"title":"Unlock front door and turn on lights","required":true},
  {"title":"Wipe down all tables","required":true},
  {"title":"Check coal stock","required":true},
  {"title":"Start ice machine and confirm running","required":true},
  {"title":"Sweep patio","required":false},
  {"title":"Set up music / DJ booth","required":false}
]'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM checklist_templates WHERE name = 'Opening');

INSERT INTO checklist_templates (name, items)
SELECT 'Closing', '[
  {"title":"Empty and wash all hoses","required":true},
  {"title":"Wipe down all tables and chairs","required":true},
  {"title":"Take out trash to back","required":true},
  {"title":"Count cash in register","required":true},
  {"title":"Set alarm and lock front door","required":true}
]'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM checklist_templates WHERE name = 'Closing');

-- Floor-plan positions for the existing 10 tables (3 cols x 4 rows-ish)
UPDATE tables SET floor_x = 0, floor_y = 0 WHERE label = 'T1' AND floor_x IS NULL;
UPDATE tables SET floor_x = 1, floor_y = 0 WHERE label = 'T2' AND floor_x IS NULL;
UPDATE tables SET floor_x = 2, floor_y = 0 WHERE label = 'T3' AND floor_x IS NULL;
UPDATE tables SET floor_x = 0, floor_y = 1 WHERE label = 'T4' AND floor_x IS NULL;
UPDATE tables SET floor_x = 1, floor_y = 1 WHERE label = 'T5' AND floor_x IS NULL;
UPDATE tables SET floor_x = 2, floor_y = 1 WHERE label = 'T6' AND floor_x IS NULL;
UPDATE tables SET floor_x = 0, floor_y = 2 WHERE label = 'Booth A' AND floor_x IS NULL;
UPDATE tables SET floor_x = 1, floor_y = 2 WHERE label = 'Booth B' AND floor_x IS NULL;
UPDATE tables SET floor_x = 0, floor_y = 3 WHERE label = 'Patio 1' AND floor_x IS NULL;
UPDATE tables SET floor_x = 1, floor_y = 3 WHERE label = 'Patio 2' AND floor_x IS NULL;

-- A couple of mock revenue transactions over the past week (so dashboard/P&L isn't empty)
INSERT INTO revenue_transactions (amount_cents, payment_method, transaction_date, notes)
SELECT (RANDOM()*8000 + 2000)::int, methods.m,
       CURRENT_DATE - (g.i || ' days')::interval,
       'Seeded sample'
  FROM generate_series(0, 6) AS g(i),
       (VALUES ('cash'),('card'),('mobile')) AS methods(m)
  WHERE NOT EXISTS (
    SELECT 1 FROM revenue_transactions
     WHERE notes = 'Seeded sample'
       AND transaction_date = CURRENT_DATE - (g.i || ' days')::interval
       AND payment_method = methods.m
  );

-- A couple of feedback rows
INSERT INTO customer_feedback (rating, comment, created_at)
SELECT 5, 'Best hookah in Ottawa, mint tea is unreal.', NOW() - INTERVAL '2 days'
WHERE NOT EXISTS (SELECT 1 FROM customer_feedback WHERE comment LIKE 'Best hookah in Ottawa%');

INSERT INTO customer_feedback (rating, comment, created_at)
SELECT 4, 'Great vibe, service was a touch slow on a Friday but worth it.', NOW() - INTERVAL '5 days'
WHERE NOT EXISTS (SELECT 1 FROM customer_feedback WHERE comment LIKE 'Great vibe, service%');

-- A maintenance log
INSERT INTO maintenance_logs (equipment_name, description, status)
SELECT 'Patio heater #2', 'Pilot light intermittent — needs inspection.', 'pending'
WHERE NOT EXISTS (SELECT 1 FROM maintenance_logs WHERE equipment_name = 'Patio heater #2');

COMMIT;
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
-- 010_payment_messages.sql
-- Adds: payment_status on orders, manager_messages table.
-- Idempotent.

BEGIN;

-- Payment status on orders (set after close, separate from order lifecycle)
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS payment_status VARCHAR(10)
        CHECK (payment_status IS NULL OR payment_status IN ('paid','void'));

-- Manager messages (waiter → manager inbox)
CREATE TABLE IF NOT EXISTS manager_messages (
    id          SERIAL PRIMARY KEY,
    sender_id   INTEGER REFERENCES staff(id) ON DELETE SET NULL,
    message     TEXT        NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_read     BOOLEAN     NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_mgr_messages_read    ON manager_messages (is_read);
CREATE INDEX IF NOT EXISTS idx_mgr_messages_created ON manager_messages (created_at DESC);

COMMIT;
-- 011_loan_payment.sql
-- Adds 'loan' as a payment method (On Account / credit tab).
-- Keeps 'mobile' for backward compatibility.

BEGIN;

ALTER TABLE revenue_transactions
    DROP CONSTRAINT IF EXISTS revenue_transactions_payment_method_check;

ALTER TABLE revenue_transactions
    ADD CONSTRAINT revenue_transactions_payment_method_check
    CHECK (payment_method IN ('cash','card','mobile','loan','other'));

-- Also add to orders table if we ever record payment method there
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS payment_method VARCHAR(20)
    CHECK (payment_method IS NULL OR payment_method IN ('cash','card','mobile','loan','other'));

COMMIT;
-- 012_hst_payment.sql
-- Adds HST tax columns to orders and seeds hst_rate in lounge_settings.

BEGIN;

-- HST fields on orders (populated at payment time, not at close time)
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS hst_tax_cents    INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS final_total_cents INTEGER NOT NULL DEFAULT 0;

-- Seed HST rate (Ontario 13%) — only inserts if key doesn't exist
INSERT INTO lounge_settings (key, value)
VALUES ('hst_rate', '13')
ON CONFLICT (key) DO NOTHING;

COMMIT;
-- Payroll v2: support hourly and monthly pay types.

-- Add pay_type + salary_amount to staff.
ALTER TABLE staff
  ADD COLUMN IF NOT EXISTS pay_type      VARCHAR(10) DEFAULT 'hourly'
    CHECK (pay_type IN ('hourly','monthly')),
  ADD COLUMN IF NOT EXISTS salary_amount DECIMAL(10,2);

-- Backfill salary_amount from existing hourly_rate_cents.
UPDATE staff
   SET salary_amount = ROUND(hourly_rate_cents / 100.0, 2)
 WHERE salary_amount IS NULL AND hourly_rate_cents IS NOT NULL;

-- Extend the payroll table with the new columns.
ALTER TABLE payroll
  ADD COLUMN IF NOT EXISTS pay_type      VARCHAR(10) DEFAULT 'hourly'
    CHECK (pay_type IN ('hourly','monthly')),
  ADD COLUMN IF NOT EXISTS salary_amount DECIMAL(10,2);

-- Backfill pay_type + salary_amount on existing rows.
UPDATE payroll
   SET pay_type      = 'hourly',
       salary_amount = ROUND(hourly_rate_cents / 100.0, 2)
 WHERE pay_type IS NULL;
-- Add default_day_off to staff table.
-- 0 = Sunday, 1 = Monday, …, 6 = Saturday. NULL = no fixed day off.
ALTER TABLE staff
  ADD COLUMN IF NOT EXISTS default_day_off INTEGER
    CHECK (default_day_off IS NULL OR (default_day_off >= 0 AND default_day_off <= 6));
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
-- 016_loyalty.sql — Customer loyalty & feedback system
-- Idempotent: safe to re-run.

-- Add customer_id to orders (waiter assigns customer to a tab)
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);

-- Add pin_hash to customers for self-service portal auth
ALTER TABLE customers
  ADD COLUMN IF NOT EXISTS pin_hash VARCHAR(100);

-- Extend customer_feedback with type and status
ALTER TABLE customer_feedback
  ADD COLUMN IF NOT EXISTS type VARCHAR(20)
    CHECK (type IN ('complaint','suggestion','praise')),
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'new'
    CHECK (status IN ('new','read','resolved'));

-- Backfill existing feedback rows so NOT NULL-like usage is safe
UPDATE customer_feedback SET type = 'praise', status = 'new' WHERE type IS NULL;

-- Loyalty transactions (linked to orders, since payment = order close)
CREATE TABLE IF NOT EXISTS loyalty_transactions (
  id           SERIAL PRIMARY KEY,
  customer_id  INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  order_id     INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  points_change INTEGER NOT NULL,
  description  TEXT,
  created_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_loyalty_tx_customer ON loyalty_transactions(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_loyalty_tx_order    ON loyalty_transactions(order_id);

-- Redemption codes (customer exchanges points for a free hookah)
CREATE TABLE IF NOT EXISTS redemptions (
  id           SERIAL PRIMARY KEY,
  customer_id  INTEGER NOT NULL REFERENCES customers(id),
  points_used  INTEGER NOT NULL,
  code         VARCHAR(20) UNIQUE NOT NULL,
  order_id     INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  status       VARCHAR(20) DEFAULT 'pending'
    CHECK (status IN ('pending','applied','cancelled')),
  created_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  applied_at   TIMESTAMP WITH TIME ZONE
);
CREATE INDEX IF NOT EXISTS idx_redemptions_customer ON redemptions(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_redemptions_code     ON redemptions(code);

-- Loyalty program settings
INSERT INTO lounge_settings (key, value) VALUES
  ('points_per_amount',           '20'),
  ('points_required_free_hookah', '10')
ON CONFLICT (key) DO NOTHING;
-- Floor layout: areas → zones → tables, waiter zone assignments.

CREATE TABLE IF NOT EXISTS areas (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(50) NOT NULL,
  display_order INTEGER     NOT NULL DEFAULT 0,
  created_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS zones (
  id            SERIAL PRIMARY KEY,
  area_id       INTEGER NOT NULL REFERENCES areas(id)  ON DELETE CASCADE,
  name          VARCHAR(50) NOT NULL,
  display_order INTEGER     NOT NULL DEFAULT 0,
  created_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS waiter_zones (
  id          SERIAL PRIMARY KEY,
  staff_id    INTEGER NOT NULL REFERENCES staff(id)  ON DELETE CASCADE,
  zone_id     INTEGER NOT NULL REFERENCES zones(id)  ON DELETE CASCADE,
  UNIQUE (staff_id, zone_id)
);

-- Add zone link to tables (label already exists).
ALTER TABLE tables
  ADD COLUMN IF NOT EXISTS zone_id INTEGER REFERENCES zones(id) ON DELETE SET NULL;
-- Add optional description to zones (displayed as "Area" in the UI).
ALTER TABLE zones
  ADD COLUMN IF NOT EXISTS description VARCHAR(100);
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
-- Per-table waiter assignment (more granular than zone-level).
CREATE TABLE IF NOT EXISTS waiter_tables (
  id          SERIAL  PRIMARY KEY,
  staff_id    INTEGER NOT NULL REFERENCES staff(id)  ON DELETE CASCADE,
  table_id    INTEGER NOT NULL REFERENCES tables(id) ON DELETE CASCADE,
  zone_id     INTEGER          REFERENCES zones(id)  ON DELETE CASCADE,
  UNIQUE (staff_id, table_id)
);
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
-- Inventory expansion: new categories, condition tracking, equipment log, seed data.

BEGIN;

-- ── 1. Widen the category constraint ─────────────────────────────────────────

ALTER TABLE inventory_items DROP CONSTRAINT IF EXISTS inventory_category_check;
ALTER TABLE inventory_items DROP CONSTRAINT IF EXISTS inventory_items_category_check;
ALTER TABLE inventory_items
  ADD CONSTRAINT inventory_items_category_check
  CHECK (category IN (
    'tobacco','coal','hose','bowl','accessory','cleaning','beverage','snack',
    'kitchen','toilet','shisha','mainroom','uniforms','office','outdoor','other'
  ));

-- ── 2. Condition tracking columns ─────────────────────────────────────────────

ALTER TABLE inventory_items
  ADD COLUMN IF NOT EXISTS condition VARCHAR(20) NOT NULL DEFAULT 'good'
    CHECK (condition IN ('good','needs_repair','broken','under_maintenance'));

ALTER TABLE inventory_items
  ADD COLUMN IF NOT EXISTS last_maintenance_date DATE;

ALTER TABLE inventory_items
  ADD COLUMN IF NOT EXISTS location VARCHAR(100);

-- ── 3. Condition change log ───────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS equipment_condition_log (
  id            SERIAL PRIMARY KEY,
  item_id       INTEGER NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  old_condition VARCHAR(20),
  new_condition VARCHAR(20) NOT NULL,
  changed_by    INTEGER REFERENCES staff(id) ON DELETE SET NULL,
  notes         TEXT,
  changed_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_condition_log_item ON equipment_condition_log(item_id, changed_at DESC);

-- ── 4. Seed new category items ────────────────────────────────────────────────
-- Uses name UNIQUE — inserts only if name doesn't exist.

INSERT INTO inventory_items (name, unit, category, current_stock, reorder_threshold, reorder_quantity, consume_per_order, condition) VALUES
  -- Kitchen consumables
  ('Dish Soap',           'bottle', 'kitchen', 5,  2,  5,  1, 'good'),
  ('Sanitizer',           'bottle', 'kitchen', 10, 3,  10, 1, 'good'),
  ('Kitchen Cloths',      'pack',   'kitchen', 5,  2,  5,  1, 'good'),
  ('Paper Towels',        'roll',   'kitchen', 20, 5,  20, 2, 'good'),
  ('Garbage Bags',        'pack',   'kitchen', 10, 3,  10, 1, 'good'),
  ('Glasses (set)',       'set',    'kitchen', 8,  2,  4,  0, 'good'),
  ('Plates',              'unit',   'kitchen', 30, 10, 10, 0, 'good'),
  ('Cutlery Set',         'set',    'kitchen', 10, 3,  5,  0, 'good'),
  ('Serving Trays',       'unit',   'kitchen', 8,  2,  4,  0, 'good'),
  ('Cutting Board',       'unit',   'kitchen', 3,  1,  2,  0, 'good'),
  ('Napkins',             'pack',   'kitchen', 20, 5,  20, 1, 'good'),
  ('Takeout Containers',  'pack',   'kitchen', 15, 5,  15, 1, 'good'),
  -- Kitchen equipment
  ('Coffee Machine',      'unit',   'kitchen', 1,  1,  1,  0, 'good'),
  ('Ice Maker',           'unit',   'kitchen', 1,  1,  1,  0, 'good'),
  ('Refrigerator',        'unit',   'kitchen', 2,  1,  1,  0, 'good'),
  ('Stove',               'unit',   'kitchen', 1,  1,  1,  0, 'good'),
  ('Microwave',           'unit',   'kitchen', 1,  1,  1,  0, 'good'),
  ('Blender',             'unit',   'kitchen', 1,  1,  1,  0, 'good'),
  -- Toilet consumables
  ('Soap Refill',         'bottle', 'toilet',  10, 3,  10, 1, 'good'),
  ('Toilet Paper',        'roll',   'toilet',  30, 10, 30, 2, 'good'),
  ('Toilet Paper Towels', 'roll',   'toilet',  20, 5,  20, 2, 'good'),
  ('Air Freshener Refill','bottle', 'toilet',  5,  2,  5,  1, 'good'),
  ('Disinfectant',        'bottle', 'toilet',  5,  2,  5,  1, 'good'),
  -- Toilet equipment
  ('Hand Dryer',          'unit',   'toilet',  2,  1,  1,  0, 'good'),
  ('Soap Dispenser',      'unit',   'toilet',  2,  1,  1,  0, 'good'),
  ('Mop',                 'unit',   'toilet',  2,  1,  2,  0, 'good'),
  ('Bucket',              'unit',   'toilet',  2,  1,  2,  0, 'good'),
  -- Shisha add-ons (some may already exist)
  ('Hookah Pipe (full set)', 'unit','shisha',  10, 5,  5,  0, 'good'),
  ('Charcoal Burner',     'unit',   'shisha',  3,  1,  2,  0, 'good'),
  ('Tongs',               'unit',   'shisha',  10, 3,  5,  0, 'good'),
  ('Foil Roll',           'roll',   'shisha',  10, 3,  10, 1, 'good'),
  ('Mouth Tips (box)',    'box',    'shisha',  10, 3,  10, 1, 'good'),
  ('Cleaning Brush',      'unit',   'shisha',  10, 3,  5,  0, 'good'),
  ('LED Base',            'unit',   'shisha',  5,  2,  3,  0, 'good'),
  ('Ice Hose',            'unit',   'shisha',  5,  2,  3,  0, 'good'),
  ('Fruit Head',          'unit',   'shisha',  10, 3,  5,  0, 'good'),
  -- Main Room equipment
  ('Table',               'unit',   'mainroom',20, 5,  5,  0, 'good'),
  ('Chair',               'unit',   'mainroom',80,10, 10,  0, 'good'),
  ('Sofa',                'unit',   'mainroom',10, 2,  2,  0, 'good'),
  ('Cushion',             'unit',   'mainroom',40, 5, 10,  0, 'good'),
  ('Curtains',            'set',    'mainroom', 5, 1,  2,  0, 'good'),
  ('TV',                  'unit',   'mainroom', 3, 1,  1,  0, 'good'),
  ('Speaker',             'unit',   'mainroom', 4, 1,  2,  0, 'good'),
  ('Amplifier',           'unit',   'mainroom', 1, 1,  1,  0, 'good'),
  ('AC Unit',             'unit',   'mainroom', 3, 1,  1,  0, 'good'),
  ('Fan',                 'unit',   'mainroom', 4, 1,  2,  0, 'good'),
  ('Fire Extinguisher',   'unit',   'mainroom', 3, 1,  2,  0, 'good'),
  ('First Aid Kit',       'unit',   'mainroom', 2, 1,  1,  0, 'good'),
  ('Smoke Detector',      'unit',   'mainroom', 4, 1,  2,  0, 'good'),
  -- Uniforms
  ('Waiter Shirt',        'unit',   'uniforms', 10, 2,  5,  0, 'good'),
  ('Apron',               'unit',   'uniforms', 10, 2,  5,  0, 'good'),
  ('Chef Jacket',         'unit',   'uniforms', 5,  1,  3,  0, 'good'),
  -- Office
  ('Printer',             'unit',   'office',   1,  1,  1,  0, 'good'),
  ('A4 Paper Ream',       'ream',   'office',   5,  2,  5,  0, 'good'),
  ('Stapler',             'unit',   'office',   2,  1,  1,  0, 'good'),
  ('Receipt Roll',        'roll',   'office',   10, 3, 10,  0, 'good'),
  -- Outdoor
  ('Patio Chair',         'unit',   'outdoor',  12, 4,  4,  0, 'good'),
  ('Patio Table',         'unit',   'outdoor',  4,  1,  2,  0, 'good'),
  ('Umbrella',            'unit',   'outdoor',  4,  1,  2,  0, 'good'),
  ('Outdoor Heater',      'unit',   'outdoor',  2,  1,  1,  0, 'good')
ON CONFLICT (name) DO NOTHING;

COMMIT;
-- Performance indexes — safe to run multiple times (IF NOT EXISTS).
-- Targets the most frequently-queried foreign keys and filter columns.

-- Orders
CREATE INDEX IF NOT EXISTS idx_orders_table_id    ON orders(table_id);
CREATE INDEX IF NOT EXISTS idx_orders_opened_by   ON orders(opened_by);
CREATE INDEX IF NOT EXISTS idx_orders_status       ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_closed_at    ON orders(closed_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_customer_id  ON orders(customer_id);

-- Order items
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);

-- Attendance
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(clocked_in_at DESC);

-- Inventory
CREATE INDEX IF NOT EXISTS idx_inventory_category  ON inventory_items(category);
CREATE INDEX IF NOT EXISTS idx_inventory_low_stock ON inventory_items(current_stock, reorder_threshold);

-- Cleaning
CREATE INDEX IF NOT EXISTS idx_cleaning_logs_zone    ON cleaning_logs(zone_id, cleaned_at DESC);
CREATE INDEX IF NOT EXISTS idx_cleaning_assign_date  ON cleaning_assignments(shift_date, zone_id);
CREATE INDEX IF NOT EXISTS idx_cleaning_assign_staff ON cleaning_assignments(staff_id, shift_date);
CREATE INDEX IF NOT EXISTS idx_cleaning_req_status   ON cleaning_requests(status, created_at DESC);

-- Loyalty
CREATE INDEX IF NOT EXISTS idx_loyalty_customer ON loyalty_transactions(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_redemptions_customer ON redemptions(customer_id);

-- Customer feedback
CREATE INDEX IF NOT EXISTS idx_feedback_customer ON customer_feedback(customer_id);
CREATE INDEX IF NOT EXISTS idx_feedback_status   ON customer_feedback(status, created_at DESC);

-- Tables / zones
CREATE INDEX IF NOT EXISTS idx_tables_zone_id   ON tables(zone_id);
CREATE INDEX IF NOT EXISTS idx_tables_status    ON tables(status);

-- Waiter assignments
CREATE INDEX IF NOT EXISTS idx_waiter_tables_staff   ON waiter_tables(staff_id);
CREATE INDEX IF NOT EXISTS idx_waiter_tables_zone    ON waiter_tables(zone_id);

-- Audit log (uses changed_at not created_at)
CREATE INDEX IF NOT EXISTS idx_audit_log_action_at ON audit_log(action, changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_table      ON audit_log(table_name, changed_at DESC);

-- Expenses, reservations
CREATE INDEX IF NOT EXISTS idx_expenses_date   ON expenses(expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_reservations_date ON reservations(reservation_date DESC);

-- Employee documents
CREATE INDEX IF NOT EXISTS idx_employee_docs_staff ON employee_documents(staff_id);

-- Zone checklists
CREATE INDEX IF NOT EXISTS idx_zone_checklists_zone ON zone_checklists(zone_id, task_order);
-- Tiered loyalty points brackets (replaces flat points_per_amount).
-- Run once: inserts defaults only if the keys don't already exist.

INSERT INTO lounge_settings (key, value)
VALUES
  ('points_brackets', '[
    {"min":0,  "max":19.99,"points":0},
    {"min":20, "max":39.99,"points":1},
    {"min":40, "max":59.99,"points":2},
    {"min":60, "max":79.99,"points":3},
    {"min":80, "max":99.99,"points":4},
    {"min":100,"max":null, "points":5,"overflow_per_20":1}
  ]'),
  ('points_for_free_hookah', '20'),
  ('free_hookah_item_id',    '')
ON CONFLICT (key) DO NOTHING;
-- Add amount_spent_cents to loyalty_transactions so history shows
-- how much was spent on each visit alongside points earned.
ALTER TABLE loyalty_transactions
  ADD COLUMN IF NOT EXISTS amount_spent_cents INTEGER NOT NULL DEFAULT 0;
-- Add optional image_url to menu_items.
ALTER TABLE menu_items
  ADD COLUMN IF NOT EXISTS image_url VARCHAR(255);
-- 026: menu availability + flavor groups (sub-categories)
-- Run once in psql:  \i migrations/026_menu_availability.sql

-- 1. Add description to existing top-level menu_categories
ALTER TABLE menu_categories ADD COLUMN IF NOT EXISTS description TEXT;

-- 2. New sub-category table for grouping flavors (Classic, Premium, etc.)
CREATE TABLE IF NOT EXISTS menu_flavor_groups (
    id            SERIAL PRIMARY KEY,
    name          VARCHAR(50)  NOT NULL,
    description   TEXT,
    display_order INTEGER      DEFAULT 0,
    is_active     BOOLEAN      DEFAULT TRUE,
    created_at    TIMESTAMP    DEFAULT NOW()
);

INSERT INTO menu_flavor_groups (name, display_order)
VALUES ('Classic Flavors', 1), ('Premium Flavors', 2)
ON CONFLICT DO NOTHING;

-- 3. Add flavor_group_id + availability to menu_items
ALTER TABLE menu_items
    ADD COLUMN IF NOT EXISTS flavor_group_id INTEGER REFERENCES menu_flavor_groups(id) ON DELETE SET NULL;

ALTER TABLE menu_items
    ADD COLUMN IF NOT EXISTS availability VARCHAR(20) DEFAULT 'in_stock'
        CHECK (availability IN ('in_stock','out_of_stock','coming_soon'));

-- 4. Migrate old is_available boolean → new availability column
UPDATE menu_items
   SET availability = CASE WHEN is_available THEN 'in_stock' ELSE 'out_of_stock' END
 WHERE availability IS NULL;
