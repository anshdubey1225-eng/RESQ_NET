/**
 * RESQNET Backend — Initial MongoDB Seeder
 * Populates MongoDB Atlas on first startup when collections are empty,
 * and supports explicit Demo Reset for coordinators.
 */
const User = require('../models/User');
const Team = require('../models/Team');
const Incident = require('../models/Incident');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const priority = require('../utils/priority');

function minsAgo(mins) {
  return new Date(Date.now() - mins * 60000);
}

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 3600000);
}

function getDemoUsers() {
  return [
    {
      id: 'USR-CIT-01',
      name: 'Maya Lin',
      email: 'citizen@resqnet.demo',
      password: 'Citizen@123',
      role: 'citizen',
      title: 'NYC Citizen Reporter',
      teamId: null
    },
    {
      id: 'USR-CRD-01',
      name: 'Alex Mercer',
      email: 'coordinator@resqnet.demo',
      password: 'Coord@123',
      role: 'coordinator',
      title: 'Lead Emergency Coordinator',
      teamId: null
    },
    {
      id: 'USR-RSP-01',
      name: 'Capt. Elena Vance',
      email: 'responder@resqnet.demo',
      password: 'Respond@123',
      role: 'responder',
      title: 'Response Team Lead (Manhattan Engine 42)',
      teamId: 'TM-01'
    },
    {
      id: 'USR-RSP-02',
      name: 'Dr. Marcus Cole',
      email: 'medic@resqnet.demo',
      password: 'Respond@123',
      role: 'responder',
      title: 'Trauma Squad Lead (Metro Trauma Unit 7)',
      teamId: 'TM-02'
    }
  ];
}

function getDemoTeams() {
  return [
    {
      id: 'TM-01',
      name: 'Manhattan Engine 42',
      specialisation: 'Fire response team',
      membersCount: 6,
      availability: 'Available',
      currentIncidentId: null,
      completedMissions: 14,
      baseBorough: 'Manhattan'
    },
    {
      id: 'TM-02',
      name: 'Metro Trauma Unit 7',
      specialisation: 'Medical response team',
      membersCount: 4,
      availability: 'Busy',
      currentIncidentId: 'INC-1002',
      completedMissions: 21,
      baseBorough: 'Brooklyn'
    },
    {
      id: 'TM-03',
      name: 'Baxter Heavy Rescue 1',
      specialisation: 'Search and rescue team',
      membersCount: 8,
      availability: 'Busy',
      currentIncidentId: 'INC-1003',
      completedMissions: 11,
      baseBorough: 'Manhattan'
    },
    {
      id: 'TM-04',
      name: 'Harbor Hazmat & Disaster',
      specialisation: 'Disaster response team',
      membersCount: 7,
      availability: 'Available',
      currentIncidentId: null,
      completedMissions: 9,
      baseBorough: 'Staten Island'
    },
    {
      id: 'TM-05',
      name: 'Queens Rapid Response',
      specialisation: 'General emergency response team',
      membersCount: 5,
      availability: 'Available',
      currentIncidentId: null,
      completedMissions: 17,
      baseBorough: 'Queens'
    },
    {
      id: 'TM-06',
      name: 'Brooklyn Ladder 19',
      specialisation: 'Fire response team',
      membersCount: 6,
      availability: 'Busy',
      currentIncidentId: 'INC-1004',
      completedMissions: 19,
      baseBorough: 'Brooklyn'
    },
    {
      id: 'TM-07',
      name: 'Bronx Paramedic Squad 3',
      specialisation: 'Medical response team',
      membersCount: 4,
      availability: 'Available',
      currentIncidentId: null,
      completedMissions: 13,
      baseBorough: 'Bronx'
    }
  ];
}

