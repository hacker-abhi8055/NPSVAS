// backend/routes/dashboard.js
const express = require('express');
const router = express.Router();
const memStore = require('../utils/memStore');
const { optionalAuth } = require('../middleware/auth');

// GET /api/dashboard/stats
router.get('/stats', (req, res) => {
  const stats = memStore.getPlatformStats();
  res.json({ success: true, stats });
});

// GET /api/dashboard/health — system health
router.get('/health', (req, res) => {
  const mem = process.memoryUsage();
  res.json({
    success: true,
    health: {
      status: 'operational',
      uptime: Math.floor(process.uptime()),
      memory: {
        heapUsed: Math.round(mem.heapUsed / 1024 / 1024) + 'MB',
        heapTotal: Math.round(mem.heapTotal / 1024 / 1024) + 'MB',
        rss: Math.round(mem.rss / 1024 / 1024) + 'MB',
      },
      activeScans: require('../utils/scanEngine').getActiveScanCount(),
      dbMode: 'demo',
      version: '4.9.2',
      nodeVersion: process.version,
      platform: process.platform,
      ts: Date.now(),
    },
  });
});

// GET /api/dashboard/activity — recent events
router.get('/activity', (req, res) => {
  const scans = memStore.getAllScans(10);
  const activity = scans.map(s => ({
    type: 'scan',
    scanId: s.scanId,
    target: s.target,
    status: s.status,
    riskLevel: s.summary?.riskLevel,
    ts: s.createdAt,
  }));
  res.json({ success: true, activity });
});

module.exports = router;
