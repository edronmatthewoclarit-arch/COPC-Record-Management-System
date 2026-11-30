const bcrypt = require('bcrypt');
const pool = require('../db');

/**
 * List users filtered by role for Representatives or Faculty directories.
 */
async function listByRole(role, res) {
  try {
    const result = await pool.query(
      `SELECT
        u.user_id AS id,
        u.user_id,
        u.name,
        uc.email,
        u.role,
        u.office_name AS office,
        u.position,
        u.program_name AS program,
        u.contact_number AS contact,
        u.account_status AS status,
        u.created_at
      FROM copc_schema.users u
      LEFT JOIN copc_schema.user_credentials uc ON uc.user_id = u.user_id
      WHERE u.role = $1
      ORDER BY u.user_id DESC;`,
      [role]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: `Server error while fetching ${role} records.` });
  }
}

/**
 * Build a lowercase firstname.lastname default password from first/last name or full name.
 */
function buildDefaultPassword(body, fullName) {
  const clean = (val) =>
    String(val || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');

  const first = clean(body.firstName || body.first_name);
  const last = clean(body.lastName || body.last_name);
  if (first && last) {
    return `${first}.${last}`;
  }

  const parts = String(fullName || '')
    .trim()
    .split(/\s+/)
    .map(clean)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]}.${parts[parts.length - 1]}`;
  }
  return parts[0] ? `${parts[0]}.user` : 'copc.user';
}

/**
 * Create a new Representative or Faculty user record in copc_schema.users + user_credentials.
 */
async function createByRole(role, body, res, actorUserId = null) {
  const client = await pool.connect();
  try {
    const name = (body.name || '').trim();
    const rawPassword = (body.password || '').trim() || buildDefaultPassword(body, name);
    const email = (body.email || `${rawPassword}@msunaawan.edu.ph`).trim().toLowerCase();
    const office = (body.office || body.office_name || '').trim();
    const position = (body.position || '').trim();
    const program = (body.program || body.program_name || 'Bachelor of Science in Information Technology').trim();
    const contact = (body.contact || body.contact_number || '').trim();
    const status = body.status === 'Inactive' ? 'Inactive' : 'Active';

    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required.' });
    }

    const existing = await client.query(
      'SELECT user_id FROM copc_schema.user_credentials WHERE LOWER(email) = $1;',
      [email]
    );
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Email is already registered.' });
    }

    const passwordHash = await bcrypt.hash(rawPassword, 10);

    await client.query('BEGIN');
    const userResult = await client.query(
      `INSERT INTO copc_schema.users
        (name, role, office_name, position, program_name, contact_number, account_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING
        user_id AS id,
        user_id,
        name,
        role,
        office_name AS office,
        position,
        program_name AS program,
        contact_number AS contact,
        account_status AS status,
        created_at;`,
      [name, role, office || null, position || null, program, contact || null, status]
    );
    const created = userResult.rows[0];

    await client.query(
      `INSERT INTO copc_schema.user_credentials (user_id, email, password_hash)
       VALUES ($1, $2, $3);`,
      [created.user_id, email, passwordHash]
    );
    await client.query(
      `INSERT INTO copc_schema.activity_logs (user_id, action, description)
       VALUES ($1, $2, $3);`,
      [actorUserId || created.user_id, `added a new ${role}`, name]
    );
    await client.query('COMMIT');

    res.status(201).json({
      ...created,
      email,
      credentials: {
        email,
        password: rawPassword,
        role,
      },
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error(err.message);
    res.status(500).json({ error: `Server error while creating ${role} record.` });
  } finally {
    client.release();
  }
}

/**
 * Update an existing Representative or Faculty user record.
 */
async function updateById(id, body, res) {
  const client = await pool.connect();
  try {
    const name = body.name?.trim();
    const email = body.email?.trim().toLowerCase();
    const office = (body.office ?? body.office_name)?.trim();
    const position = body.position?.trim();
    const program = (body.program ?? body.program_name)?.trim();
    const contact = (body.contact ?? body.contact_number)?.trim();
    const status = body.status;

    await client.query('BEGIN');
    const result = await client.query(
      `UPDATE copc_schema.users
       SET
         name = COALESCE($1, name),
         office_name = COALESCE($2, office_name),
         position = COALESCE($3, position),
         program_name = COALESCE($4, program_name),
         contact_number = COALESCE($5, contact_number),
         account_status = COALESCE($6, account_status),
         updated_at = CURRENT_TIMESTAMP
       WHERE user_id = $7
       RETURNING
        user_id AS id,
        user_id,
        name,
        role,
        office_name AS office,
        position,
        program_name AS program,
        contact_number AS contact,
        account_status AS status;`,
      [name || null, office ?? null, position ?? null, program || null, contact ?? null, status || null, id]
    );

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Record not found.' });
    }

    if (email) {
      await client.query(
        `UPDATE copc_schema.user_credentials
         SET email = $1, updated_at = CURRENT_TIMESTAMP
         WHERE user_id = $2;`,
        [email, id]
      );
    }

    const credResult = await client.query(
      'SELECT email FROM copc_schema.user_credentials WHERE user_id = $1;',
      [id]
    );
    await client.query('COMMIT');

    res.json({
      ...result.rows[0],
      email: credResult.rows[0]?.email || email || null,
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error(err.message);
    res.status(500).json({ error: 'Server error while updating record.' });
  } finally {
    client.release();
  }
}

/**
 * Delete a Representative or Faculty user record (cascades to user_credentials).
 */
async function deleteById(id, res) {
  try {
    const result = await pool.query(
      'DELETE FROM copc_schema.users WHERE user_id = $1 RETURNING user_id, name, role;',
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Record not found.' });
    }
    res.json({ message: 'Record deleted successfully', deleted: result.rows[0] });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Cannot delete this user because they have linked records/documents.' });
  }
}

module.exports = { listByRole, createByRole, updateById, deleteById };