function getDemoIncidents() {
  const raw = [
    {
      id: 'INC-1001',
      title: 'Transformer Explosion at Midtown Substation',
      category: 'Explosion',
      severity: 'Critical',
      location: 'W 42nd St & 8th Ave',
      borough: 'Manhattan',
      lat: 40.7575,
      lng: -73.9897,
      description: 'Loud electrical explosion with smoke rising from underground vault near transit hub.',
      peopleAffected: 35,
      reportedAt: minsAgo(48),
      reporterName: 'Maya Lin',
      reporterContact: '555-0142',
      reporterEmail: 'citizen@resqnet.demo',
      status: 'Reported',
      assignedTeamId: null,
      notes: [{ timestamp: minsAgo(48), author: 'Maya Lin (citizen)', text: 'Initial report submitted from street level.' }]
    },
    {
      id: 'INC-1002',
      title: 'Multi-Vehicle Pileup on Brooklyn Bridge Ramp',
      category: 'Road accident',
      severity: 'Critical',
      location: 'Brooklyn Bridge Exit Ramp',
      borough: 'Brooklyn',
      lat: 40.7001,
      lng: -73.989,
      description: 'Four-car collision blocking two lanes with multiple injured passengers requiring trauma care.',
      peopleAffected: 12,
      reportedAt: minsAgo(75),
      reporterName: 'Jordan Reyes',
      reporterContact: '555-0198',
      reporterEmail: 'public@resqnet.demo',
      status: 'In Progress',
      assignedTeamId: 'TM-02',
      dispatchedAt: minsAgo(66),
      inProgressAt: minsAgo(54),
      notes: [
        { timestamp: minsAgo(75), author: 'Jordan Reyes (citizen)', text: 'Emergency reported via RESQNET.' },
        { timestamp: minsAgo(66), author: 'Alex Mercer (coordinator)', text: 'Dispatched Metro Trauma Unit 7.' },
        { timestamp: minsAgo(54), author: 'Dr. Marcus Cole (responder)', text: 'On scene, triage underway.' }
      ]
    },
    {
      id: 'INC-1003',
      title: 'Partial Scaffolding Collapse on Broadway',
      category: 'Structural collapse',
      severity: 'Critical',
      location: 'Broadway & W 14th St',
      borough: 'Manhattan',
      lat: 40.7347,
      lng: -73.9906,
      description: 'Construction scaffolding gave way during high winds; two workers reported trapped.',
      peopleAffected: 9,
      reportedAt: minsAgo(62),
      reporterName: 'Maya Lin',
      reporterContact: '555-0142',
      reporterEmail: 'citizen@resqnet.demo',
      status: 'Dispatched',
      assignedTeamId: 'TM-03',
      dispatchedAt: minsAgo(52),
      notes: [
        { timestamp: minsAgo(62), author: 'Maya Lin (citizen)', text: 'Scaffolding collapsed onto sidewalk.' },
        { timestamp: minsAgo(52), author: 'Alex Mercer (coordinator)', text: 'Assigned Baxter Heavy Rescue 1.' }
      ]
    },
    {
      id: 'INC-1004',
      title: '3-Alarm Residential Fire in Williamsburg',
      category: 'Fire',
      severity: 'High',
      location: 'Bedford Ave & N 7th St',
      borough: 'Brooklyn',
      lat: 40.7176,
      lng: -73.9577,
      description: 'Heavy smoke from 4th floor apartment building; residents evacuating.',
      peopleAffected: 24,
      reportedAt: minsAgo(90),
      reporterName: 'Samira Patel',
      reporterContact: '555-0117',
      reporterEmail: 'public@resqnet.demo',
      status: 'In Progress',
      assignedTeamId: 'TM-06',
      dispatchedAt: minsAgo(82),
      inProgressAt: minsAgo(71),
      notes: [
        { timestamp: minsAgo(82), author: 'Alex Mercer (coordinator)', text: 'Dispatched Brooklyn Ladder 19.' },
        { timestamp: minsAgo(71), author: 'Brooklyn Ladder 19 (responder)', text: 'Primary search and hose line active.' }
      ]
    },
    {
      id: 'INC-1005',
      title: 'Midtown Substation Explosion & Smoke Plume',
      category: 'Explosion',
      severity: 'Critical',
      location: '8th Ave near W 42nd St',
      borough: 'Manhattan',
      lat: 40.7579,
      lng: -73.9891,
      description: 'Duplicate citizen report of transformer blast and smoke near 42nd Street subway entrance.',
      peopleAffected: 30,
      reportedAt: minsAgo(40),
      reporterName: 'Devon Brooks',
      reporterContact: '555-0183',
      reporterEmail: 'public@resqnet.demo',
      status: 'Reported',
      assignedTeamId: null,
      potentialDuplicateOf: 'INC-1001',
      duplicateConfidence: 88,
      notes: [{ timestamp: minsAgo(40), author: 'Devon Brooks (citizen)', text: 'Smoke pouring out near 8th Ave.' }]
    },
    {
      id: 'INC-1006',
      title: 'Flash Flooding Under Queensboro Plaza',
      category: 'Flood',
      severity: 'High',
      location: 'Queens Plaza South',
      borough: 'Queens',
      lat: 40.7489,
      lng: -73.9374,
      description: 'Burst water main submerging intersection and stalling commuter buses.',
      peopleAffected: 18,
      reportedAt: minsAgo(55),
      reporterName: 'Nina Alvarez',
      reporterContact: '555-0166',
      reporterEmail: 'public@resqnet.demo',
      status: 'Reported',
      assignedTeamId: null,
      notes: [{ timestamp: minsAgo(55), author: 'Nina Alvarez (citizen)', text: 'Water rising rapidly at intersection.' }]
    },
    {
      id: 'INC-1007',
      title: 'Cardiac Emergency at Fordham Plaza',
      category: 'Medical emergency',
      severity: 'High',
      location: 'E Fordham Rd & 3rd Ave',
      borough: 'Bronx',
      lat: 40.8615,
      lng: -73.8902,
      description: 'Elderly commuter collapsed at bus terminal; bystanders performing CPR.',
      peopleAffected: 2,
      reportedAt: minsAgo(25),
      reporterName: 'Carlos Mendez',
      reporterContact: '555-0120',
      reporterEmail: 'public@resqnet.demo',
      status: 'Reported',
      assignedTeamId: null,
      notes: [{ timestamp: minsAgo(25), author: 'Carlos Mendez (citizen)', text: 'Urgent medical aid needed.' }]
    },
    {
      id: 'INC-1008',
      title: 'Coastal Surge Flooding Near St. George Ferry',
      category: 'Flood',
      severity: 'Medium',
      location: 'Richmond Terrace',
      borough: 'Staten Island',
      lat: 40.6437,
      lng: -74.0736,
      description: 'Storm drain backup causing roadway flooding along ferry terminal approach.',
      peopleAffected: 10,
      reportedAt: hoursAgo(3),
      reporterName: 'Owen Gallagher',
      reporterContact: '555-0155',
      reporterEmail: 'public@resqnet.demo',
      status: 'Resolved',
      assignedTeamId: 'TM-04',
      dispatchedAt: hoursAgo(2.7),
      inProgressAt: hoursAgo(2.4),
      resolvedAt: hoursAgo(1.5),
      notes: [
        { timestamp: hoursAgo(2.7), author: 'Alex Mercer (coordinator)', text: 'Harbor Hazmat & Disaster dispatched.' },
        { timestamp: hoursAgo(1.5), author: 'Harbor Hazmat & Disaster (responder)', text: 'Drains cleared and traffic restored.' }
      ]
    },
    {
      id: 'INC-1009',
      title: 'Minor Kitchen Grease Fire in Astoria',
      category: 'Fire',
      severity: 'Low',
      location: 'Steinway St & 30th Ave',
      borough: 'Queens',
      lat: 40.7646,
      lng: -73.9175,
      description: 'Small restaurant kitchen fire extinguished by staff; ventilation check requested.',
      peopleAffected: 4,
      reportedAt: hoursAgo(4.5),
      reporterName: 'Maya Lin',
      reporterContact: '555-0142',
      reporterEmail: 'citizen@resqnet.demo',
      status: 'Resolved',
      assignedTeamId: 'TM-05',
      dispatchedAt: hoursAgo(4.3),
      inProgressAt: hoursAgo(4.1),
      resolvedAt: hoursAgo(3.4),
      notes: [{ timestamp: hoursAgo(3.4), author: 'Queens Rapid Response (responder)', text: 'Thermal check clear, incident resolved.' }]
    }
  ];

  return raw.map(function (inc) {
    const scored = priority.calculatePriorityScore(inc);
    return Object.assign({}, inc, {
      priorityScore: scored.score,
      priorityBreakdown: scored.breakdown
    });
  });
}

