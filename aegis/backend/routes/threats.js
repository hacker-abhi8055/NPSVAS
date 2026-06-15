// backend/routes/threats.js
const express = require('express');
const router = express.Router();
const memStore = require('../utils/memStore');

// GET /api/threats — list threats
router.get('/', (req, res) => {
  const { severity, exploit, limit = 50 } = req.query;
  const filters = {};
  if (severity) filters.severity = severity;
  if (exploit !== undefined) filters.exploitAvailable = exploit === 'true';
  const threats = memStore.getThreats(filters, parseInt(limit));
  res.json({ success: true, threats, count: threats.length });
});

// GET /api/threats/stats
router.get('/stats', (req, res) => {
  res.json({ success: true, stats: memStore.getThreatStats() });
});

// GET /api/threats/live — SSE live threat stream
router.get('/live', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const threats = memStore.getThreats({}, 20);
  let idx = 0;

  const send = () => {
    if (idx >= threats.length) idx = 0;
    const t = threats[idx++];
    res.write(`data: ${JSON.stringify({ type: 'threat', payload: t, ts: Date.now() })}\n\n`);
  };

  send(); // initial
  const interval = setInterval(send, 3500);

  req.on('close', () => {
    clearInterval(interval);
    res.end();
  });
});

module.exports = router;
