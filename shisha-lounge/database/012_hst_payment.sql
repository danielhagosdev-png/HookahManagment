-- 012_hst_payment.sql
-- Adds HST tax columns to orders and seeds hst_rate in lounge_settings.

BEGIN;

-- HST fields on orders (populated at payment time, not at close time)
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS hst_tax_cents    INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS final_total_cents INTEGER NOT NULL DEFAULT 0;

-- Seed HST rate (Ontario 13%) — only inserts if key doesn't exist
INSERT INTO lounge_settings (key, value)
VALUES ('hst_rate', '13')
ON CONFLICT (key) DO NOTHING;

COMMIT;
