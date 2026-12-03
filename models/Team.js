const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    specialisation: { type: String, required: true },
    baseBorough: { type: String, required: true },
    membersCount: { type: Number, default: 5 },
    leadName: { type: String, default: '' },
    availability: {
      type: String,
      default: 'Available',
      enum: ['Available', 'Busy']
    },
    currentIncidentId: { type: String, default: null },
    completedMissions: { type: Number, default: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Team', teamSchema);
