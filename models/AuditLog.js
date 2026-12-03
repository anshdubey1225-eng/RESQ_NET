const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    timestamp: { type: Date, default: Date.now },
    action: { type: String, required: true },
    entityType: { type: String, default: 'incident' },
    entityId: { type: String, default: '' },
    summary: { type: String, default: '' },
    actorName: { type: String, default: 'System' },
    actorRole: { type: String, default: 'system' },
    actorEmail: { type: String, default: '' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('AuditLog', auditLogSchema);
