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
