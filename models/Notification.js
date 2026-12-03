const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    type: {
      type: String,
      default: 'info',
      enum: ['critical', 'dispatch', 'status', 'resolved', 'info']
    },
    title: { type: String, required: true },
    message: { type: String, default: '' },
    incidentId: { type: String, default: null },
    timestamp: { type: Date, default: Date.now },
    read: { type: Boolean, default: false }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Notification', notificationSchema);
