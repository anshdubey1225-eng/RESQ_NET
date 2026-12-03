const assert = require('assert');
const priority = require('../utils/priority');
const auth = require('../middleware/auth');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('PASS:', name);
  } catch (err) {
    console.error('FAIL:', name, err);
    process.exitCode = 1;
  }
}

test('Priority scoring ranks Critical higher than Low within 0-100', function () {
  const crit = priority.calculatePriorityScore({ severity: 'Critical', peopleAffected: 30, reportedAt: new Date() });
  const low = priority.calculatePriorityScore({ severity: 'Low', peopleAffected: 1, reportedAt: new Date() });
  assert.ok(crit.score <= 100 && crit.score >= 60);
  assert.ok(low.score >= 0 && low.score < 30);
  assert.ok(crit.score > low.score);
});

test('Lifecycle transition guard blocks invalid status jumps', function () {
  assert.strictEqual(priority.isValidTransition('Reported', 'Dispatched'), true);
  assert.strictEqual(priority.isValidTransition('Reported', 'Resolved'), false);
  assert.strictEqual(priority.isValidTransition('Dispatched', 'In Progress'), true);
  assert.strictEqual(priority.isValidTransition('In Progress', 'Resolved'), true);
});

test('Public incident summary strips sensitive fields', function () {
  const pub = priority.getPublicIncidentSummary({
    id: 'INC-1001',
    title: 'Substation Blast',
    category: 'Explosion',
    severity: 'Critical',
    status: 'Reported',
    borough: 'Manhattan',
    reportedAt: new Date(),
    reporterName: 'Maya Lin',
    reporterContact: '555-0142',
    reporterEmail: 'citizen@resqnet.demo',
    priorityScore: 88,
    assignedTeamId: null
  });
  assert.strictEqual(pub.id, 'INC-1001');
  assert.strictEqual(pub.reporterName, undefined);
  assert.strictEqual(pub.reporterContact, undefined);
  assert.strictEqual(pub.reporterEmail, undefined);
  assert.strictEqual(pub.priorityScore, undefined);
  assert.strictEqual(pub.isPublicView, true);
});

test('Auth token sign and verify round-trips user role', function () {
  const token = auth.signToken({
    id: 'USR-CRD-01',
    name: 'Alex Mercer',
    email: 'coordinator@resqnet.demo',
    role: 'coordinator'
  });
  const decoded = auth.verifyToken(token);
  assert.strictEqual(decoded.role, 'coordinator');
  assert.strictEqual(decoded.email, 'coordinator@resqnet.demo');
  assert.strictEqual(auth.verifyToken(token + 'tampered'), null);
});

console.log('\nBackend tests passing:', passed);
