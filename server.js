const express = require('express');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
const cors = require('cors');
const path = require('path');
require('dotenv').config();
const pool = require('./src/db');
const { ensureSchema } = require('./src/dbInit');

// Import modular routes
const authRoutes = require('./src/routes/authRoutes');
const userRoutes = require('./src/routes/userRoutes');
const documentRoutes = require('./src/routes/documentRoutes');
const requirementRoutes = require('./src/routes/requirementRoutes');
const representativeRoutes = require('./src/routes/representativeRoutes');
const facultyRoutes = require('./src/routes/facultyRoutes');
const requestRoutes = require('./src/routes/requestRoutes');
const dashboardRoutes = require('./src/routes/dashboardRoutes');
const notificationRoutes = require('./src/routes/notificationRoutes');
const programRoutes = require('./src/routes/programRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Middleware
app.use(express.json());
app.use(cors());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Root route
app.get('/', (_req, res) => {
  res.send('Welcome to the COPC RMS Backend API! Go to /api-docs for Swagger UI.');
});

// --- Swagger Setup ---
const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'COPC Record Management API',
      version: '1.0.0',
      description: 'Complete API documentation for the COPC Record Management System (Express + PostgreSQL)',
    },
    servers: [
      {
        url: '/',
        description: 'Current server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Paste the JWT token from /api/auth/login or /api/users/login',
        },
      },
    },
    security: [{ bearerAuth: [] }],
  },
  apis: ['./src/routes/*.js', './server.js'],
};

const specs = swaggerJsdoc(options);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(specs));

// Mount Modular Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/records', documentRoutes);
app.use('/api/requirements', requirementRoutes);
app.use('/api/representatives', representativeRoutes);
app.use('/api/faculty', facultyRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/program-head/requests', requestRoutes);
app.use('/api', dashboardRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/programs', programRoutes);

// Global error handler (including Multer upload errors)
app.use((err, _req, res, _next) => {
  console.error(err.message);
  res.status(err.status || 400).json({ error: err.message || 'Request failed.' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running live on http://localhost:${PORT}`);
  console.log(`Swagger Docs available at http://localhost:${PORT}/api-docs`);
});

// Test database connection pool (with retry for cloud private networking startup) and ensure schema exists
async function initDatabase(retries = 5, delayMs = 2500) {
  const targetHost = process.env.DATABASE_URL
    ? (() => {
        try {
          return new URL(process.env.DATABASE_URL).host;
        } catch {
          return 'invalid DATABASE_URL';
        }
      })()
    : `${process.env.PGHOST || process.env.DB_HOST || 'localhost'}:${process.env.PGPORT || process.env.DB_PORT || 5432}`;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await pool.query('SELECT NOW()');
      console.log(`Database connected successfully (${targetHost}) at:`, res.rows[0].now);
      await ensureSchema();
      return;
    } catch (err) {
      console.error(
        `Database connection attempt ${attempt}/${retries} to ${targetHost} failed:`,
        err.message || err.code || err
      );
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }
}

initDatabase();
