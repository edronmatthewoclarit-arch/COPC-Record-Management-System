const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticateToken } = require('../middleware/authMiddleware');

/**
 * @swagger
 * /api/programs:
 *   get:
 *     summary: Get all academic programs
 *     tags: [Programs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of academic programs
 */
router.get('/', authenticateToken, async (_req, res) => {
  try {
    const result = await pool.query(
      'SELECT program_id, program_name, degree_code, created_at FROM copc_schema.programs ORDER BY program_id ASC;'
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while fetching programs.' });
  }
});

/**
 * @swagger
 * /api/programs:
 *   post:
 *     summary: Add a new academic program
 *     tags: [Programs]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [program_name]
 *             properties:
 *               program_name:
 *                 type: string
 *               degree_code:
 *                 type: string
 *     responses:
 *       201:
 *         description: Program created
 */
router.post('/', authenticateToken, async (req, res) => {
  try {
    const programName = (req.body.program_name || req.body.name || '').trim();
    const degreeCode = (req.body.degree_code || '').trim();
    if (!programName) {
      return res.status(400).json({ error: 'program_name is required.' });
    }
    const result = await pool.query(
      `INSERT INTO copc_schema.programs (program_name, degree_code)
       VALUES ($1, $2)
       ON CONFLICT (program_name) DO UPDATE SET degree_code = COALESCE(EXCLUDED.degree_code, copc_schema.programs.degree_code)
       RETURNING *;`,
      [programName, degreeCode || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while creating program.' });
  }
});

module.exports = router;
