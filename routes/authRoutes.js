const express = require('express');
const User = require('../models/User');
const { signToken, optionalAuth } = require('../middleware/auth');

const router = express.Router();

/**
 * POST /api/login
 * Authenticates demo users (citizen, coordinator, responder) against MongoDB.
 */
router.post('/login', async function (req, res) {
  try {
    const email = String((req.body && req.body.email) || '').trim().toLowerCase();
    const password = String((req.body && req.body.password) || '');

    if (!email || !password) {
      return res.status(400).json({ ok: false, error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email });
    if (!user || user.password !== password) {
      return res.status(401).json({ ok: false, error: 'Invalid demo email or password.' });
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      title: user.title,
      teamId: user.teamId || null,
      loggedInAt: new Date().toISOString()
    };

    const token = signToken(safeUser);
    const roleHome = {
      citizen: 'report.html',
      coordinator: 'dashboard.html',
      responder: 'tracking.html'
    };

    return res.json({
      ok: true,
      user: safeUser,
      token: token,
      homeUrl: roleHome[safeUser.role] || 'dashboard.html'
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ ok: false, error: 'Server error during login.' });
  }
});

/**
 * GET /api/me
 * Returns the currently authenticated user from the Bearer token.
 */
router.get('/me', optionalAuth, function (req, res) {
  if (!req.user) {
    return res.status(401).json({ ok: false, error: 'Not authenticated.' });
  }
  return res.json({ ok: true, user: req.user });
});

module.exports = router;