function getDemoNotifications() {
  return [
    {
      id: 'NTF-9001',
      type: 'critical',
      title: 'CRITICAL ALERT: INC-1001',
      message: 'Transformer Explosion at Midtown Substation (Manhattan) — 35 affected.',
      incidentId: 'INC-1001',
      timestamp: minsAgo(48),
      read: false
    },
    {
      id: 'NTF-9002',
      type: 'dispatch',
      title: 'Team Dispatched: TM-03 → INC-1003',
      message: 'Baxter Heavy Rescue 1 assigned to Partial Scaffolding Collapse on Broadway.',
      incidentId: 'INC-1003',
      timestamp: minsAgo(52),
      read: false
    },
    {
      id: 'NTF-9003',
      type: 'status',
      title: 'Status Updated: INC-1002',
      message: 'Multi-Vehicle Pileup on Brooklyn Bridge Ramp is now In Progress.',
      incidentId: 'INC-1002',
      timestamp: minsAgo(54),
      read: true
    }
  ];
}

function getDemoAuditLogs() {
  return [
    {
      id: 'AUD-8001',
      timestamp: minsAgo(48),
      action: 'CREATE',
      entityType: 'incident',
      entityId: 'INC-1001',
      summary: 'Reported Critical Explosion in Manhattan: Transformer Explosion at Midtown Substation',
      actorName: 'Maya Lin',
      actorRole: 'citizen',
      actorEmail: 'citizen@resqnet.demo'
    },
    {
      id: 'AUD-8002',
      timestamp: minsAgo(52),
      action: 'ASSIGN_TEAM',
      entityType: 'incident',
      entityId: 'INC-1003',
      summary: 'Assigned Baxter Heavy Rescue 1 (TM-03) to INC-1003.',
      actorName: 'Alex Mercer',
      actorRole: 'coordinator',
      actorEmail: 'coordinator@resqnet.demo'
    },
    {
      id: 'AUD-8003',
      timestamp: minsAgo(54),
      action: 'STATUS_UPDATE',
      entityType: 'incident',
      entityId: 'INC-1002',
      summary: 'Moved INC-1002 from Dispatched to In Progress.',
      actorName: 'Dr. Marcus Cole',
      actorRole: 'responder',
      actorEmail: 'medic@resqnet.demo'
    }
  ];
}

async function seedIfEmpty() {
  const userCount = await User.countDocuments();
  if (userCount > 0) return false;

  await resetAllDemoData();
  console.log('Seeded initial RESQNET demo data into MongoDB.');
  return true;
}

async function resetAllDemoData() {
  await Promise.all([
    User.deleteMany({}),
    Team.deleteMany({}),
    Incident.deleteMany({}),
    Notification.deleteMany({}),
    AuditLog.deleteMany({})
  ]);

  await User.insertMany(getDemoUsers());
  await Team.insertMany(getDemoTeams());
  await Incident.insertMany(getDemoIncidents());
  await Notification.insertMany(getDemoNotifications());
  await AuditLog.insertMany(getDemoAuditLogs());
}

module.exports = {
  seedIfEmpty: seedIfEmpty,
  resetAllDemoData: resetAllDemoData
};
