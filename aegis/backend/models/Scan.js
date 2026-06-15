// backend/models/Scan.js
const mongoose = require('mongoose');

const portResultSchema = new mongoose.Schema({
  port: { type: Number, required: true },
  protocol: { type: String, enum: ['tcp', 'udp'], default: 'tcp' },
  state: { type: String, enum: ['open', 'closed', 'filtered', 'open|filtered'], default: 'closed' },
  service: { type: String, default: 'unknown' },
  version: { type: String, default: '' },
  banner: { type: String, default: '' },
  riskLevel: { type: String, enum: ['none', 'low', 'medium', 'high', 'critical'], default: 'none' },
}, { _id: false });

const vulnerabilitySchema = new mongoose.Schema({
  cveId: { type: String, required: true },
  cvss: { type: Number, min: 0, max: 10 },
  cvssVector: { type: String, default: '' },
  severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  affectedPort: { type: Number },
  affectedService: { type: String },
  solution: { type: String, default: '' },
  references: [{ type: String }],
  exploitAvailable: { type: Boolean, default: false },
  epssScore: { type: Number, default: 0 }, // Exploit Prediction Scoring System
  publishedDate: { type: Date },
  patchAvailable: { type: Boolean, default: false },
}, { _id: false });

const osDetectionSchema = new mongoose.Schema({
  name: { type: String, default: 'Unknown' },
  family: { type: String, default: '' },
  version: { type: String, default: '' },
  accuracy: { type: Number, default: 0 },
  ttl: { type: Number },
}, { _id: false });

const scanSchema = new mongoose.Schema({
  scanId: { type: String, required: true, unique: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  sessionId: { type: String }, // For non-authenticated scans

  // Target config
  target: { type: String, required: true },
  resolvedIp: { type: String, default: '' },
  hostname: { type: String, default: '' },
  portRange: { type: String, default: '1-1000' },
  scanType: {
    type: String,
    enum: ['syn', 'full', 'udp', 'vuln', 'ai', 'deep', 'quick'],
    default: 'syn',
  },
  intensity: { type: Number, min: 1, max: 10, default: 5 },
  options: {
    osDetection: { type: Boolean, default: false },
    serviceVersion: { type: Boolean, default: true },
    scriptScan: { type: Boolean, default: false },
    traceroute: { type: Boolean, default: false },
    aggressive: { type: Boolean, default: false },
  },

  // Results
  status: {
    type: String,
    enum: ['queued', 'initializing', 'scanning', 'analyzing', 'complete', 'failed', 'cancelled'],
    default: 'queued',
    index: true,
  },
  progress: { type: Number, default: 0, min: 0, max: 100 },
  ports: [portResultSchema],
  vulnerabilities: [vulnerabilitySchema],
  osDetection: osDetectionSchema,

  // Summary
  summary: {
    totalPorts: { type: Number, default: 0 },
    openPorts: { type: Number, default: 0 },
    filteredPorts: { type: Number, default: 0 },
    closedPorts: { type: Number, default: 0 },
    totalVulns: { type: Number, default: 0 },
    criticalVulns: { type: Number, default: 0 },
    highVulns: { type: Number, default: 0 },
    mediumVulns: { type: Number, default: 0 },
    lowVulns: { type: Number, default: 0 },
    riskScore: { type: Number, default: 0 }, // 0-100
    riskLevel: { type: String, enum: ['none', 'low', 'medium', 'high', 'critical'], default: 'none' },
  },

  // Timing
  startedAt: { type: Date },
  completedAt: { type: Date },
  durationMs: { type: Number, default: 0 },

  // Metadata
  scannerVersion: { type: String, default: '4.9.2' },
  engineNode: { type: String, default: 'node-01' },
  geoInfo: {
    country: { type: String, default: '' },
    city: { type: String, default: '' },
    isp: { type: String, default: '' },
    lat: { type: Number },
    lon: { type: Number },
  },
  tags: [{ type: String }],
  notes: { type: String, default: '' },
  reportGenerated: { type: Boolean, default: false },
  reportUrl: { type: String, default: '' },
  isPublic: { type: Boolean, default: false },
  errorMessage: { type: String, default: '' },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
});

// Indexes
scanSchema.index({ userId: 1, createdAt: -1 });
scanSchema.index({ target: 1 });
scanSchema.index({ 'summary.riskLevel': 1 });
scanSchema.index({ createdAt: -1 });

// Virtual: duration string
scanSchema.virtual('durationFormatted').get(function () {
  if (!this.durationMs) return 'N/A';
  const s = Math.floor(this.durationMs / 1000);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60}s`;
});

module.exports = mongoose.model('Scan', scanSchema);
