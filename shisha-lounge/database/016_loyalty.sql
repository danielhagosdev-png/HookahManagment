-- 016_loyalty.sql — Customer loyalty & feedback system
-- Idempotent: safe to re-run.

-- Add customer_id to orders (waiter assigns customer to a tab)
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);

-- Add pin_hash to customers for self-service portal auth
ALTER TABLE customers
  ADD COLUMN IF NOT EXISTS pin_hash VARCHAR(100);

-- Extend customer_feedback with type and status
ALTER TABLE customer_feedback
  ADD COLUMN IF NOT EXISTS type VARCHAR(20)
    CHECK (type IN ('complaint','suggestion','praise')),
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'new'
    CHECK (status IN ('new','read','resolved'));

-- Backfill existing feedback rows so NOT NULL-like usage is safe
UPDATE customer_feedback SET type = 'praise', status = 'new' WHERE type IS NULL;

-- Loyalty transactions (linked to orders, since payment = order close)
CREATE TABLE IF NOT EXISTS loyalty_transactions (
  id           SERIAL PRIMARY KEY,
  customer_id  INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  order_id     INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  points_change INTEGER NOT NULL,
  description  TEXT,
  created_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_loyalty_tx_customer ON loyalty_transactions(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_loyalty_tx_order    ON loyalty_transactions(order_id);

-- Redemption codes (customer exchanges points for a free hookah)
CREATE TABLE IF NOT EXISTS redemptions (
  id           SERIAL PRIMARY KEY,
  customer_id  INTEGER NOT NULL REFERENCES customers(id),
  points_used  INTEGER NOT NULL,
  code         VARCHAR(20) UNIQUE NOT NULL,
  order_id     INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  status       VARCHAR(20) DEFAULT 'pending'
    CHECK (status IN ('pending','applied','cancelled')),
  created_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  applied_at   TIMESTAMP WITH TIME ZONE
);
CREATE INDEX IF NOT EXISTS idx_redemptions_customer ON redemptions(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_redemptions_code     ON redemptions(code);

-- Loyalty program settings
INSERT INTO lounge_settings (key, value) VALUES
  ('points_per_amount',           '20'),
  ('points_required_free_hookah', '10')
ON CONFLICT (key) DO NOTHING;
