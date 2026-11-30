const express = require('express');
const router = express.Router();
const { listByRole, createByRole, updateById, deleteById } = require('../controllers/directoryHelper');
const { authenticateToken } = require('../middleware/authMiddleware');

/**
 * @swagger
 * /api/faculty:
 *   get:
 *     summary: Get all faculty records
 *     tags: [Faculty]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of faculty records
 */
router.get('/', authenticateToken, (_req, res) => listByRole('Faculty', res));

/**
 * @swagger
 * /api/faculty:
 *   post:
 *     summary: Add a new faculty record
 *     tags: [Faculty]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email]
 *             properties:
 *               name:
 *                 type: string
 *               position:
 *                 type: string
 *               program:
 *                 type: string
 *               email:
 *                 type: string
 *               contact:
 *                 type: string
 *               status:
 *                 type: string
 *                 enum: [Active, Inactive]
 *     responses:
 *       201:
 *         description: Faculty record added
 */
router.post('/', authenticateToken, (req, res) => createByRole('Faculty', req.body, res, req.user?.user_id));

/**
 * @swagger
 * /api/faculty/{id}:
 *   put:
 *     summary: Update a faculty record
 *     tags: [Faculty]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               position:
 *                 type: string
 *               program:
 *                 type: string
 *               email:
 *                 type: string
 *               contact:
 *                 type: string
 *               status:
 *                 type: string
 *     responses:
 *       200:
 *         description: Faculty record updated
 */
router.put('/:id', authenticateToken, (req, res) => updateById(req.params.id, req.body, res));

/**
 * @swagger
 * /api/faculty/{id}:
 *   delete:
 *     summary: Delete a faculty record and its login credentials
 *     tags: [Faculty]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Faculty record deleted
 */
router.delete('/:id', authenticateToken, (req, res) => deleteById(req.params.id, res));

module.exports = router;
