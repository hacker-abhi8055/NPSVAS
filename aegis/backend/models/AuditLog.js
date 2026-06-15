// backend/models/AuditLog.js
const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  action: {
    type: String,
    required: true,
    enum: [
      'user.register', 'user.login', 'user.logout', 'user.update',
      'scan.create', 'scan.complete', 'scan.cancel', 'scan.delete',
      'report.generate', 'report.download',
      'api.key.generate', 'api.key.revoke',
      'threat.viewed', 'threat.exported',
      'system.startup', 'system.shutdown', 'db.connected', 'db.disconnected',
    ],
    index: true,
  },
  resource: { type: String, default: '' },
  resourceId: { type: String, default: '' },
  ip: { type: String, default: '' },
  userAgent: { type: String, default: '' },
  status: { type: String, enum: ['success', 'failure', 'warning'], default: 'success' },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  sessionId: { type: String, default: '' },
}, {
  timestamps: true,
  capped: { size: 50 * 1024 * 1024, max: 100000 }, // 50MB capped collection
});

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });

auditLogSchema.statics.log = async function (action, details = {}) {
  try {
    return await this.create({ action, ...details });
  } catch (e) {
    // Silently fail audit log — never crash the app
  }
};

module.exports = mongoose.model('AuditLog', auditLogSchema);
