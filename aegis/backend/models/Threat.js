// backend/models/Threat.js
const mongoose = require('mongoose');

const threatSchema = new mongoose.Schema({
  cveId: { type: String, required: true, unique: true, index: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  cvss: { type: Number, min: 0, max: 10 },
  cvssVector: { type: String, default: '' },
  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    required: true,
    index: true,
  },
  affectedProducts: [{ vendor: String, product: String, version: String }],
  publishedDate: { type: Date, index: true },
  modifiedDate: { type: Date },
  exploitAvailable: { type: Boolean, default: false, index: true },
  patchAvailable: { type: Boolean, default: false },
  epssScore: { type: Number, default: 0 },
  epssPercentile: { type: Number, default: 0 },
  references: [{ type: String }],
  tags: [{ type: String }],
  attackVector: { type: String, default: '' },
  attackComplexity: { type: String, default: '' },
  privilegesRequired: { type: String, default: '' },
  userInteraction: { type: String, default: '' },
  scope: { type: String, default: '' },
  confidentialityImpact: { type: String, default: '' },
  integrityImpact: { type: String, default: '' },
  availabilityImpact: { type: String, default: '' },
  isActive: { type: Boolean, default: true },
  seenInWild: { type: Boolean, default: false },
  aptGroups: [{ type: String }],
  malwareFamilies: [{ type: String }],
  iocs: [{
    type: { type: String, enum: ['ip', 'domain', 'hash', 'url'] },
    value: String,
  }],
}, {
  timestamps: true,
});

threatSchema.index({ severity: 1, cvss: -1 });
threatSchema.index({ publishedDate: -1 });
threatSchema.index({ exploitAvailable: 1, severity: 1 });

// Statics
threatSchema.statics.getStats = async function () {
  const [counts, recent, critical] = await Promise.all([
    this.aggregate([{ $group: { _id: '$severity', count: { $sum: 1 } } }]),
    this.find().sort({ publishedDate: -1 }).limit(5).lean(),
    this.countDocuments({ severity: 'critical', exploitAvailable: true }),
  ]);
  const bySeverity = {};
  counts.forEach(c => { bySeverity[c._id] = c.count; });
  return { bySeverity, recent, criticalExploitable: critical, total: await this.countDocuments() };
};

module.exports = mongoose.model('Threat', threatSchema);
