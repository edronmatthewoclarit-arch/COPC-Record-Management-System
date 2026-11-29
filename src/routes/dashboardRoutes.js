const express = require('express');
const router = express.Router();
const {
  getCoordinatorDashboard,
  getProgramHeadDashboard,
} = require('../controllers/dashboardController');
const { authenticateToken } = require('../middleware/authMiddleware');

/**
 * @swagger
 * /api/copc/dashboard:
 *   get:
 *     summary: Get COPC Coordinator dashboard summary and activities
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Coordinator dashboard payload
 */
router.get('/copc/dashboard', authenticateToken, getCoordinatorDashboard);

/**
 * @swagger
 * /api/program-head/dashboard:
 *   get:
 *     summary: Get Program Head dashboard summary and open requests
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Program Head dashboard payload
 */
router.get('/program-head/dashboard', authenticateToken, getProgramHeadDashboard);

module.exports = router;
