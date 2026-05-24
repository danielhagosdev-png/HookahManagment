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
