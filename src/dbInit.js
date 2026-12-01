const fs = require('fs');
const path = require('path');
const pool = require('./db');

/**
 * Safely apply non-destructive schema additions so fresh cloud databases
 * (e.g. Railway PostgreSQL) and existing local databases both work seamlessly.
 */
async function ensureSchema() {
  try {
    const check = await pool.query(`SELECT to_regclass('copc_schema.users') AS tbl`);
    if (!check.rows[0]?.tbl) {
      const schemaPath = path.join(__dirname, '..', 'database', 'schema.sql');
      if (fs.existsSync(schemaPath)) {
        const schemaSql = fs.readFileSync(schemaPath, 'utf8');
        await pool.query(schemaSql);
        console.log('Initialized fresh copc_schema from database/schema.sql');
      }
    }
  } catch (err) {
    console.warn('Initial schema setup notice:', err.message);
  }

  const statements = [
    `ALTER TABLE copc_schema.users ADD COLUMN IF NOT EXISTS contact_number VARCHAR(50);`,
    `ALTER TABLE copc_schema.users ADD COLUMN IF NOT EXISTS office_name VARCHAR(150);`,
    `ALTER TABLE copc_schema.users ADD COLUMN IF NOT EXISTS position VARCHAR(150);`,
    `ALTER TABLE copc_schema.users ADD COLUMN IF NOT EXISTS program_name VARCHAR(200) DEFAULT 'Bachelor of Science in Information Technology';`,
    `ALTER TABLE copc_schema.requirements ADD COLUMN IF NOT EXISTS program_id INT NULL;`,
    `ALTER TABLE copc_schema.requirements ADD COLUMN IF NOT EXISTS academic_year VARCHAR(30) DEFAULT '2026–2027';`,
    `INSERT INTO copc_schema.programs (program_name, degree_code)
     VALUES ('Bachelor of Science in Information Technology', 'BSIT')
     ON CONFLICT (program_name) DO NOTHING;`,
    `ALTER TABLE copc_schema.requirements ADD COLUMN IF NOT EXISTS responsible_role VARCHAR(100);`,
    `ALTER TABLE copc_schema.requirement_records ADD COLUMN IF NOT EXISTS requirement_type VARCHAR(30) DEFAULT 'Required';`,
    `ALTER TABLE copc_schema.requirement_records ADD COLUMN IF NOT EXISTS assigned_to_name VARCHAR(150);`,
    `ALTER TABLE copc_schema.requirement_records ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'Pending';`,
    `ALTER TABLE copc_schema.requirement_records ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;`,
    `ALTER TABLE copc_schema.documents ADD COLUMN IF NOT EXISTS document_name VARCHAR(255);`,
    `ALTER TABLE copc_schema.documents ADD COLUMN IF NOT EXISTS notes TEXT;`,
    `ALTER TABLE copc_schema.documents ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;`,
    `ALTER TABLE copc_schema.documents ALTER COLUMN file_type TYPE VARCHAR(150);`,
    `ALTER TABLE copc_schema.document_requests ALTER COLUMN requirement_id DROP NOT NULL;`,
    `ALTER TABLE copc_schema.document_requests ADD COLUMN IF NOT EXISTS document_name VARCHAR(255);`,
    `ALTER TABLE copc_schema.document_requests ADD COLUMN IF NOT EXISTS assigned_to_name VARCHAR(150);`,
    `ALTER TABLE copc_schema.document_requests ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;`,
    `ALTER TABLE copc_schema.notifications ADD COLUMN IF NOT EXISTS related_request_id INT NULL;`,
    `CREATE TABLE IF NOT EXISTS copc_schema.user_credentials (
      user_id INT PRIMARY KEY REFERENCES copc_schema.users(user_id) ON DELETE CASCADE,
      email VARCHAR(150) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );`,
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_user_credentials_email_lower ON copc_schema.user_credentials (LOWER(email));`,
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_single_leadership_role
       ON copc_schema.users (role)
       WHERE role IN ('COPC Coordinator', 'Program Head', 'Dean');`,
    `DO $$
     BEGIN
       IF EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'copc_schema' AND table_name = 'users' AND column_name = 'email'
       ) AND EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'copc_schema' AND table_name = 'users' AND column_name = 'password_hash'
       ) THEN
         INSERT INTO copc_schema.user_credentials (user_id, email, password_hash)
         SELECT user_id, email, password_hash FROM copc_schema.users
         ON CONFLICT (user_id) DO NOTHING;
         ALTER TABLE copc_schema.users DROP COLUMN email, DROP COLUMN password_hash;
       END IF;
     END $$;`,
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
