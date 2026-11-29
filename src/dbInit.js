const pool = require('./db');

/**
 * Safely apply non-destructive schema additions so existing databases
 * support all frontend fields without dropping existing data.
 */
async function ensureSchema() {
  const statements = [
    `ALTER TABLE copc_schema.users ADD COLUMN IF NOT EXISTS contact_number VARCHAR(50);`,
    `ALTER TABLE copc_schema.users ADD COLUMN IF NOT EXISTS office_name VARCHAR(150);`,
    `ALTER TABLE copc_schema.users ADD COLUMN IF NOT EXISTS position VARCHAR(150);`,
    `ALTER TABLE copc_schema.users ADD COLUMN IF NOT EXISTS program_name VARCHAR(200) DEFAULT 'Bachelor of Science in Information Technology';`,
    `ALTER TABLE copc_schema.requirements ADD COLUMN IF NOT EXISTS academic_year VARCHAR(30) DEFAULT '2026–2027';`,
    `ALTER TABLE copc_schema.requirements ADD COLUMN IF NOT EXISTS responsible_role VARCHAR(100);`,
    `ALTER TABLE copc_schema.requirement_records ADD COLUMN IF NOT EXISTS requirement_type VARCHAR(30) DEFAULT 'Required';`,
    `ALTER TABLE copc_schema.requirement_records ADD COLUMN IF NOT EXISTS assigned_to_name VARCHAR(150);`,
    `ALTER TABLE copc_schema.requirement_records ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'Pending';`,
    `ALTER TABLE copc_schema.requirement_records ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;`,
    `ALTER TABLE copc_schema.documents ADD COLUMN IF NOT EXISTS document_name VARCHAR(255);`,
    `ALTER TABLE copc_schema.documents ADD COLUMN IF NOT EXISTS notes TEXT;`,
    `ALTER TABLE copc_schema.documents ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;`,
    `ALTER TABLE copc_schema.document_requests ALTER COLUMN requirement_id DROP NOT NULL;`,
    `ALTER TABLE copc_schema.document_requests ADD COLUMN IF NOT EXISTS document_name VARCHAR(255);`,
    `ALTER TABLE copc_schema.document_requests ADD COLUMN IF NOT EXISTS assigned_to_name VARCHAR(150);`,
    `ALTER TABLE copc_schema.document_requests ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;`,
    `ALTER TABLE copc_schema.notifications ADD COLUMN IF NOT EXISTS related_request_id INT NULL;`,
  ];

  for (const sql of statements) {
    try {
      await pool.query(sql);
    } catch (err) {
      console.warn('Schema migration notice:', err.message);
    }
  }
}

module.exports = { ensureSchema };
