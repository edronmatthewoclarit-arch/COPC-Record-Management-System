const pool = require('../db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../middleware/authMiddleware');

const VALID_ROLES = [
  'COPC Coordinator',
  'Program Head',
  'Faculty',
  'Office Representative',
  'Dean',
];

const SINGLE_ACCOUNT_ROLES = [
  'COPC Coordinator',
  'Program Head',
  'Dean',
];

// 1. Get All Users
const getAllUsers = async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.user_id, u.program_id, u.name, uc.email, u.role, u.office_name, u.position,
              u.program_name, u.contact_number, u.profile_photo, u.account_status, u.created_at
       FROM copc_schema.users u
       LEFT JOIN copc_schema.user_credentials uc ON uc.user_id = u.user_id
       ORDER BY u.user_id ASC;`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while fetching users.' });
  }
};

// 2. Register User / Add Representative
const registerUser = async (req, res) => {
  const client = await pool.connect();
  try {
    const { name, email, password, role, program_id } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const targetRole = role || 'Office Representative';
    if (!VALID_ROLES.includes(targetRole)) {
      return res.status(400).json({ error: `Invalid role. Allowed roles: ${VALID_ROLES.join(', ')}` });
    }

    if (SINGLE_ACCOUNT_ROLES.includes(targetRole)) {
      const roleExists = await client.query(
        'SELECT user_id FROM copc_schema.users WHERE role = $1 LIMIT 1;',
        [targetRole]
      );
      if (roleExists.rows.length > 0) {
        return res.status(400).json({
          error: `An account for ${targetRole} already exists. Only one ${targetRole} account is allowed.`,
        });
      }
    }

    const existing = await client.query(
      'SELECT user_id FROM copc_schema.user_credentials WHERE LOWER(email) = $1;',
      [normalizedEmail]
    );
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Email is already registered.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await client.query('BEGIN');
    const userResult = await client.query(
      `INSERT INTO copc_schema.users (program_id, name, role)
       VALUES ($1, $2, $3)
       RETURNING user_id, program_id, name, role, account_status, created_at;`,
      [program_id || null, name.trim(), targetRole]
    );
    const createdUser = userResult.rows[0];

    await client.query(
      `INSERT INTO copc_schema.user_credentials (user_id, email, password_hash)
       VALUES ($1, $2, $3);`,
      [createdUser.user_id, normalizedEmail, hashedPassword]
    );
    await client.query('COMMIT');

    res.status(201).json({
      message: 'User registered successfully',
      user: { ...createdUser, email: normalizedEmail },
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error(err.message);
    res.status(500).json({ error: 'Server error while registering user.' });
  } finally {
    client.release();
  }
};

// 3. Login User (supports both /api/auth/login and /api/users/login)
const loginUser = async (req, res) => {
  try {
    const { email, password, role } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const result = await pool.query(
      `SELECT u.*, uc.email, uc.password_hash
       FROM copc_schema.users u
       JOIN copc_schema.user_credentials uc ON uc.user_id = u.user_id
       WHERE LOWER(uc.email) = $1;`,
      [normalizedEmail]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = result.rows[0];
    if (user.account_status && user.account_status !== 'Active') {
      return res.status(403).json({ error: 'This account is inactive. Contact the administrator.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (role && user.role !== role) {
      return res.status(403).json({
        error: `Selected role (${role}) does not match your account role (${user.role}).`,
      });
    }

    const tokenPayload = {
      user_id: user.user_id,
      email: user.email,
      name: user.name,
      role: user.role,
      program_id: user.program_id,
    };
    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '8h' });

    res.json({
      message: 'Login successful',
      token,
      user: {
        user_id: user.user_id,
        program_id: user.program_id,
        name: user.name,
        email: user.email,
        role: user.role,
        contact_number: user.contact_number,
        program_name: user.program_name,
        profile_photo: user.profile_photo,
      },
      user_id: user.user_id,
      name: user.name,
      email: user.email,
      role: user.role,
      profile_photo: user.profile_photo,
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while logging in.' });
  }
};

// 4. Logout User
const logoutUser = async (_req, res) => {
  res.json({ message: 'Logged out successfully' });
};

// 5. Get Current Authenticated User
const getCurrentUser = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.user_id, u.program_id, u.name, uc.email, u.role, u.contact_number,
              u.program_name, u.profile_photo, u.account_status, u.created_at
       FROM copc_schema.users u
       LEFT JOIN copc_schema.user_credentials uc ON uc.user_id = u.user_id
       WHERE u.user_id = $1;`,
      [req.user.user_id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while fetching profile.' });
  }
};

