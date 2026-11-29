const express = require('express');
const router = express.Router();
const {
  getAllRequirements,
  getRequirementById,
  createRequirement,
  createRequirementRecord,
} = require('../controllers/requirementController');
const { authenticateToken } = require('../middleware/authMiddleware');

/**
 * @swagger
 * /api/requirements:
 *   get:
 *     summary: Get all COPC requirements with record and approval counts
 *     tags: [Requirements]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of COPC requirements
 */
router.get('/', authenticateToken, getAllRequirements);

/**
 * @swagger
 * /api/requirements/{id}:
 *   get:
 *     summary: Get a single COPC requirement and its required records
 *     tags: [Requirements]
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
 *         description: Requirement details
 */
router.get('/:id', authenticateToken, getRequirementById);

/**
 * @swagger
 * /api/requirements:
 *   post:
 *     summary: Create a new COPC requirement
 *     tags: [Requirements]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [requirement_name, category]
 *             properties:
 *               requirement_name:
 *                 type: string
 *               category:
 *                 type: string
 *               description:
 *                 type: string
 *               is_required:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Requirement created
 */
router.post('/', authenticateToken, createRequirement);

/**
 * @swagger
 * /api/requirements/{id}/records:
 *   post:
 *     summary: Add a required record under a COPC requirement
 *     tags: [Requirements]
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
 *             required: [record_name]
 *             properties:
 *               record_name:
 *                 type: string
 *               description:
 *                 type: string
 *               target_count:
 *                 type: integer
 *     responses:
 *       201:
 *         description: Required record added
 */
router.post('/:id/records', authenticateToken, createRequirementRecord);

module.exports = router;
