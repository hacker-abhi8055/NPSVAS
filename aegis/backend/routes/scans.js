// backend/routes/scans.js
const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { optionalAuth } = require('../middleware/auth');
const scanEngine = require('../utils/scanEngine');
const memStore = require('../utils/memStore');

// POST /api/scans — create & start scan
router.post('/', optionalAuth, async (req, res) => {
  try {
    const { target, portRange = '1-1000', scanType = 'syn', intensity = 5, options = {} } = req.body;

    if (!target) {
      return res.status(400).json({ success: false, error: 'Target is required' });
    }

    // Basic target validation
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/;
    const hostRegex = /^[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z]{2,})+$/;
    if (!ipRegex.test(target) && !hostRegex.test(target) && target !== 'localhost') {
      return res.status(400).json({ success: false, error: 'Invalid target format' });
    }

    const scanId = 'scan_' + uuidv4().replace(/-/g, '').slice(0, 16);
    const userId = req.user?.id || 'anonymous';

    // Save initial scan record
    const scanRecord = {
      scanId,
      userId,
      target,
      portRange,
      scanType,
      intensity: Number(intensity),
      options,
      status: 'queued',
      progress: 0,
      ports: [],
      vulnerabilities: [],
      summary: {},
      startedAt: new Date(),
      createdAt: new Date(),
    };

    memStore.saveScan(scanRecord);
    scanEngine.registerScan(scanId);

    // Respond immediately — scan runs async via WebSocket
    res.status(202).json({
      success: true,
      message: 'Scan queued — connect via WebSocket for live results',
      scanId,
      wsEvent: `scan:${scanId}`,
    });

    // Run scan asynchronously
    const io = req.app.get('io');
    runScanAsync(scanId, scanRecord, io);

  } catch (err) {
    console.error('[SCANS] Create error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to create scan' });
  }
});

// GET /api/scans — list scans
router.get('/', optionalAuth, (req, res) => {
  const scans = req.user
    ? memStore.getUserScans(req.user.id, 30)
    : memStore.getAllScans(20);
  res.json({ success: true, scans, count: scans.length });
});

// GET /api/scans/:id — get scan result
router.get('/:id', (req, res) => {
  const scan = memStore.getScan(req.params.id);
  if (!scan) return res.status(404).json({ success: false, error: 'Scan not found' });
  res.json({ success: true, scan });
});

// DELETE /api/scans/:id — cancel or delete
router.delete('/:id', optionalAuth, (req, res) => {
  const scan = memStore.getScan(req.params.id);
  if (!scan) return res.status(404).json({ success: false, error: 'Scan not found' });
  scanEngine.cancelScan(req.params.id);
  memStore.deleteScan(req.params.id);
  res.json({ success: true, message: 'Scan removed' });
});

// ── Async scan runner ────────────────────────────────────────
async function runScanAsync(scanId, config, io) {
  const emit = (event, data) => {
    if (io) {
      io.emit(`scan:${scanId}`, { event, ...data });
      io.emit('scan:update', { scanId, event, ...data }); // global feed
    }
  };

  try {
    emit('started', { scanId, target: config.target, status: 'initializing', progress: 0 });
    memStore.saveScan({ ...config, status: 'scanning', startedAt: new Date() });

    const result = await scanEngine.executeScan(config, (progress) => {
      memStore.saveScan({ ...config, ...progress });
      emit('progress', progress);
    });

    // Final save
    memStore.saveScan({ ...config, ...result, completedAt: new Date() });

    emit('complete', {
      scanId,
      status: 'complete',
      progress: 100,
      result: {
        target: result.target,
        resolvedIp: result.resolvedIp,
        ports: result.ports,
        vulnerabilities: result.vulnerabilities,
        osDetection: result.osDetection,
        summary: result.summary,
        durationMs: result.durationMs,
        geoInfo: result.geoInfo,
      },
    });

    // Update user stats
    if (config.userId && config.userId !== 'anonymous') {
      memStore.log('scan.complete', { userId: config.userId, resourceId: scanId,
        details: { target: config.target, riskLevel: result.summary.riskLevel } });
    }

    scanEngine.unregisterScan(scanId);

  } catch (err) {
    console.error('[SCAN]', scanId, err.message);
    memStore.saveScan({ ...config, status: 'failed', errorMessage: err.message });
    emit('error', { scanId, status: 'failed', error: err.message });
    scanEngine.unregisterScan(scanId);
  }
}

module.exports = router;
