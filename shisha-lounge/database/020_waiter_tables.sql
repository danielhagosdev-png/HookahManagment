-- Per-table waiter assignment (more granular than zone-level).
CREATE TABLE IF NOT EXISTS waiter_tables (
  id          SERIAL  PRIMARY KEY,
  staff_id    INTEGER NOT NULL REFERENCES staff(id)  ON DELETE CASCADE,
  table_id    INTEGER NOT NULL REFERENCES tables(id) ON DELETE CASCADE,
  zone_id     INTEGER          REFERENCES zones(id)  ON DELETE CASCADE,
  UNIQUE (staff_id, table_id)
);
