const express = require('express');
const router = express.Router();
const {
  getAllRequests,
  getRequestById,
  createRequest,
  updateRequestStatus,
} = require('../controllers/requestController');
const { authenticateToken } = require('../middleware/authMiddleware');

/**
 * @swagger
 * /api/requests:
 *   get:
 *     summary: Get all document requests
 *     tags: [Requests]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of document requests
 */
router.get('/', authenticateToken, getAllRequests);

/**
 * @swagger
 * /api/requests/{id}:
 *   get:
 *     summary: Get a single document request by ID
 *     tags: [Requests]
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
 *         description: Request details
 */
router.get('/:id', authenticateToken, getRequestById);

/**
 * @swagger
 * /api/requests:
 *   post:
 *     summary: Create a new document request
 *     tags: [Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               document_name:
 *                 type: string
 *               requirement_id:
 *                 type: integer
 *               record_id:
 *                 type: integer
 *               assigned_to:
 *                 type: integer
 *               uploader:
 *                 type: string
 *               details:
 *                 type: string
 *               due_date:
 *                 type: string
 *                 format: date
 *     responses:
 *       201:
 *         description: Document request created
 */
router.post('/', authenticateToken, createRequest);

/**
 * @swagger
 * /api/requests/{id}/status:
 *   patch:
 *     summary: Update document request status
 *     tags: [Requests]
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
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [Open, Submitted, Completed, Cancelled]
 *     responses:
 *       200:
 *         description: Request status updated
 */
router.patch('/:id/status', authenticateToken, updateRequestStatus);

module.exports = router;
