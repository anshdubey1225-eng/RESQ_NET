/**
 * RESQNET Backend — Priority Scoring, Lifecycle Validation & Duplicate Detection
 * Preserves the exact rule-based 0-100 scoring algorithm from the frontend.
 */

const SEVERITY_WEIGHTS = {
  Critical: 60,
  High: 42,
  Medium: 24,
  Low: 10
};

const VALID_TRANSITIONS = {
  Reported: ['Dispatched'],
  Dispatched: ['In Progress', 'Resolved'],
  'In Progress': ['Resolved'],
  Resolved: []
};

const BOROUGHS = {
  Manhattan: { lat: 40.7831, lng: -73.9712 },
  Brooklyn: { lat: 40.6782, lng: -73.9442 },
  Queens: { lat: 40.7282, lng: -73.7949 },
  Bronx: { lat: 40.8448, lng: -73.8648 },
  'Staten Island': { lat: 40.5795, lng: -74.1502 }
};

function generateId(prefix) {
  const tag = prefix || 'ID';
  const timePart = String(Date.now()).slice(-4);
  const randPart = String(Math.floor(100 + Math.random() * 900));
  return tag + '-' + timePart + randPart;
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const nums = [lat1, lng1, lat2, lng2].map(Number);
  if (nums.some(function (n) { return isNaN(n); })) return Infinity;

  const R = 6371;
  const toRad = function (deg) { return (deg * Math.PI) / 180; };
  const dLat = toRad(nums[2] - nums[0]);
  const dLng = toRad(nums[3] - nums[1]);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(nums[0])) * Math.cos(toRad(nums[2])) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function calculatePriorityScore(incident, nowMs) {
  const severity = incident && incident.severity ? incident.severity : 'Low';
  const severityScore = SEVERITY_WEIGHTS[severity] || 10;

  const people = Math.max(1, parseInt(incident && incident.peopleAffected, 10) || 1);
  const affectedScore = Math.min(25, Math.round(Math.sqrt(people) * 3.5));

  let waitMinutes = 0;
  if (incident && incident.reportedAt && incident.status !== 'Resolved' && incident.status !== 'Merged') {
    const start = new Date(incident.reportedAt).getTime();
    const current = typeof nowMs === 'number' ? nowMs : Date.now();
    if (!isNaN(start)) {
      waitMinutes = Math.max(0, Math.round((current - start) / 60000));
    }
  }
  const waitScore = Math.min(15, Math.floor(waitMinutes / 8));
  const total = Math.min(100, Math.max(0, severityScore + affectedScore + waitScore));

  return {
    score: total,
    breakdown: {
      severityScore: severityScore,
      affectedScore: affectedScore,
      waitScore: waitScore,
      waitingMinutes: waitMinutes
    }
  };
}

function isValidTransition(fromStatus, toStatus) {
  const allowed = VALID_TRANSITIONS[fromStatus] || [];
  return allowed.indexOf(toStatus) !== -1;
}

function tokenize(text) {
  const stop = {
    the: 1, and: 1, near: 1, at: 1, in: 1, on: 1, of: 1, a: 1, an: 1, to: 1, for: 1, with: 1, reported: 1
  };
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(function (w) { return w.length > 2 && !stop[w]; });
}

function keywordSimilarity(textA, textB) {
  const tokensA = tokenize(textA);
  const tokensB = tokenize(textB);
  if (!tokensA.length || !tokensB.length) return 0;

  const setA = {};
  tokensA.forEach(function (t) { setA[t] = true; });
  const setB = {};
  tokensB.forEach(function (t) { setB[t] = true; });

  let intersection = 0;
  Object.keys(setA).forEach(function (k) {
    if (setB[k]) intersection++;
  });
  const union = Object.keys(Object.assign({}, setA, setB)).length;
  return union > 0 ? intersection / union : 0;
}

function findPotentialDuplicates(candidate, existingIncidents) {
  const matches = [];
  const candTime = candidate.reportedAt ? new Date(candidate.reportedAt).getTime() : Date.now();
  const candText = (candidate.title || '') + ' ' + (candidate.location || '') + ' ' + (candidate.description || '');

  (existingIncidents || []).forEach(function (inc) {
    if (!inc || inc.id === candidate.id) return;
    if (inc.status === 'Resolved' || inc.status === 'Merged') return;

    let confidence = 0;
    const reasons = [];

    if (inc.category === candidate.category) {
      confidence += 35;
      reasons.push('Same category (' + inc.category + ')');
    }

    const distKm = haversineKm(candidate.lat, candidate.lng, inc.lat, inc.lng);
    if (distKm <= 1.2) {
      confidence += 30;
      reasons.push('Within ' + distKm.toFixed(2) + ' km');
    } else if (inc.borough && candidate.borough && inc.borough === candidate.borough) {
      confidence += 12;
      reasons.push('Same borough (' + inc.borough + ')');
    }

    const incTime = inc.reportedAt ? new Date(inc.reportedAt).getTime() : 0;
    const diffMinutes = Math.abs(candTime - incTime) / 60000;
    if (!isNaN(diffMinutes) && diffMinutes <= 180) {
      confidence += 15;
      reasons.push('Reported within ' + Math.round(diffMinutes) + 'm');
    }

    const incText = (inc.title || '') + ' ' + (inc.location || '') + ' ' + (inc.description || '');
    const sim = keywordSimilarity(candText, incText);
    if (sim >= 0.2) {
      confidence += 25;
      reasons.push('Similar wording (' + Math.round(sim * 100) + '%)');
    }

    if (confidence >= 55) {
      matches.push({
        incident: inc,
        confidence: Math.min(99, confidence),
        reasons: reasons
      });
    }
  });

  matches.sort(function (a, b) { return b.confidence - a.confidence; });
  return matches;
}

/**
 * Strips sensitive personal info and internal operational details for public tracking.
 */
function getPublicIncidentSummary(inc) {
  if (!inc) return null;
  const milestones = [];
  if (inc.reportedAt) {
    milestones.push({ label: 'Emergency report logged in RESQNET.', timestamp: inc.reportedAt });
  }
  if (inc.dispatchedAt) {
    milestones.push({ label: 'Response unit dispatched to incident area.', timestamp: inc.dispatchedAt });
  }
  if (inc.inProgressAt) {
    milestones.push({ label: 'Response unit on scene — work in progress.', timestamp: inc.inProgressAt });
  }
  if (inc.resolvedAt) {
    milestones.push({ label: 'Incident marked resolved.', timestamp: inc.resolvedAt });
  }

  return {
    id: inc.id,
    title: inc.title,
    category: inc.category,
    severity: inc.severity,
    status: inc.status,
    borough: inc.borough,
    reportedAt: inc.reportedAt,
    dispatchedAt: inc.dispatchedAt,
    inProgressAt: inc.inProgressAt,
    resolvedAt: inc.resolvedAt,
    mergedIntoId: inc.mergedIntoId || null,
    dispatchState: inc.assignedTeamId ? 'Response Unit Assigned' : 'Awaiting Dispatch',
    milestones: milestones,
    isPublicView: true
  };
}

module.exports = {
  BOROUGHS: BOROUGHS,
  generateId: generateId,
  calculatePriorityScore: calculatePriorityScore,
  isValidTransition: isValidTransition,
  findPotentialDuplicates: findPotentialDuplicates,
  getPublicIncidentSummary: getPublicIncidentSummary
};
