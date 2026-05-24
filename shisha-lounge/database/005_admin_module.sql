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
