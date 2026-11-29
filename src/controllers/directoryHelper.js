const bcrypt = require('bcrypt');
const pool = require('../db');

/**
 * List users filtered by role for Representatives or Faculty directories.
 */
async function listByRole(role, res) {
  try {
    const result = await pool.query(
      `SELECT
        user_id AS id,
        user_id,
        name,
        email,
        role,
        office_name AS office,
        position,
        program_name AS program,
        contact_number AS contact,
        account_status AS status,
        created_at
      FROM copc_schema.users
      WHERE role = $1
      ORDER BY user_id DESC;`,
      [role]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: `Server error while fetching ${role} records.` });
  }
}

/**
 * Create a new Representative or Faculty user record in copc_schema.users.
 */
async function createByRole(role, body, res) {
  try {
    const name = (body.name || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const office = (body.office || body.office_name || '').trim();
    const position = (body.position || '').trim();
    const program = (body.program || body.program_name || 'Bachelor of Science in Information Technology').trim();
    const contact = (body.contact || body.contact_number || '').trim();
    const status = body.status === 'Inactive' ? 'Inactive' : 'Active';
    const rawPassword = body.password || 'CopcUser123!';

    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required.' });
    }

    const existing = await pool.query(
      'SELECT user_id FROM copc_schema.users WHERE LOWER(email) = $1;',
      [email]
    );
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Email is already registered.' });
    }

    const passwordHash = await bcrypt.hash(rawPassword, 10);
    const result = await pool.query(
      `INSERT INTO copc_schema.users
        (name, email, password_hash, role, office_name, position, program_name, contact_number, account_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING
        user_id AS id,
        user_id,
        name,
        email,
        role,
        office_name AS office,
        position,
        program_name AS program,
        contact_number AS contact,
        account_status AS status,
        created_at;`,
      [name, email, passwordHash, role, office || null, position || null, program, contact || null, status]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: `Server error while creating ${role} record.` });
  }
}

/**
 * Update an existing Representative or Faculty user record.
 */
async function updateById(id, body, res) {
  try {
    const name = body.name?.trim();
    const email = body.email?.trim().toLowerCase();
    const office = (body.office ?? body.office_name)?.trim();
    const position = body.position?.trim();
    const program = (body.program ?? body.program_name)?.trim();
    const contact = (body.contact ?? body.contact_number)?.trim();
    const status = body.status;

    const result = await pool.query(
      `UPDATE copc_schema.users
       SET
         name = COALESCE($1, name),
         email = COALESCE($2, email),
         office_name = COALESCE($3, office_name),
         position = COALESCE($4, position),
         program_name = COALESCE($5, program_name),
         contact_number = COALESCE($6, contact_number),
         account_status = COALESCE($7, account_status),
         updated_at = CURRENT_TIMESTAMP
       WHERE user_id = $8
       RETURNING
        user_id AS id,
        user_id,
        name,
        email,
        role,
        office_name AS office,
        position,
        program_name AS program,
        contact_number AS contact,
        account_status AS status;`,
      [name || null, email || null, office ?? null, position ?? null, program || null, contact ?? null, status || null, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Record not found.' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while updating record.' });
  }
}

module.exports = { listByRole, createByRole, updateById };
