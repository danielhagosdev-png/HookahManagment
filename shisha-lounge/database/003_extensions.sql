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
