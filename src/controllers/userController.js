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

// 1. Get All Users
const getAllUsers = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT user_id, program_id, name, email, role, profile_photo, account_status, created_at
       FROM copc_schema.users
       ORDER BY user_id ASC;`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while fetching users.' });
  }
};

// 2. Register User / Add Representative
const registerUser = async (req, res) => {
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

    const existing = await pool.query(
      'SELECT user_id FROM copc_schema.users WHERE LOWER(email) = $1;',
      [normalizedEmail]
    );
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Email is already registered.' });
    }

    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    const query = `
      INSERT INTO copc_schema.users (program_id, name, email, password_hash, role)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING user_id, program_id, name, email, role, account_status, created_at;
    `;
    const result = await pool.query(query, [
      program_id || null,
      name.trim(),
      normalizedEmail,
      hashedPassword,
      targetRole,
    ]);

    res.status(201).json({
      message: 'User registered successfully',
      user: result.rows[0],
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while registering user.' });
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
      'SELECT * FROM copc_schema.users WHERE LOWER(email) = $1;',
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
        profile_photo: user.profile_photo,
      },
      // Backward-compatible top-level fields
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
      `SELECT user_id, program_id, name, email, role, profile_photo, account_status, created_at
       FROM copc_schema.users
       WHERE user_id = $1;`,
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

    const query = `
      UPDATE copc_schema.users
      SET profile_photo = $1, profile_photo_path = $1, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = $2
      RETURNING user_id, name, email, role, profile_photo;
    `;
    const result = await pool.query(query, [photoPath, user_id]);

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

    const userResult = await pool.query('SELECT * FROM copc_schema.users WHERE user_id = $1;', [user_id]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const user = userResult.rows[0];
    const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    const saltRounds = 10;
    const newHashedPassword = await bcrypt.hash(newPassword, saltRounds);

    await pool.query(
      'UPDATE copc_schema.users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2;',
      [newHashedPassword, user_id]
    );

    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while updating password.' });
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
};