// 6. Account Settings: Change Profile Photo
const updateProfilePhoto = async (req, res) => {
  try {
    const user_id = req.params.id;
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload a valid image file (JPG, PNG, WEBP).' });
    }

    const photoPath = req.file.path.replace(/\\/g, '/');

    const result = await pool.query(
      `UPDATE copc_schema.users u
       SET profile_photo = $1, profile_photo_path = $1, updated_at = CURRENT_TIMESTAMP
       FROM copc_schema.user_credentials uc
       WHERE u.user_id = $2 AND uc.user_id = u.user_id
       RETURNING u.user_id, u.name, uc.email, u.role, u.profile_photo;`,
      [photoPath, user_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    res.json({ message: 'Profile photo updated successfully', user: result.rows[0] });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while updating profile photo.' });
  }
};

// 7. Account Settings: Update Password
const updatePassword = async (req, res) => {
  try {
    const user_id = req.params.id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required.' });
    }

    const userResult = await pool.query(
      'SELECT password_hash FROM copc_schema.user_credentials WHERE user_id = $1;',
      [user_id]
    );
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const isMatch = await bcrypt.compare(currentPassword, userResult.rows[0].password_hash);
    if (!isMatch) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    const newHashedPassword = await bcrypt.hash(newPassword, 10);

    await pool.query(
      'UPDATE copc_schema.user_credentials SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2;',
      [newHashedPassword, user_id]
    );

    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while updating password.' });
  }
};

// 8. Account Settings: Update Profile (Email & Contact Number)
const updateUserProfile = async (req, res) => {
  const client = await pool.connect();
  try {
    const user_id = req.params.id;
    const email = req.body.email?.trim().toLowerCase();
    const contact = req.body.contact_number ?? req.body.contact;

    await client.query('BEGIN');
    if (contact !== undefined) {
      await client.query(
        'UPDATE copc_schema.users SET contact_number = $1, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2;',
        [contact.trim() || null, user_id]
      );
    }

    if (email) {
      const existing = await client.query(
        'SELECT user_id FROM copc_schema.user_credentials WHERE LOWER(email) = $1 AND user_id <> $2;',
        [email, user_id]
      );
      if (existing.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Email is already in use by another account.' });
      }
      await client.query(
        'UPDATE copc_schema.user_credentials SET email = $1, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2;',
        [email, user_id]
      );
    }

    const result = await client.query(
      `SELECT u.user_id, u.program_id, u.name, uc.email, u.role, u.contact_number,
              u.program_name, u.profile_photo, u.account_status
       FROM copc_schema.users u
       LEFT JOIN copc_schema.user_credentials uc ON uc.user_id = u.user_id
       WHERE u.user_id = $1;`,
      [user_id]
    );
    await client.query('COMMIT');

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }
    res.json({ message: 'Profile updated successfully', user: result.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error(err.message);
    res.status(500).json({ error: 'Server error while updating profile.' });
  } finally {
    client.release();
  }
};

module.exports = {
  getAllUsers,
  registerUser,
  loginUser,
  logoutUser,
  getCurrentUser,
  updateProfilePhoto,
  updatePassword,
  updateUserProfile,
};
