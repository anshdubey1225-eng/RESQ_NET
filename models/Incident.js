const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema(
  {
    timestamp: { type: Date, default: Date.now },
    author: { type: String, required: true },
    text: { type: String, required: true }
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    category: {
      type: String,
      required: true,
      enum: [
        'Fire',
        'Medical emergency',
        'Structural collapse',
        'Explosion',
        'Road accident',
        'Flood',
        'Other'
      ]
    },
    severity: {
      type: String,
      required: true,
      enum: ['Critical', 'High', 'Medium', 'Low']
    },
    location: { type: String, required: true, trim: true, maxlength: 180 },
    borough: {
      type: String,
      required: true,
      enum: ['Manhattan', 'Brooklyn', 'Queens', 'Bronx', 'Staten Island']
    },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    description: { type: String, required: true, trim: true, maxlength: 800 },
    peopleAffected: { type: Number, required: true, min: 1, max: 100000 },
    reportedAt: { type: Date, default: Date.now },
    reporterName: { type: String, default: 'Anonymous Citizen' },
    reporterContact: { type: String, default: '' },
    reporterEmail: { type: String, default: '' },
    reporterId: { type: String, default: null },
    isGuestReport: { type: Boolean, default: false },
    status: {
      type: String,
      default: 'Reported',
      enum: ['Reported', 'Dispatched', 'In Progress', 'Resolved', 'Merged']
    },
    assignedTeamId: { type: String, default: null },
    dispatchedAt: { type: Date, default: null },
    inProgressAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
    priorityScore: { type: Number, default: 0 },
    priorityBreakdown: { type: mongoose.Schema.Types.Mixed, default: {} },
    potentialDuplicateOf: { type: String, default: null },
    duplicateConfidence: { type: Number, default: 0 },
    mergedIntoId: { type: String, default: null },
    mergedReportIds: { type: [String], default: [] },
    notes: { type: [noteSchema], default: [] }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Incident', incidentSchema);
