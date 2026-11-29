const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { getAllRecords, uploadDocument, reviewDocument } = require('../controllers/documentController');
const { authenticateToken } = require('../middleware/authMiddleware');

// Multer storage setup
const uploadDir = './uploads';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png',
];

const fileFilter = (_req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Unsupported file type. Allowed: PDF, DOC, DOCX, JPG, PNG.'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 15 * 1024 * 1024 },
});

/**
 * @swagger
 * /api/documents:
 *   get:
 *     summary: Get all uploaded documents with requirement and uploader details
 *     tags: [Documents]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of documents
 */
router.get('/', authenticateToken, getAllRecords);

/**
 * @swagger
 * /api/documents/upload:
 *   post:
 *     summary: Upload a document file for a required record
 *     tags: [Documents]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file, record_id]
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               record_id:
 *                 type: integer
 *               document_name:
 *                 type: string
 *               notes:
 *                 type: string
 *     responses:
 *       201:
 *         description: Document uploaded successfully
 */
router.post('/upload', authenticateToken, upload.single('file'), uploadDocument);

/**
 * @swagger
 * /api/documents/{id}/review:
 *   patch:
 *     summary: Review a document (Approved, For Revision, Rejected)
 *     tags: [Documents]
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
 *             required: [decision]
 *             properties:
 *               decision:
 *                 type: string
 *                 enum: [Approved, For Revision, Rejected]
 *               comments:
 *                 type: string
 *     responses:
 *       200:
 *         description: Document review recorded
 */
router.patch('/:id/review', authenticateToken, reviewDocument);
router.patch('/:id/status', authenticateToken, reviewDocument);

module.exports = router;
