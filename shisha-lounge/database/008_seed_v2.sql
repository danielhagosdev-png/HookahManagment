-- v2 seed. Mock data for the new features so the UI shows something useful.

BEGIN;

-- Default opening + closing checklists
INSERT INTO checklist_templates (name, items)
SELECT 'Opening', '[
  {"title":"Unlock front door and turn on lights","required":true},
  {"title":"Wipe down all tables","required":true},
  {"title":"Check coal stock","required":true},
  {"title":"Start ice machine and confirm running","required":true},
  {"title":"Sweep patio","required":false},
  {"title":"Set up music / DJ booth","required":false}
]'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM checklist_templates WHERE name = 'Opening');

INSERT INTO checklist_templates (name, items)
SELECT 'Closing', '[
  {"title":"Empty and wash all hoses","required":true},
  {"title":"Wipe down all tables and chairs","required":true},
  {"title":"Take out trash to back","required":true},
  {"title":"Count cash in register","required":true},
  {"title":"Set alarm and lock front door","required":true}
]'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM checklist_templates WHERE name = 'Closing');

-- Floor-plan positions for the existing 10 tables (3 cols x 4 rows-ish)
UPDATE tables SET floor_x = 0, floor_y = 0 WHERE label = 'T1' AND floor_x IS NULL;
UPDATE tables SET floor_x = 1, floor_y = 0 WHERE label = 'T2' AND floor_x IS NULL;
UPDATE tables SET floor_x = 2, floor_y = 0 WHERE label = 'T3' AND floor_x IS NULL;
UPDATE tables SET floor_x = 0, floor_y = 1 WHERE label = 'T4' AND floor_x IS NULL;
UPDATE tables SET floor_x = 1, floor_y = 1 WHERE label = 'T5' AND floor_x IS NULL;
UPDATE tables SET floor_x = 2, floor_y = 1 WHERE label = 'T6' AND floor_x IS NULL;
UPDATE tables SET floor_x = 0, floor_y = 2 WHERE label = 'Booth A' AND floor_x IS NULL;
UPDATE tables SET floor_x = 1, floor_y = 2 WHERE label = 'Booth B' AND floor_x IS NULL;
UPDATE tables SET floor_x = 0, floor_y = 3 WHERE label = 'Patio 1' AND floor_x IS NULL;
UPDATE tables SET floor_x = 1, floor_y = 3 WHERE label = 'Patio 2' AND floor_x IS NULL;

-- A couple of mock revenue transactions over the past week (so dashboard/P&L isn't empty)
INSERT INTO revenue_transactions (amount_cents, payment_method, transaction_date, notes)
SELECT (RANDOM()*8000 + 2000)::int, methods.m,
       CURRENT_DATE - (g.i || ' days')::interval,
       'Seeded sample'
  FROM generate_series(0, 6) AS g(i),
       (VALUES ('cash'),('card'),('mobile')) AS methods(m)
  WHERE NOT EXISTS (
    SELECT 1 FROM revenue_transactions
     WHERE notes = 'Seeded sample'
       AND transaction_date = CURRENT_DATE - (g.i || ' days')::interval
       AND payment_method = methods.m
  );

-- A couple of feedback rows
INSERT INTO customer_feedback (rating, comment, created_at)
SELECT 5, 'Best hookah in Ottawa, mint tea is unreal.', NOW() - INTERVAL '2 days'
WHERE NOT EXISTS (SELECT 1 FROM customer_feedback WHERE comment LIKE 'Best hookah in Ottawa%');

INSERT INTO customer_feedback (rating, comment, created_at)
SELECT 4, 'Great vibe, service was a touch slow on a Friday but worth it.', NOW() - INTERVAL '5 days'
WHERE NOT EXISTS (SELECT 1 FROM customer_feedback WHERE comment LIKE 'Great vibe, service%');

-- A maintenance log
INSERT INTO maintenance_logs (equipment_name, description, status)
SELECT 'Patio heater #2', 'Pilot light intermittent — needs inspection.', 'pending'
WHERE NOT EXISTS (SELECT 1 FROM maintenance_logs WHERE equipment_name = 'Patio heater #2');

COMMIT;
