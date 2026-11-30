const express = require('express');
const router = express.Router();
const { listByRole, createByRole, updateById } = require('../controllers/directoryHelper');
const { authenticateToken } = require('../middleware/authMiddleware');

/**
 * @swagger
 * /api/representatives:
 *   get:
 *     summary: Get all office representatives
 *     tags: [Representatives]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of office representatives
 */
router.get('/', authenticateToken, (_req, res) => listByRole('Office Representative', res));

/**
 * @swagger
 * /api/representatives:
 *   post:
 *     summary: Add a new office representative
 *     tags: [Representatives]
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
 *               office:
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
 *         description: Representative added successfully
 */
router.post('/', authenticateToken, (req, res) => createByRole('Office Representative', req.body, res, req.user?.user_id));

/**
 * @swagger
 * /api/representatives/{id}:
 *   put:
 *     summary: Update an office representative
 *     tags: [Representatives]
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
 *               office:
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
 *         description: Representative updated
 */
router.put('/:id', authenticateToken, (req, res) => updateById(req.params.id, req.body, res));

module.exports = router;
