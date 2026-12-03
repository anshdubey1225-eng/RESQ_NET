const express = require('express');
const Incident = require('../models/Incident');
const Team = require('../models/Team');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const priority = require('../utils/priority');
const { optionalAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

const VALID_CATEGORIES = [
  'Fire',
  'Medical emergency',
  'Structural collapse',
  'Explosion',
  'Road accident',
  'Flood',
  'Other'
];
const VALID_SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];

function sanitizeText(val, maxLen) {
  const clean = String(val || '').trim().replace(/\s+/g, ' ');
  return maxLen && clean.length > maxLen ? clean.slice(0, maxLen) : clean;
}

/**
 * GET /api/incidents
 * Restricted:
 * - coordinator: sees all incidents (optional ?includeMerged=true)
 * - responder: sees incidents assigned to their team
 * - citizen: sees only their own submitted incidents
 * - guest: 401 Unauthorized
 */
router.get('/', optionalAuth, requireRole(['citizen', 'coordinator', 'responder']), async function (req, res) {
  try {
    const includeMerged = req.query.includeMerged === 'true';
    const filter = includeMerged ? {} : { status: { $ne: 'Merged' } };

    if (req.user.role === 'citizen') {
      filter.$or = [{ reporterEmail: req.user.email }, { reporterName: req.user.name }];
    } else if (req.user.role === 'responder') {
      if (req.user.teamId) {
        filter.assignedTeamId = req.user.teamId;
      } else {
        filter.assignedTeamId = { $ne: null };
      }
    }

    const incidents = await Incident.find(filter).sort({ reportedAt: -1 }).lean();
    return res.json({ ok: true, incidents: incidents });
  } catch (err) {
    console.error('GET /api/incidents error:', err);
    return res.status(500).json({ ok: false, error: 'Failed to retrieve incidents.' });
  }
});

/**
 * GET /api/incidents/:id
 * Public-safe for guests (and citizens viewing reports they did not submit).
 * Full details for coordinators, responders, and the submitting citizen.
 */
router.get('/:id', optionalAuth, async function (req, res) {
  try {
    const incId = String(req.params.id || '').trim().toUpperCase();
    const incident = await Incident.findOne({ id: incId }).lean();
    if (!incident) {
      return res.status(404).json({ ok: false, error: 'Incident not found.' });
    }

    const isStaff = req.user && (req.user.role === 'coordinator' || req.user.role === 'responder');
    const isOwnerCitizen =
      req.user &&
      req.user.role === 'citizen' &&
      (incident.reporterEmail === req.user.email || incident.reporterName === req.user.name);

    if (isStaff || isOwnerCitizen) {
      return res.json({ ok: true, incident: incident, isPublicView: false });
    }

    return res.json({
      ok: true,
      incident: priority.getPublicIncidentSummary(incident),
      isPublicView: true
    });
  } catch (err) {
    console.error('GET /api/incidents/:id error:', err);
    return res.status(500).json({ ok: false, error: 'Failed to retrieve incident.' });
  }
});

/**
 * POST /api/incidents
 * Public endpoint: allows both guests (no login) and authenticated citizens/coordinators
 * to submit emergency reports. Validates input, checks duplicates, scores priority,
 * saves to MongoDB, and creates notifications + audit log.
 */
