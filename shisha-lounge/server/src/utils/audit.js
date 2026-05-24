// Audit log helper — call after any significant mutation.

async function logAudit(queryFn, { employeeId, action, tableName, recordId, oldValues, newValues }) {
  try {
    await queryFn(
      `INSERT INTO audit_log (employee_id, action, table_name, record_id, old_values, new_values)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        employeeId || null,
        action,
        tableName,
        recordId || null,
        oldValues ? JSON.stringify(oldValues) : null,
        newValues ? JSON.stringify(newValues) : null,
      ],
    );
  } catch (_err) {
    // Audit failures must never break the main request.
  }
}

module.exports = { logAudit };
