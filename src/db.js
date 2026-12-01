// src/db.js
const { Pool } = require('pg');
require('dotenv').config();

let poolConfig;

if (process.env.DATABASE_URL) {
  const url = process.env.DATABASE_URL;
  const isLocalOrInternal =
    url.includes('localhost') ||
    url.includes('127.0.0.1') ||
    url.includes('.railway.internal');
  const useSsl =
    process.env.DB_SSL === 'true' ||
    (process.env.DB_SSL !== 'false' && !isLocalOrInternal);

  poolConfig = {
    connectionString: url,
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  };
} else {
  poolConfig = {
    user: process.env.PGUSER || process.env.DB_USER || 'postgres',
    host: process.env.PGHOST || process.env.DB_HOST || 'localhost',
    database: process.env.PGDATABASE || process.env.DB_NAME || 'copc_rms_db',
    password:
      process.env.PGPASSWORD !== undefined
        ? process.env.PGPASSWORD
        : process.env.DB_PASSWORD !== undefined
          ? process.env.DB_PASSWORD
          : '1234',
    port: Number(process.env.PGPORT || process.env.DB_PORT) || 5432,
  };
}

const pool = new Pool(poolConfig);

module.exports = pool;
