// backend/middleware/auth.js
const jwt = require('jsonwebtoken');

// In-memory session store (used in demo mode without MongoDB)
const sessions = new Map();

function generateToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET || 'aegis_secret', {
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  });
}

function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET || 'aegis_secret');
}

function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'No token provided' });
  }
  const token = auth.split(' ')[1];
  try {
    const decoded = verifyToken(token);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, error: 'Invalid or expired token' });
  }
}

function optionalAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    try {
      req.user = verifyToken(auth.split(' ')[1]);
    } catch (_) {}
  }
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ success: false, error: 'Unauthorized' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, error: 'Insufficient permissions' });
    }
    next();
  };
}

module.exports = { generateToken, verifyToken, authMiddleware, optionalAuth, requireRole, sessions };
