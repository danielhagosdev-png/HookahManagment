-- 011_loan_payment.sql
-- Adds 'loan' as a payment method (On Account / credit tab).
-- Keeps 'mobile' for backward compatibility.

BEGIN;

ALTER TABLE revenue_transactions
    DROP CONSTRAINT IF EXISTS revenue_transactions_payment_method_check;

ALTER TABLE revenue_transactions
    ADD CONSTRAINT revenue_transactions_payment_method_check
    CHECK (payment_method IN ('cash','card','mobile','loan','other'));

-- Also add to orders table if we ever record payment method there
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS payment_method VARCHAR(20)
    CHECK (payment_method IS NULL OR payment_method IN ('cash','card','mobile','loan','other'));

COMMIT;