router.post('/', optionalAuth, async function (req, res) {
  try {
    const body = req.body || {};
    const title = sanitizeText(body.title, 140);
    const category = body.category;
    const severity = body.severity;
    const location = sanitizeText(body.location, 180);
    const borough = body.borough;
    const description = sanitizeText(body.description, 800);
    const peopleAffected = parseInt(body.peopleAffected, 10);

    if (title.length < 4) {
      return res.status(400).json({ ok: false, error: 'Title must be at least 4 characters.' });
    }
    if (VALID_CATEGORIES.indexOf(category) === -1) {
      return res.status(400).json({ ok: false, error: 'Invalid emergency category.' });
    }
    if (VALID_SEVERITIES.indexOf(severity) === -1) {
      return res.status(400).json({ ok: false, error: 'Invalid severity level.' });
    }
    if (location.length < 3) {
      return res.status(400).json({ ok: false, error: 'Location must be at least 3 characters.' });
    }
    if (!priority.BOROUGHS[borough]) {
      return res.status(400).json({ ok: false, error: 'Invalid NYC borough.' });
    }
    if (description.length < 10) {
      return res.status(400).json({ ok: false, error: 'Description must be at least 10 characters.' });
    }
    if (isNaN(peopleAffected) || peopleAffected < 1 || peopleAffected > 100000) {
      return res.status(400).json({ ok: false, error: 'People affected must be between 1 and 100000.' });
    }

    const bCoords = priority.BOROUGHS[borough];
    const parsedLat = parseFloat(body.lat);
    const parsedLng = parseFloat(body.lng);
    const lat = !isNaN(parsedLat) ? parsedLat : bCoords.lat;
    const lng = !isNaN(parsedLng) ? parsedLng : bCoords.lng;

    const isGuest = !req.user;
    const reporterName =
      sanitizeText(body.reporterName, 80) ||
      (!isGuest && req.user.name ? req.user.name : 'Anonymous Citizen');
    const reporterContact = sanitizeText(body.reporterContact, 60);
    const actorRole = isGuest ? 'guest' : req.user.role;
    const actorEmail = isGuest ? '' : req.user.email;

    // Generate guaranteed unique Incident ID
    let incidentId = priority.generateId('INC');
    while (await Incident.exists({ id: incidentId })) {
      incidentId = priority.generateId('INC');
    }

    const reportedAt = body.reportedAt ? new Date(body.reportedAt) : new Date();
    const newIncidentData = {
      id: incidentId,
      title: title,
      category: category,
      severity: severity,
      location: location,
      borough: borough,
      lat: lat,
      lng: lng,
      description: description,
      peopleAffected: peopleAffected,
      reportedAt: isNaN(reportedAt.getTime()) ? new Date() : reportedAt,
      reporterName: reporterName,
      reporterContact: reporterContact,
      reporterEmail: actorEmail,
      reporterId: isGuest ? null : req.user.id,
      isGuestReport: isGuest,
      status: 'Reported',
      assignedTeamId: null,
      notes: [
        {
          timestamp: new Date(),
          author: reporterName + ' (' + actorRole + ')',
          text: isGuest ? 'Emergency report submitted via public guest portal.' : 'Emergency report submitted via RESQNET portal.'
        }
      ],
      mergedReportIds: []
    };

    // Duplicate detection against active incidents in MongoDB
    const existingIncidents = await Incident.find({ status: { $nin: ['Resolved', 'Merged'] } }).lean();
    const potentialDupes = priority.findPotentialDuplicates(newIncidentData, existingIncidents);
    if (potentialDupes.length > 0) {
      newIncidentData.potentialDuplicateOf = potentialDupes[0].incident.id;
      newIncidentData.duplicateConfidence = potentialDupes[0].confidence;
    }

    const scored = priority.calculatePriorityScore(newIncidentData);
    newIncidentData.priorityScore = scored.score;
    newIncidentData.priorityBreakdown = scored.breakdown;

    const created = await Incident.create(newIncidentData);

    await Notification.create({
      id: priority.generateId('NTF'),
      type: severity === 'Critical' ? 'critical' : 'info',
      title: (severity === 'Critical' ? 'CRITICAL ALERT: ' : 'New Incident Reported: ') + incidentId,
      message: title + ' (' + severity + ' · ' + borough + ').',
      incidentId: incidentId
    });

    await AuditLog.create({
      id: priority.generateId('AUD'),
      action: 'CREATE',
      entityType: 'incident',
      entityId: incidentId,
      summary: 'Reported ' + severity + ' ' + category + ' in ' + borough + ': ' + title + (isGuest ? ' (Guest Report)' : ''),
      actorName: isGuest ? reporterName : req.user.name,
      actorRole: actorRole,
      actorEmail: actorEmail
    });

    return res.status(201).json({
      ok: true,
      incident: created,
      duplicateMatch: potentialDupes.length > 0 ? {
        incidentId: potentialDupes[0].incident.id,
        title: potentialDupes[0].incident.title,
        confidence: potentialDupes[0].confidence,
        reasons: potentialDupes[0].reasons
      } : null
    });
  } catch (err) {
    console.error('POST /api/incidents error:', err);
    return res.status(500).json({ ok: false, error: 'Failed to save emergency report.' });
  }
});

/**
 * PATCH /api/incidents/:id/status
 * Restricted to coordinator or responder.
 * Enforces lifecycle transition guard and responder team ownership on the backend.
 * Automatically frees the assigned team when resolved.
 */
