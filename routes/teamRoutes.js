const express = require('express');
const Team = require('../models/Team');
const { optionalAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

/**
 * GET /api/teams
 * Restricted to authorized personnel (coordinator & responder).
 */
router.get('/', optionalAuth, requireRole(['coordinator', 'responder']), async function (req, res) {
  try {
    const teams = await Team.find({}).sort({ id: 1 }).lean();
    return res.json({ ok: true, teams: teams });
  } catch (err) {
    console.error('GET /api/teams error:', err);
    return res.status(500).json({ ok: false, error: 'Failed to retrieve response teams.' });
  }
});

module.exports = router;
