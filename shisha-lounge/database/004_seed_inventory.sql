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
