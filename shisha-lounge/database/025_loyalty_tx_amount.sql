-- Add amount_spent_cents to loyalty_transactions so history shows
-- how much was spent on each visit alongside points earned.
ALTER TABLE loyalty_transactions
  ADD COLUMN IF NOT EXISTS amount_spent_cents INTEGER NOT NULL DEFAULT 0;
