-- Performance indexes — safe to run multiple times (IF NOT EXISTS).
-- Targets the most frequently-queried foreign keys and filter columns.

-- Orders
CREATE INDEX IF NOT EXISTS idx_orders_table_id    ON orders(table_id);
CREATE INDEX IF NOT EXISTS idx_orders_opened_by   ON orders(opened_by);
CREATE INDEX IF NOT EXISTS idx_orders_status       ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_closed_at    ON orders(closed_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_customer_id  ON orders(customer_id);

-- Order items
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);

-- Attendance
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(clocked_in_at DESC);

-- Inventory
CREATE INDEX IF NOT EXISTS idx_inventory_category  ON inventory_items(category);
CREATE INDEX IF NOT EXISTS idx_inventory_low_stock ON inventory_items(current_stock, reorder_threshold);

-- Cleaning
CREATE INDEX IF NOT EXISTS idx_cleaning_logs_zone    ON cleaning_logs(zone_id, cleaned_at DESC);
CREATE INDEX IF NOT EXISTS idx_cleaning_assign_date  ON cleaning_assignments(shift_date, zone_id);
CREATE INDEX IF NOT EXISTS idx_cleaning_assign_staff ON cleaning_assignments(staff_id, shift_date);
CREATE INDEX IF NOT EXISTS idx_cleaning_req_status   ON cleaning_requests(status, created_at DESC);

-- Loyalty
CREATE INDEX IF NOT EXISTS idx_loyalty_customer ON loyalty_transactions(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_redemptions_customer ON redemptions(customer_id);

-- Customer feedback
CREATE INDEX IF NOT EXISTS idx_feedback_customer ON customer_feedback(customer_id);
CREATE INDEX IF NOT EXISTS idx_feedback_status   ON customer_feedback(status, created_at DESC);

-- Tables / zones
CREATE INDEX IF NOT EXISTS idx_tables_zone_id   ON tables(zone_id);
CREATE INDEX IF NOT EXISTS idx_tables_status    ON tables(status);

-- Waiter assignments
CREATE INDEX IF NOT EXISTS idx_waiter_tables_staff   ON waiter_tables(staff_id);
CREATE INDEX IF NOT EXISTS idx_waiter_tables_zone    ON waiter_tables(zone_id);

-- Audit log (uses changed_at not created_at)
CREATE INDEX IF NOT EXISTS idx_audit_log_action_at ON audit_log(action, changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_table      ON audit_log(table_name, changed_at DESC);

-- Expenses, reservations
CREATE INDEX IF NOT EXISTS idx_expenses_date   ON expenses(expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_reservations_date ON reservations(reservation_date DESC);

-- Employee documents
CREATE INDEX IF NOT EXISTS idx_employee_docs_staff ON employee_documents(staff_id);

-- Zone checklists
CREATE INDEX IF NOT EXISTS idx_zone_checklists_zone ON zone_checklists(zone_id, task_order);