router.patch('/:id/status', optionalAuth, requireRole(['coordinator', 'responder']), async function (req, res) {
  try {
    const incId = String(req.params.id || '').trim().toUpperCase();
    const targetStatus = req.body && req.body.status;
    const noteText = sanitizeText(req.body && req.body.note, 300) || ('Status updated to ' + targetStatus + '.');

    const incident = await Incident.findOne({ id: incId });
    if (!incident) {
      return res.status(404).json({ ok: false, error: 'Incident not found.' });
    }

    if (!priority.isValidTransition(incident.status, targetStatus)) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid status transition: Cannot move directly from "' + incident.status + '" to "' + targetStatus + '".'
      });
    }

    if (req.user.role === 'responder') {
      if (!incident.assignedTeamId || (req.user.teamId && incident.assignedTeamId !== req.user.teamId)) {
        return res.status(403).json({
          ok: false,
          error: 'Only the assigned response team (' + (incident.assignedTeamId || 'Unassigned') + ') can update this incident.'
        });
      }
    }

    const prevStatus = incident.status;
    const now = new Date();
    incident.status = targetStatus;
    if (targetStatus === 'In Progress') incident.inProgressAt = now;
    if (targetStatus === 'Resolved') incident.resolvedAt = now;

    const rescored = priority.calculatePriorityScore(incident);
    incident.priorityScore = rescored.score;
    incident.priorityBreakdown = rescored.breakdown;
    incident.notes.push({
      timestamp: now,
      author: req.user.name + ' (' + req.user.role + ')',
      text: '[' + targetStatus + '] ' + noteText
    });

    await incident.save();

    if (targetStatus === 'Resolved' && incident.assignedTeamId) {
      await Team.findOneAndUpdate(
        { id: incident.assignedTeamId },
        {
          $set: { availability: 'Available', currentIncidentId: null },
          $inc: { completedMissions: 1 }
        }
      );
    }

    await AuditLog.create({
      id: priority.generateId('AUD'),
      action: targetStatus === 'Resolved' ? 'RESOLVE' : 'STATUS_UPDATE',
      entityType: 'incident',
      entityId: incident.id,
      summary: 'Transitioned ' + incident.id + ' from ' + prevStatus + ' to ' + targetStatus + '.',
      actorName: req.user.name,
      actorRole: req.user.role,
      actorEmail: req.user.email
    });

    await Notification.create({
      id: priority.generateId('NTF'),
      type: targetStatus === 'Resolved' ? 'resolved' : 'status',
      title: (targetStatus === 'Resolved' ? 'Incident Resolved: ' : 'Status Updated: ') + incident.id,
      message: incident.title + ' is now ' + targetStatus + '.',
      incidentId: incident.id
    });

    return res.json({ ok: true, incident: incident });
  } catch (err) {
    console.error('PATCH /api/incidents/:id/status error:', err);
    return res.status(500).json({ ok: false, error: 'Failed to update incident status.' });
  }
});

/**
 * PATCH /api/incidents/:id/assign
 * Restricted to coordinator.
 * Validates team availability to prevent double-booking, marks team Busy,
 * and sets incident status to Dispatched.
 */
router.patch('/:id/assign', optionalAuth, requireRole(['coordinator']), async function (req, res) {
  try {
    const incId = String(req.params.id || '').trim().toUpperCase();
    const teamId = String((req.body && req.body.teamId) || '').trim().toUpperCase();

    const incident = await Incident.findOne({ id: incId });
    if (!incident) {
      return res.status(404).json({ ok: false, error: 'Incident not found.' });
    }
    if (incident.status !== 'Reported') {
      return res.status(400).json({ ok: false, error: 'Only incidents in "Reported" status can be dispatched.' });
    }

    const team = await Team.findOne({ id: teamId });
    if (!team) {
      return res.status(404).json({ ok: false, error: 'Response team not found.' });
    }
    if (team.availability !== 'Available') {
      return res.status(409).json({
        ok: false,
        error: team.name + ' is currently Busy on incident ' + (team.currentIncidentId || 'another mission') + '.'
      });
    }

    const now = new Date();
    team.availability = 'Busy';
    team.currentIncidentId = incident.id;
    await team.save();

    incident.assignedTeamId = team.id;
    incident.status = 'Dispatched';
    incident.dispatchedAt = now;
    const rescored = priority.calculatePriorityScore(incident);
    incident.priorityScore = rescored.score;
    incident.priorityBreakdown = rescored.breakdown;
    incident.notes.push({
      timestamp: now,
      author: req.user.name + ' (coordinator)',
      text: 'Assigned ' + team.name + ' (' + team.specialisation + ') and dispatched.'
    });
    await incident.save();

    await AuditLog.create({
      id: priority.generateId('AUD'),
      action: 'ASSIGN_TEAM',
      entityType: 'incident',
      entityId: incident.id,
      summary: 'Assigned ' + team.name + ' (' + team.id + ') to ' + incident.id + '.',
      actorName: req.user.name,
      actorRole: req.user.role,
      actorEmail: req.user.email
    });

    await Notification.create({
      id: priority.generateId('NTF'),
      type: 'dispatch',
      title: 'Team Dispatched: ' + team.id + ' → ' + incident.id,
      message: team.name + ' assigned to ' + incident.title + '.',
      incidentId: incident.id
    });

    return res.json({ ok: true, incident: incident, team: team });
  } catch (err) {
    console.error('PATCH /api/incidents/:id/assign error:', err);
    return res.status(500).json({ ok: false, error: 'Failed to assign response team.' });
  }
});

