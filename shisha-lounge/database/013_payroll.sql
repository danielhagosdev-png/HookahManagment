-- Payroll v2: support hourly and monthly pay types.

-- Add pay_type + salary_amount to staff.
ALTER TABLE staff
  ADD COLUMN IF NOT EXISTS pay_type      VARCHAR(10) DEFAULT 'hourly'
    CHECK (pay_type IN ('hourly','monthly')),
  ADD COLUMN IF NOT EXISTS salary_amount DECIMAL(10,2);

-- Backfill salary_amount from existing hourly_rate_cents.
UPDATE staff
   SET salary_amount = ROUND(hourly_rate_cents / 100.0, 2)
 WHERE salary_amount IS NULL AND hourly_rate_cents IS NOT NULL;

-- Extend the payroll table with the new columns.
ALTER TABLE payroll
  ADD COLUMN IF NOT EXISTS pay_type      VARCHAR(10) DEFAULT 'hourly'
    CHECK (pay_type IN ('hourly','monthly')),
  ADD COLUMN IF NOT EXISTS salary_amount DECIMAL(10,2);

-- Backfill pay_type + salary_amount on existing rows.
UPDATE payroll
   SET pay_type      = 'hourly',
       salary_amount = ROUND(hourly_rate_cents / 100.0, 2)
 WHERE pay_type IS NULL;
