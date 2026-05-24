-- Seed for the admin module — adds an admin user and a couple of staff
-- whose roles map to the new enum values. Idempotent.

BEGIN;

-- Admin user (PIN 1234). Skip if a row with that email already exists.
INSERT INTO staff (name, role, pin_hash, email, phone, hire_date, hourly_rate_cents, employment_status)
SELECT 'Admin', 'admin', crypt('1234', gen_salt('bf', 10)),
       'admin@babelhara.example', '(613) 555-0100', CURRENT_DATE, 0, 'active'
WHERE NOT EXISTS (SELECT 1 FROM staff WHERE email = 'admin@babelhara.example');

-- A hookah master and a cleaner so the role enum is exercised in the UI.
INSERT INTO staff (name, role, pin_hash, email, phone, hire_date, hourly_rate_cents, employment_status)
SELECT 'Hassan Hookah', 'hookah_master', crypt('2222', gen_salt('bf', 10)),
       'hassan@babelhara.example', '+1-613-555-0102', CURRENT_DATE - INTERVAL '90 days', 2500, 'active'
WHERE NOT EXISTS (SELECT 1 FROM staff WHERE email = 'hassan@babelhara.example');

INSERT INTO staff (name, role, pin_hash, email, phone, hire_date, hourly_rate_cents, employment_status)
SELECT 'Sami Cleaner', 'cleaner', crypt('3333', gen_salt('bf', 10)),
       'sami@babelhara.example', '+1-613-555-0103', CURRENT_DATE - INTERVAL '30 days', 1800, 'active'
WHERE NOT EXISTS (SELECT 1 FROM staff WHERE email = 'sami@babelhara.example');

-- Backfill new columns on existing staff (so the admin UI shows sensible defaults).
UPDATE staff SET hire_date = COALESCE(hire_date, created_at::date) WHERE hire_date IS NULL;
UPDATE staff SET employment_status = COALESCE(employment_status, 'active');

-- Two suppliers
INSERT INTO suppliers (name, contact_person, phone, email, address)
SELECT 'Mid-East Tobacco Co.', 'Karim Yusuf', '+1-613-555-0201',
       'karim@midtobacco.example', '120 Industrial Ave, Ottawa, ON'
WHERE NOT EXISTS (SELECT 1 FROM suppliers WHERE name = 'Mid-East Tobacco Co.');

INSERT INTO suppliers (name, contact_person, phone, email, address)
SELECT 'Capital Coal Imports',  'Lila Ahmed',  '+1-613-555-0202',
       'lila@coalimports.example', '88 Bayview Rd, Ottawa, ON'
WHERE NOT EXISTS (SELECT 1 FROM suppliers WHERE name = 'Capital Coal Imports');

-- A couple of sample customers
INSERT INTO customers (name, phone, loyalty_points)
SELECT 'Walk-in', '—', 0
WHERE NOT EXISTS (SELECT 1 FROM customers WHERE name = 'Walk-in');

INSERT INTO customers (name, phone, email, loyalty_points)
SELECT 'Ahmed Said', '+1-613-555-0301', 'ahmed.said@example.com', 60
WHERE NOT EXISTS (SELECT 1 FROM customers WHERE phone = '+1-613-555-0301');

INSERT INTO customers (name, phone, email, loyalty_points)
SELECT 'Lara K.', '+1-613-555-0302', 'lara.k@example.com', 25
WHERE NOT EXISTS (SELECT 1 FROM customers WHERE phone = '+1-613-555-0302');

-- A sample expense for "today" so the dashboard shows non-zero on first launch
INSERT INTO expenses (description, amount_cents, category, expense_date)
SELECT 'Bank St rent — partial', 250000, 'rent', CURRENT_DATE
WHERE NOT EXISTS (SELECT 1 FROM expenses WHERE description = 'Bank St rent — partial' AND expense_date = CURRENT_DATE);

COMMIT;
