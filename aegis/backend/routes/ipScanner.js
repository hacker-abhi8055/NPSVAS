// backend/routes/ipScanner.js
const express = require('express');
const router = express.Router();
const { optionalAuth } = require('../middleware/auth');
const ipScanner = require('../utils/ipScanner');
const memStore = require('../utils/memStore');
const { v4: uuidv4 } = require('uuid');

// ── POST /api/scan-ip — Perform real network IP scan ──────────
router.post('/', optionalAuth, async (req, res) => {
  try {
    const { ip, ports } = req.body;

    // ── Validate IP parameter ──────────────────────────────────
    if (!ip) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameter: ip',
        example: { ip: '192.168.1.1' },
      });
    }

    // Validate IPv4 format (strict)
    if (!ipScanner.validateIPv4(ip)) {
      return res.status(400).json({
        success: false,
        error: `Invalid IPv4 format: "${ip}"`,
        details: 'Please provide a valid IPv4 address (e.g., 192.168.1.1)',
        format: 'xxx.xxx.xxx.xxx where x is 0-255',
      });
    }

    // ── Default ports to scan ──────────────────────────────────
    const defaultPorts = [21, 22, 23, 25, 53, 80, 110, 139, 143, 443, 445, 3389];

    // Validate custom ports if provided
    let portsToScan = defaultPorts;
    if (ports) {
      if (Array.isArray(ports)) {
        // Validate each port
        const validPorts = ports.every((p) => {
          return Number.isInteger(p) && p > 0 && p <= 65535;
        });
        if (!validPorts) {
          return res.status(400).json({
            success: false,
            error: 'Invalid ports parameter',
            details: 'All ports must be integers between 1 and 65535',
          });
        }
        portsToScan = ports;
      } else {
        return res.status(400).json({
          success: false,
          error: 'Invalid ports parameter',
          details: 'ports must be an array of integers',
        });
      }
    }

    // ── Perform the scan ───────────────────────────────────────
    const scanResult = await ipScanner.scan(ip, portsToScan);

    // Log the scan in audit logs
    const userId = req.user?.id || 'anonymous';
    memStore.log('ip_scan.completed', {
      userId,
      targetIP: ip,
      portsScanned: portsToScan.length,
      openPortsFound: scanResult.totalOpenPorts,
      overallRisk: scanResult.overallRisk,
    });

    // ── Return results ────────────────────────────────────────
    return res.status(200).json({
      success: true,
      data: scanResult,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[IP_SCAN_ERROR]', error.message);

    // Return appropriate error response
    if (error.message.includes('Invalid IPv4')) {
      return res.status(400).json({
        success: false,
        error: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      error: 'Scan operation failed',
      message: error.message,
    });
  }
});

// ── GET /api/scan-ip/validate/:ip — Validate IP format only ────
router.get('/validate/:ip', (req, res) => {
  const { ip } = req.params;
  const isValid = ipScanner.validateIPv4(ip);

  return res.json({
    ip,
    valid: isValid,
    format: isValid
      ? 'Valid IPv4'
      : 'Invalid IPv4 format (expected xxx.xxx.xxx.xxx)',
  });
});

module.exports = router;
