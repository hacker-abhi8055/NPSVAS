// backend/routes/auth.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { generateToken, authMiddleware } = require('../middleware/auth');

const ADMIN_EMAIL = 'admin@npsvas.com';

function formatUser(user) {
  if (!user) return null;
  return {
    id: user._id?.toString() || user.id,
    username: user.username || user.name,
    name: user.username || user.name,
    email: user.email,
    role: user.role,
  };
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, error: 'All fields required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, error: 'Password min 6 characters' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ success: false, error: 'Email already registered' });
    }

    const user = await User.create({ username: name, email, password, role: 'analyst' });
    const token = generateToken({ id: user._id.toString(), username: user.username, role: user.role, email: user.email });

    res.status(201).json({
      success: true,
      message: 'Account created — welcome to AEGIS',
      token,
      user: formatUser(user),
    });
  } catch (err) {
    console.error('[AUTH] Register error:', err.message);
    if (err.code === 11000) {
      return res.status(409).json({ success: false, error: 'Email already registered' });
    }
    return res.status(500).json({ success: false, error: 'Registration failed' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password required' });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    const token = generateToken({ id: user._id.toString(), username: user.username, role: user.role, email: user.email });
    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: formatUser(user),
    });
  } catch (err) {
    console.error('[AUTH] Login error:', err.message);
    return res.status(500).json({ success: false, error: 'Login failed' });
  }
});

// GET /api/auth/me
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    res.json({ success: true, user: formatUser(user) });
  } catch (err) {
    console.error('[AUTH] Get profile error:', err.message);
    return res.status(500).json({ success: false, error: 'Failed to get profile' });
  }
});

// POST /api/auth/demo — instant admin login
router.post('/demo', async (req, res) => {
  try {
    const adminUser = await User.findOne({ email: ADMIN_EMAIL });
    if (adminUser) {
      const token = generateToken({ id: adminUser._id.toString(), username: adminUser.username, role: adminUser.role, email: adminUser.email });
      return res.json({ success: true, message: 'Admin session activated', token, user: formatUser(adminUser) });
    }

    const token = generateToken({ id: 'admin', username: 'Admin', role: 'admin', email: ADMIN_EMAIL });
    res.json({
      success: true,
      message: 'Admin session activated',
      token,
      user: { id: 'admin', username: 'Admin', name: 'Admin', email: ADMIN_EMAIL, role: 'admin' },
    });
  } catch (err) {
    console.error('[AUTH] Demo login error:', err.message);
    return res.status(500).json({ success: false, error: 'Demo login failed' });
  }
});

module.exports = router;
