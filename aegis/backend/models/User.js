// backend/models/User.js
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: [true, 'Username required'],
    trim: true,
    minlength: [3, 'Username min 3 chars'],
    maxlength: [50, 'Username max 50 chars'],
    match: [/^[a-zA-Z0-9 _\-\.]+$/, 'Username may include letters, numbers, spaces, underscores, dashes, and periods'],
  },
  email: {
    type: String,
    required: [true, 'Email required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Invalid email'],
  },
  password: {
    type: String,
    required: [true, 'Password required'],
    minlength: [6, 'Password min 6 chars'],
    select: false,
  },
  role: {
    type: String,
    enum: ['analyst', 'admin', 'enterprise', 'viewer'],
    default: 'analyst',
  },
  organization: { type: String, default: '' },
  apiKey: { type: String, unique: true, sparse: true },
  plan: {
    type: String,
    enum: ['free', 'pro', 'enterprise'],
    default: 'free',
  },
  limits: {
    scansPerDay: { type: Number, default: 10 },
    portsPerScan: { type: Number, default: 1000 },
    reportExports: { type: Number, default: 5 },
  },
  stats: {
    totalScans: { type: Number, default: 0 },
    threatsFound: { type: Number, default: 0 },
    lastScanAt: { type: Date },
    loginCount: { type: Number, default: 0 },
  },
  isActive: { type: Boolean, default: true },
  emailVerified: { type: Boolean, default: false },
  lastLoginAt: { type: Date },
  lastLoginIp: { type: String },
  twoFactorEnabled: { type: Boolean, default: false },
  preferences: {
    theme: { type: String, default: 'dark' },
    notifications: { type: Boolean, default: true },
    autoScan: { type: Boolean, default: false },
    defaultScanType: { type: String, default: 'syn' },
  },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
});

// Indexes
userSchema.index({ createdAt: -1 });

// Hash password before save
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Generate API key before save
userSchema.pre('save', function (next) {
  if (!this.apiKey) {
    const { v4: uuidv4 } = require('uuid');
    this.apiKey = 'aegis_' + uuidv4().replace(/-/g, '');
  }
  next();
});

// Compare password
userSchema.methods.comparePassword = async function (candidate, hashedPwd) {
  return bcrypt.compare(candidate, hashedPwd);
};

// Virtual: display name
userSchema.virtual('displayName').get(function () {
  return this.username || this.email.split('@')[0];
});

// Sanitize output
userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.__v;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
