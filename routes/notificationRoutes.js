const express = require('express');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const { optionalAuth, requireRole } = require('../middleware/auth');
const { resetAllDemoData } = require('../seed/seedData');

const router = express.Router();

router.get('/notifications', optionalAuth, requireRole(['citizen', 'coordinator', 'responder']), async function (req, res) {
  try {
    const notifications = await Notification.find({}).sort({ timestamp: -1 }).limit(60).lean();
    return res.json({ ok: true, notifications: notifications });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Failed to fetch notifications.' });
  }
});

router.patch('/notifications/read-all', optionalAuth, requireRole(['citizen', 'coordinator', 'responder']), async function (req, res) {
  try {
    await Notification.updateMany({}, { $set: { read: true } });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Failed to mark notifications read.' });
  }
});

router.patch('/notifications/:id/read', optionalAuth, requireRole(['citizen', 'coordinator', 'responder']), async function (req, res) {
  try {
    await Notification.findOneAndUpdate({ id: req.params.id }, { $set: { read: true } });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Failed to mark notification read.' });
  }
});

router.get('/audit-logs', optionalAuth, requireRole(['citizen', 'coordinator', 'responder']), async function (req, res) {
  try {
    const auditLogs = await AuditLog.find({}).sort({ timestamp: -1 }).limit(100).lean();
    return res.json({ ok: true, auditLogs: auditLogs });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Failed to fetch audit logs.' });
  }
});

router.post('/reset-demo', optionalAuth, requireRole(['citizen', 'coordinator', 'responder']), async function (req, res) {
  try {
    await resetAllDemoData();
    return res.json({ ok: true, message: 'Demo dataset reset in MongoDB.' });
  } catch (err) {
    console.error('POST /api/reset-demo error:', err);
    return res.status(500).json({ ok: false, error: 'Failed to reset demo data.' });
  }
});

module.exports = router;
