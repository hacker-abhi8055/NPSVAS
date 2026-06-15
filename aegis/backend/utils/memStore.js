// backend/utils/memStore.js
// In-memory store used when MongoDB is unavailable (demo mode)
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');

class MemStore {
  constructor() {
    this.users = new Map();
    this.scans = new Map();
    this.threats = [];
    this.auditLogs = [];
    this._seedThreats();
    this._seedDemoUser();
  }

  // ── Users ────────────────────────────────────────────────────
  async createUser(data) {
    const id = uuidv4();
    const hash = await bcrypt.hash(data.password, 12);
    const user = {
      _id: id, id,
      username: data.username,
      email: data.email,
      password: hash,
      role: data.role || 'analyst',
      plan: 'pro',
      organization: data.organization || '',
      apiKey: 'aegis_' + uuidv4().replace(/-/g, ''),
      stats: { totalScans: 0, threatsFound: 0, loginCount: 0 },
      preferences: { theme: 'dark', notifications: true },
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.users.set(id, user);
    this.users.set(user.email, user); // index by email too
    this.users.set(user.username, user);
    return user;
  }

  async findUserByEmail(email) {
    for (const [, u] of this.users) {
      if (u.email === email) return u;
    }
    return null;
  }

  async findUserById(id) {
    return this.users.get(id) || null;
  }

  async comparePassword(candidate, hash) {
    return bcrypt.compare(candidate, hash);
  }

  // ── Scans ────────────────────────────────────────────────────
  saveScan(scan) {
    this.scans.set(scan.scanId, { ...scan, createdAt: new Date() });
    return scan;
  }

  getScan(scanId) {
    return this.scans.get(scanId) || null;
  }

  getUserScans(userId, limit = 20) {
    return [...this.scans.values()]
      .filter(s => s.userId === userId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, limit);
  }

  getAllScans(limit = 50) {
    return [...this.scans.values()]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, limit);
  }

  deleteScan(scanId) {
    return this.scans.delete(scanId);
  }

  // ── Threats ──────────────────────────────────────────────────
  getThreats(filters = {}, limit = 50) {
    let list = [...this.threats];
    if (filters.severity) list = list.filter(t => t.severity === filters.severity);
    if (filters.exploitAvailable !== undefined) list = list.filter(t => t.exploitAvailable === filters.exploitAvailable);
    return list.slice(0, limit);
  }

  getThreatStats() {
    const bySeverity = {};
    this.threats.forEach(t => { bySeverity[t.severity] = (bySeverity[t.severity] || 0) + 1; });
    return {
      total: this.threats.length,
      bySeverity,
      criticalExploitable: this.threats.filter(t => t.severity === 'critical' && t.exploitAvailable).length,
      recent: this.threats.slice(0, 5),
    };
  }

  // ── Stats ────────────────────────────────────────────────────
  getPlatformStats() {
    const scans = [...this.scans.values()];
    const completed = scans.filter(s => s.status === 'complete');
    const totalVulns = completed.reduce((s, sc) => s + (sc.summary?.totalVulns || 0), 0);
    return {
      totalScans: scans.length,
      completedScans: completed.length,
      totalVulnerabilities: totalVulns,
      criticalFindings: completed.reduce((s, sc) => s + (sc.summary?.criticalVulns || 0), 0),
      activeThreats: this.threats.filter(t => t.exploitAvailable).length,
      cveDatabase: 200847,
      uptime: process.uptime(),
    };
  }

  // ── Audit ────────────────────────────────────────────────────
  log(action, details = {}) {
    this.auditLogs.unshift({ action, ...details, ts: new Date() });
    if (this.auditLogs.length > 500) this.auditLogs.pop();
  }

  // ── Seed data ────────────────────────────────────────────────
  _seedDemoUser() {
    this.createUser({
      username: 'demo_analyst',
      email: 'demo@aegissec.io',
      password: 'Demo@12345',
      role: 'admin',
      organization: 'AEGIS Defense Labs',
    });
  }

  _seedThreats() {
    this.threats = [
      { cveId:'CVE-2024-38063', title:'Windows TCP/IP RCE via IPv6', cvss:9.8, severity:'critical', exploitAvailable:true, epssScore:0.97, publishedDate:new Date('2024-08-13'), patchAvailable:true },
      { cveId:'CVE-2024-21413', title:'Microsoft Outlook MAPI Buffer Overflow RCE', cvss:9.8, severity:'critical', exploitAvailable:true, epssScore:0.94, publishedDate:new Date('2024-02-13'), patchAvailable:true },
      { cveId:'CVE-2024-4577',  title:'PHP CGI Argument Injection RCE', cvss:9.8, severity:'critical', exploitAvailable:true, epssScore:0.99, publishedDate:new Date('2024-06-06'), patchAvailable:true },
      { cveId:'CVE-2024-6387',  title:'OpenSSH regreSSHion Unauthenticated RCE', cvss:8.1, severity:'critical', exploitAvailable:true, epssScore:0.96, publishedDate:new Date('2024-07-01'), patchAvailable:true },
      { cveId:'CVE-2024-44000', title:'Linux Kernel Netfilter Privilege Escalation', cvss:7.8, severity:'high', exploitAvailable:true, epssScore:0.78, publishedDate:new Date('2024-09-20'), patchAvailable:true },
      { cveId:'CVE-2024-30040', title:'Windows MSHTML Security Feature Bypass', cvss:8.8, severity:'high', exploitAvailable:false, epssScore:0.65, publishedDate:new Date('2024-04-09'), patchAvailable:true },
      { cveId:'CVE-2024-21412', title:'Internet Shortcut Files Security Bypass', cvss:8.1, severity:'high', exploitAvailable:true, epssScore:0.88, publishedDate:new Date('2024-02-13'), patchAvailable:true },
      { cveId:'CVE-2024-49138', title:'Windows CLFS Driver Heap Buffer Overflow', cvss:7.8, severity:'high', exploitAvailable:true, epssScore:0.82, publishedDate:new Date('2024-12-10'), patchAvailable:false },
      { cveId:'CVE-2024-38178', title:'Scripting Engine Memory Corruption', cvss:7.5, severity:'high', exploitAvailable:false, epssScore:0.56, publishedDate:new Date('2024-08-13'), patchAvailable:true },
      { cveId:'CVE-2024-26234', title:'Windows Proxy Driver Spoofing', cvss:6.7, severity:'medium', exploitAvailable:false, epssScore:0.41, publishedDate:new Date('2024-04-09'), patchAvailable:true },
      { cveId:'CVE-2024-20656', title:'Visual Studio Elevation of Privilege', cvss:7.8, severity:'high', exploitAvailable:false, epssScore:0.60, publishedDate:new Date('2024-01-09'), patchAvailable:true },
      { cveId:'CVE-2024-29988', title:'SmartScreen Prompt Security Bypass', cvss:8.8, severity:'high', exploitAvailable:true, epssScore:0.85, publishedDate:new Date('2024-04-09'), patchAvailable:true },
    ];
  }
}

module.exports = new MemStore();
