-- Add optional description to zones (displayed as "Area" in the UI).
ALTER TABLE zones
  ADD COLUMN IF NOT EXISTS description VARCHAR(100);
