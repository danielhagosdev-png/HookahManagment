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
