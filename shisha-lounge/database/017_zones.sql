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
