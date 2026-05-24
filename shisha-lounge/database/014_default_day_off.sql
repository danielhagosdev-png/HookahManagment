-- Add default_day_off to staff table.
-- 0 = Sunday, 1 = Monday, …, 6 = Saturday. NULL = no fixed day off.
ALTER TABLE staff
  ADD COLUMN IF NOT EXISTS default_day_off INTEGER
    CHECK (default_day_off IS NULL OR (default_day_off >= 0 AND default_day_off <= 6));
