const express = require('express');
const Incident = require('../models/Incident');
const Team = require('../models/Team');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

/**
 * GET /api/dashboard
 * - For guests: returns only aggregate public simulation counts (used on index.html).
 * - For coordinators & responders: returns full KPIs, incidents, teams, notifications, and audit logs.
 */
router.get('/', optionalAuth, async function (req, res) {
  try {
    const incidents = await Incident.find({ status: { $ne: 'Merged' } }).sort({ reportedAt: -1 }).lean();
    const teams = await Team.find({}).sort({ id: 1 }).lean();

    const active = incidents.filter(function (i) { return i.status !== 'Resolved'; });
    const criticalActive = active.filter(function (i) { return i.severity === 'Critical'; });
    const resolved = incidents.filter(function (i) { return i.status === 'Resolved'; });
    const availableTeams = teams.filter(function (t) { return t.availability === 'Available'; });
    const busyTeams = teams.filter(function (t) { return t.availability === 'Busy'; });

    const kpis = {
      totalIncidents: incidents.length,
      activeEmergencies: active.length,
      criticalIncidents: criticalActive.length,
      resolvedIncidents: resolved.length,
      availableTeams: availableTeams.length,
      busyTeams: busyTeams.length,
      totalTeams: teams.length
    };

    if (!req.user || (req.user.role !== 'coordinator' && req.user.role !== 'responder')) {
      return res.json({ ok: true, kpis: kpis, isPublicSummary: true });
    }

    const notifications = await Notification.find({}).sort({ timestamp: -1 }).limit(30).lean();
    const auditLogs = await AuditLog.find({}).sort({ timestamp: -1 }).limit(30).lean();

    return res.json({
      ok: true,
      kpis: kpis,
      incidents: incidents,
      teams: teams,
      notifications: notifications,
      auditLogs: auditLogs,
      isPublicSummary: false
    });
  } catch (err) {
    console.error('GET /api/dashboard error:', err);
    return res.status(500).json({ ok: false, error: 'Failed to load dashboard statistics.' });
  }
});

module.exports = router;
