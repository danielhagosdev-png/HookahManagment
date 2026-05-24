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
