const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'copc-rms-dev-secret-change-in-production';

/**
 * Verify JWT Bearer token from Authorization header and attach decoded user to req.user.
 */
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : null;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
};

/**
 * Restrict route access to specific user roles.
 */
const authorizeRoles = (...allowedRoles) => (req, res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ error: 'You do not have permission to perform this action.' });
  }
  return next();
};

module.exports = {
  JWT_SECRET,
  authenticateToken,
  authorizeRoles,
};