/**
 * PATCH /api/incidents/:id/severity
 * Restricted to coordinator: updates severity and logs override reason.
 */
router.patch('/:id/severity', optionalAuth, requireRole(['coordinator']), async function (req, res) {
  try {
    const incId = String(req.params.id || '').trim().toUpperCase();
    const newSeverity = req.body && req.body.severity;
    const reason = sanitizeText(req.body && req.body.reason, 200);

    if (VALID_SEVERITIES.indexOf(newSeverity) === -1) {
      return res.status(400).json({ ok: false, error: 'Invalid severity level.' });
    }
    if (reason.length < 4) {
      return res.status(400).json({ ok: false, error: 'Please provide a reason for the severity change.' });
    }

    const incident = await Incident.findOne({ id: incId });
    if (!incident) {
      return res.status(404).json({ ok: false, error: 'Incident not found.' });
    }

    const oldSeverity = incident.severity;
    incident.severity = newSeverity;
    const rescored = priority.calculatePriorityScore(incident);
    incident.priorityScore = rescored.score;
    incident.priorityBreakdown = rescored.breakdown;
    incident.notes.push({
      timestamp: new Date(),
      author: req.user.name + ' (coordinator)',
      text: 'Severity adjusted from ' + oldSeverity + ' to ' + newSeverity + ': ' + reason
    });
    await incident.save();

    await AuditLog.create({
      id: priority.generateId('AUD'),
      action: 'PRIORITY_OVERRIDE',
      entityType: 'incident',
      entityId: incident.id,
      summary: 'Changed severity ' + oldSeverity + ' → ' + newSeverity + ' (' + reason + ').',
      actorName: req.user.name,
      actorRole: req.user.role,
      actorEmail: req.user.email
    });

    return res.json({ ok: true, incident: incident });
  } catch (err) {
    console.error('PATCH /api/incidents/:id/severity error:', err);
    return res.status(500).json({ ok: false, error: 'Failed to update severity.' });
  }
});

/**
 * POST /api/incidents/:id/merge
 * Restricted to coordinator: merges source duplicate incident into target incident.
 */
router.post('/:id/merge', optionalAuth, requireRole(['coordinator']), async function (req, res) {
  try {
    const targetId = String(req.params.id || '').trim().toUpperCase();
    const sourceId = String((req.body && req.body.sourceId) || '').trim().toUpperCase();

    if (!sourceId || sourceId === targetId) {
      return res.status(400).json({ ok: false, error: 'Invalid source incident ID for merge.' });
    }

    const target = await Incident.findOne({ id: targetId });
    const source = await Incident.findOne({ id: sourceId });
    if (!target || !source) {
      return res.status(404).json({ ok: false, error: 'Target or source incident not found.' });
    }
    if (source.status === 'Merged') {
      return res.status(400).json({ ok: false, error: 'Source incident is already merged.' });
    }

    const now = new Date();
    source.status = 'Merged';
    source.mergedIntoId = target.id;
    source.notes.push({
      timestamp: now,
      author: req.user.name + ' (coordinator)',
      text: 'Merged into primary incident ' + target.id + '.'
    });
    await source.save();

    if (target.mergedReportIds.indexOf(source.id) === -1) {
      target.mergedReportIds.push(source.id);
    }
    target.peopleAffected = Math.max(target.peopleAffected || 1, source.peopleAffected || 1);
    const rescored = priority.calculatePriorityScore(target);
    target.priorityScore = rescored.score;
    target.priorityBreakdown = rescored.breakdown;
    target.notes.push({
      timestamp: now,
      author: req.user.name + ' (coordinator)',
      text: 'Merged duplicate report ' + source.id + ' ("' + source.title + '", reporter: ' + (source.reporterName || 'Anonymous') + ').'
    });
    await target.save();

    await AuditLog.create({
      id: priority.generateId('AUD'),
      action: 'MERGE_DUPLICATE',
      entityType: 'incident',
      entityId: target.id,
      summary: 'Merged duplicate ' + source.id + ' into ' + target.id + '.',
      actorName: req.user.name,
      actorRole: req.user.role,
      actorEmail: req.user.email
    });

    return res.json({ ok: true, target: target, source: source });
  } catch (err) {
    console.error('POST /api/incidents/:id/merge error:', err);
    return res.status(500).json({ ok: false, error: 'Failed to merge duplicate incident.' });
  }
});

module.exports = router;
