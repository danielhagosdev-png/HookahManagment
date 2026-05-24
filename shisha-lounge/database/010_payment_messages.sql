-- 010_payment_messages.sql
-- Adds: payment_status on orders, manager_messages table.
-- Idempotent.

BEGIN;

-- Payment status on orders (set after close, separate from order lifecycle)
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS payment_status VARCHAR(10)
        CHECK (payment_status IS NULL OR payment_status IN ('paid','void'));

-- Manager messages (waiter → manager inbox)
CREATE TABLE IF NOT EXISTS manager_messages (
    id          SERIAL PRIMARY KEY,
    sender_id   INTEGER REFERENCES staff(id) ON DELETE SET NULL,
    message     TEXT        NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_read     BOOLEAN     NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_mgr_messages_read    ON manager_messages (is_read);
CREATE INDEX IF NOT EXISTS idx_mgr_messages_created ON manager_messages (created_at DESC);

COMMIT;
