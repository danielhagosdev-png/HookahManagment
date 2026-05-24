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
