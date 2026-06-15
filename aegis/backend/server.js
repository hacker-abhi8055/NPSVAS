// backend/server.js
require('dotenv').config();
const express    = require('express');
const http       = require('http');
const { Server } = require('socket.io');
const path       = require('path');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');
const compression = require('compression');
const rateLimit  = require('express-rate-limit');
const { connectDatabase, getDbStatus } = require('./config/database');
const memStore   = require('./utils/memStore');

// ── App Setup ─────────────────────────────────────────────────
const app    = express();
const server = http.createServer(app);
const io     = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  pingTimeout: 60000,
  pingInterval: 25000,
});

app.set('io', io);
app.set('view engine', 'html');
app.use(express.static(path.join(__dirname, '../frontend/public')));

// ── Middleware ────────────────────────────────────────────────
app.use(cors({ origin: '*' }));
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
}));
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(':method :url :status :response-time ms'));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests — slow down' },
});
app.use('/api/', limiter);

// ── Auth Route ─────────────────────────────────────────────────
app.use('/api/auth', require('./routes/auth'));

// ── Routes ────────────────────────────────────────────────────
app.use('/api/scans',     require('./routes/scans'));
// NOTE: legacy fake scanner endpoint (kept for backward compatibility)
app.post('/api/scan-ip', (req, res) => {
  try {
    const rawTarget = String(req.body.ip || req.body.target || '').trim();
    const target = rawTarget || '';
    const ipv4Regex = /^(25[0-5]|2[0-4]\d|[01]?\d?\d)(\.(25[0-5]|2[0-4]\d|[01]?\d?\d)){3}$/;
    const hostnameRegex = /^(?=.{1,253}$)([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)(\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

    if (!target) {
      return res.status(400).json({
        success: false,
        error: 'Target IP or hostname is required.',
        details: 'Please provide a valid IPv4 address or hostname in the request body.',
      });
    }

    if (!ipv4Regex.test(target) && target !== 'localhost' && !hostnameRegex.test(target)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid target format.',
        details: 'The target must be a valid IPv4 address or hostname.',
      });
    }

    const seed = target.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0) + target.length * 37;
    const serviceCatalog = [
      {
        port: 22,
        service: 'SSH',
        protocol: 'TCP',
        risk: 'High',
        severity: 'CRITICAL',
        cvss: '9.1',
        description: 'SSH service may be using outdated ciphers or weak authentication policies.',
        whyDangerous: 'Weak SSH configurations increase exposure to brute force and credential compromise.',
        attackerImpact: 'Remote shell access and unauthorized control of the host.',
        howToSecure: 'Harden SSH settings, enforce strong key-based authentication, and disable legacy ciphers.',
      },
      {
        port: 80,
        service: 'HTTP',
        protocol: 'TCP',
        risk: 'Medium',
        severity: 'HIGH',
        cvss: '7.8',
        description: 'HTTP service may expose unencrypted web content or outdated server headers.',
        whyDangerous: 'Unsecured HTTP can leak sensitive information and aid exploitation tracking.',
        attackerImpact: 'Information disclosure and possible web application attack surface expansion.',
        howToSecure: 'Migrate services to HTTPS, apply security headers, and patch web server software.',
      },
      {
        port: 443,
        service: 'HTTPS',
        protocol: 'TCP',
        risk: 'Low',
        severity: 'MEDIUM',
        cvss: '5.4',
        description: 'TLS endpoint is available but may use legacy protocol versions or weak cipher suites.',
        whyDangerous: 'Weak TLS configurations can allow traffic interception or downgrade attacks.',
        attackerImpact: 'Potential exposure of encrypted communications.',
        howToSecure: 'Upgrade TLS to modern cipher suites and disable deprecated protocol versions.',
      },
      {
        port: 3306,
        service: 'MySQL',
        protocol: 'TCP',
        risk: 'Medium',
        severity: 'HIGH',
        cvss: '8.0',
        description: 'Database service is reachable and may be exposing default or weak credentials.',
        whyDangerous: 'Accessible database services are a high-value target for data theft and manipulation.',
        attackerImpact: 'Sensitive data exposure and unauthorized database modification.',
        howToSecure: 'Restrict access to trusted hosts and enforce strong authentication and network segmentation.',
      },
      {
        port: 3389,
        service: 'RDP',
        protocol: 'TCP',
        risk: 'High',
        severity: 'CRITICAL',
        cvss: '9.0',
        description: 'Remote Desktop service is exposed and may allow unauthorized remote access.',
        whyDangerous: 'Exposed RDP endpoints are targeted for brute force and credential stuffing attacks.',
        attackerImpact: 'Full remote access to the target system.',
        howToSecure: 'Restrict RDP access with network policies and multifactor authentication.',
      },
    ];

    const selectedPorts = [
      serviceCatalog[seed % serviceCatalog.length],
      serviceCatalog[(seed + 1) % serviceCatalog.length],
      serviceCatalog[(seed + 2) % serviceCatalog.length],
    ];

    const ports = selectedPorts.map(entry => ({
      port: entry.port,
      service: entry.service,
      protocol: entry.protocol,
      risk: entry.risk,
    }));

    const findings = selectedPorts.map(entry => ({
      port: entry.port,
      service: entry.service,
      protocol: entry.protocol,
      severity: entry.severity,
      cvss: entry.cvss,
      description: entry.description,
      whyDangerous: entry.whyDangerous,
      attackerImpact: entry.attackerImpact,
      howToSecure: entry.howToSecure,
    }));

    const riskCounts = {
      critical: findings.filter(f => f.severity === 'CRITICAL').length,
      high: findings.filter(f => f.severity === 'HIGH').length,
      medium: findings.filter(f => f.severity === 'MEDIUM').length,
      low: findings.filter(f => f.severity === 'LOW').length,
    };

    const overallRisk = riskCounts.critical > 0 ? 'High' : riskCounts.high > 0 ? 'Medium' : 'Low';
    const scanMeta = {
      target,
      timestamp: Date.now(),
      detectionMethod: 'Synthetic TCP probe',
      portsScanned: 128,
      durationMs: 1500 + (seed % 2200),
      engine: 'academic-backend-generator',
    };
    const historyObject = {
      scanId: `scan-${Date.now()}-${Math.abs(seed)}`,
      target,
      executedAt: scanMeta.timestamp,
      source: 'api/scan-ip',
      status: 'complete',
    };

    const summary = {
      totalOpenPorts: ports.length,
      findings: findings.length,
      critical: riskCounts.critical,
      high: riskCounts.high,
      medium: riskCounts.medium,
      low: riskCounts.low,
      overallRisk,
    };

    const data = {
      target,
      status: 'complete',
      hostStatus: 'up',
      totalOpenPorts: ports.length,
      ports,
      findings,
      riskCounts,
      overallRisk,
      scanMetadata: scanMeta,
      summary,
      explanation: `Academic scan payload generated for target ${target}.`,
    };

    return res.json({
      success: true,
      target,
      targetIp: target,
      ip: target,
      status: 'complete',
      openPorts: ports.map(p => p.port),
      services: ports.map(p => p.service),
      findings,
      riskCounts,
      overallRisk,
      scanMeta,
      historyObject,
      data,
      summary,
      ports,
      explanation: data.explanation,
    });
  } catch (error) {
    console.error('Error processing /api/scan-ip:', error);
    return res.status(500).json({
      success: false,
      error: 'Scan processing failed.',
      details: 'The server encountered an error while generating scan results. Please verify the target and try again.',
    });
  }
});
// ── Real Network Scan API ─────────────────────────────────────────────
// POST /api/real-scan
// Body: { ip: "10.123.227.56" }
app.post('/api/real-scan', async (req, res) => {
  const net = require('net');

  const targetIp = String(req.body?.ip || '').trim();

  const ipv4Regex = /^(25[0-5]|2[0-4]\d|[01]?\d?\d)(\.(25[0-5]|2[0-4]\d|[01]?\d?\d)){3}$/;
  if (!targetIp) {
    return res.status(400).json({
      success: false,
      error: 'Missing required parameter: ip',
    });
  }
  if (!ipv4Regex.test(targetIp)) {
    return res.status(400).json({
      success: false,
      error: 'Invalid IPv4 format',
      details: 'Provide a valid IPv4 address like 10.123.227.56',
    });
  }

  const portsToScan = [21,22,25,53,80,110,135,139,143,443,445,3306,3389,8080];

  const portServiceName = {
    22: 'SSH',
    80: 'HTTP',
    443: 'HTTPS',
    445: 'SMB',
    139: 'NetBIOS',
    21: 'FTP',
    8080: 'HTTP-ALT',
    3306: 'MySQL',
    3389: 'RDP',
    25: 'SMTP',
  };

  const socketTimeoutMs = 900; // within requested 700ms–1200ms

  function checkTcpConnect(host, port) {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      let settled = false;

      const finish = (open) => {
        if (settled) return;
        settled = true;
        try { socket.destroy(); } catch {}
        resolve(open);
      };

      socket.setTimeout(socketTimeoutMs);

      socket.once('connect', () => finish(true));
      socket.once('timeout', () => finish(false));
      socket.once('error', () => finish(false));
      socket.once('close', () => {
        // close can happen after error/timeout too; rely on settled flag
        if (!settled) finish(false);
      });

      // connect timeout is enforced by socket timeout above
      socket.connect(port, host);
    });
  }

  try {
    const scanStart = Date.now();

    // Promise.all parallel scanning
    const openResults = await Promise.all(
      portsToScan.map(async (port) => {
        const open = await checkTcpConnect(targetIp, port);
        return open ? port : null;
      })
    );

    const openPorts = openResults.filter((p) => typeof p === 'number').sort((a,b)=>a-b);

    const services = openPorts.map((port) => ({
      port,
      name: portServiceName[port] || 'UNKNOWN',
    }));

    const findings = [];
    const openPortSet = new Set(openPorts);
    const totalOpen = openPorts.length;

    function pushFinding(port, name) {
      findings.push({ port, name });
    }

    // Risk findings from actual open ports (per your port list)
    if (openPortSet.has(3389)) pushFinding(3389, 'Remote Desktop exposed publicly');
    if (openPortSet.has(445)) pushFinding(445, 'SMB shares visible on host');
    if (openPortSet.has(139)) pushFinding(139, 'NetBIOS enumeration allowed');
    if (openPortSet.has(22)) pushFinding(22, 'SSH daemon responding');
    if (openPortSet.has(21)) pushFinding(21, 'FTP service allows enumeration');
    if (openPortSet.has(80)) pushFinding(80, 'HTTP service banner exposed');
    if (openPortSet.has(8080)) pushFinding(8080, 'Proxy/web admin interface exposed');
    if (openPortSet.has(3306)) pushFinding(3306, 'MySQL remote login accessible');
    if (openPortSet.has(443)) pushFinding(443, 'HTTPS service detected');
    if (openPortSet.has(25)) pushFinding(25, 'SMTP service responding');

    // Risk rules
    let overallRisk = 'LOW';
    let criticalCount = 0;
    let highCount = 0;
    let mediumCount = 0;

    const hasCriticalCombo = (openPortSet.has(3389) || openPortSet.has(445)) && totalOpen >= 3;
    if (hasCriticalCombo) {
      overallRisk = 'CRITICAL';
      criticalCount = findings.length;
    } else if (totalOpen >= 3) {
      overallRisk = 'HIGH';
    } else if (totalOpen >= 1) {
      overallRisk = 'MEDIUM';
    } else {
      overallRisk = 'LOW';
    }

    // Count buckets per your required output (Severity mapping from presence)
    // Treat:
    // - 3389/445 as CRITICAL
    // - everything else as HIGH/MEDIUM based on overall bucket
    for (const f of findings) {
      if (f.port === 3389 || f.port === 445) criticalCount += 1;
      else if (overallRisk === 'HIGH' || overallRisk === 'CRITICAL') highCount += 1;
      else if (overallRisk === 'MEDIUM') mediumCount += 1;
    }

    const message =
      totalOpen === 0
        ? 'No externally exposed services detected — target appears secured'
        : undefined;

    const scanDurationMs = Date.now() - scanStart;

    return res.json({
      success: true,
      ip: targetIp,
      openPorts,
      services,
      findings,
      criticalCount,
      highCount,
      mediumCount,
      overallRisk,
      message: message || `Scan completed in ${scanDurationMs}ms`,
      scanMetadata: {
        durationMs: scanDurationMs,
        socketTimeoutMs,
        portsScanned: portsToScan.length,
      },
      summary: {
        totalOpenPorts: totalOpen,
        findings: findings.length,
        critical: criticalCount,
        high: highCount,
        medium: mediumCount,
        low: Math.max(0, totalOpen - criticalCount - highCount - mediumCount),
        overallRisk,
      },
      riskCounts: {
        critical: criticalCount,
        high: highCount,
        medium: mediumCount,
        low: Math.max(0, totalOpen - criticalCount - highCount - mediumCount),
      },
      // For the existing UI renderer
      ports: services.map((s) => ({
        port: s.port,
        service: s.name === 'UNKNOWN' ? 'Unknown' : s.name,
        protocol: 'TCP',
        risk:
          s.port === 3389 || s.port === 445
            ? 'CRITICAL'
            : overallRisk === 'HIGH'
              ? 'HIGH'
              : overallRisk === 'MEDIUM'
                ? 'MEDIUM'
                : 'LOW',
      })),
      explanation:
        totalOpen === 0
          ? message
          : `Detected ${totalOpen} externally exposed service${totalOpen === 1 ? '' : 's'} on ${targetIp}.`,
      status: 'complete',
      hostStatus: totalOpen > 0 ? 'up' : 'down',
    });
  } catch (err) {
    console.error('[REAL_SCAN_ERROR]', err);
    return res.status(500).json({
      success: false,
      error: 'Real scan failed',
      details: err?.message || String(err),
    });
  }
});

app.use('/api/threats',   require('./routes/threats'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/reports', require('./routes/reports'));

// ── DB Status endpoint ────────────────────────────────────────
app.get('/api/db/status', (req, res) => {
  res.json({ success: true, db: getDbStatus(), mode: 'demo', ts: Date.now() });
});

// ── Serve frontend ────────────────────────────────────────────
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/index.html'));
});
app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/dashboard.html'));
});
app.get('/scanner', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/scanner.html'));
});
app.get('/threats', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/threats.html'));
});
app.get('/status', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/status.html'));
});

// ── 404 / Error handlers ──────────────────────────────────────
app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, error: `Route ${req.method} ${req.path} not found` });
});
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.message);
  res.status(500).json({ success: false, error: 'Internal server error' });
});

// ── WebSocket ─────────────────────────────────────────────────
let connectedClients = 0;
const liveStats = { totalScans: 0, activeScans: 0, threats: 2847, uptime: 0 };

io.on('connection', (socket) => {
  connectedClients++;
  console.log(`[WS] Client connected: ${socket.id} (total: ${connectedClients})`);

  // Send welcome payload
  socket.emit('welcome', {
    sessionId: socket.id,
    serverTime: Date.now(),
    dbStatus: getDbStatus(),
    platformStats: memStore.getPlatformStats(),
    version: '4.9.2',
  });

  // Broadcast updated client count
  io.emit('clients:update', { count: connectedClients });

  // ── Client requests a scan ──
  socket.on('scan:request', async (config) => {
    socket.emit('scan:ack', { scanId: config.scanId, message: 'Scan registered — streaming results' });
  });

  // ── Client subscribes to a scan ID ──
  socket.on('scan:subscribe', ({ scanId }) => {
    socket.join(`scan:${scanId}`);
    const existing = memStore.getScan(scanId);
    if (existing) socket.emit(`scan:${scanId}`, { event: 'state', ...existing });
  });

  socket.on('disconnect', () => {
    connectedClients = Math.max(0, connectedClients - 1);
    io.emit('clients:update', { count: connectedClients });
    console.log(`[WS] Client disconnected: ${socket.id}`);
  });

  socket.on('ping:custom', () => socket.emit('pong:custom', { ts: Date.now() }));
});

// ── Live threat broadcast (simulated feed) ────────────────────
const threatFeed = [
  { cveId:'CVE-2024-38063', title:'Windows TCP/IP RCE', cvss:9.8, severity:'critical', exploitAvailable:true },
  { cveId:'CVE-2024-4577',  title:'PHP CGI Argument Injection RCE', cvss:9.8, severity:'critical', exploitAvailable:true },
  { cveId:'CVE-2024-6387',  title:'OpenSSH regreSSHion RCE', cvss:8.1, severity:'critical', exploitAvailable:true },
  { cveId:'CVE-2024-44000', title:'Linux Kernel Netfilter PrivEsc', cvss:7.8, severity:'high', exploitAvailable:true },
  { cveId:'CVE-2024-30040', title:'MSHTML Security Bypass', cvss:8.8, severity:'high', exploitAvailable:false },
  { cveId:'CVE-2024-21412', title:'Internet Shortcut Security Bypass', cvss:8.1, severity:'high', exploitAvailable:true },
  { cveId:'CVE-2024-49138', title:'Windows CLFS Heap Overflow', cvss:7.8, severity:'high', exploitAvailable:true },
  { cveId:'CVE-2024-29988', title:'SmartScreen Security Bypass', cvss:8.8, severity:'high', exploitAvailable:true },
];
let feedIdx = 0;
setInterval(() => {
  const threat = { ...threatFeed[feedIdx % threatFeed.length], ts: Date.now(), idx: feedIdx };
  io.emit('threat:live', threat);
  feedIdx++;
  liveStats.threats++;
}, 4000);

// ── Stats broadcast ───────────────────────────────────────────
setInterval(() => {
  liveStats.uptime = Math.floor(process.uptime());
  liveStats.activeScans = require('./utils/scanEngine').getActiveScanCount();
  const ps = memStore.getPlatformStats();
  io.emit('stats:update', { ...ps, connectedClients, ts: Date.now() });
}, 5000);

// ── Startup ───────────────────────────────────────────────────
const PORT = process.env.PORT || 4000;

async function start() {
  // Try DB connection
  await connectDatabase(io);

  server.listen(PORT, () => {
    console.log('\n╔══════════════════════════════════════════════════════╗');
    console.log('║     AEGIS CYBER DEFENSE PLATFORM — SERVER ONLINE    ║');
    console.log('╠══════════════════════════════════════════════════════╣');
    console.log(`║  HTTP   → http://localhost:${PORT}                      ║`);
    console.log(`║  WS     → ws://localhost:${PORT}                        ║`);
    console.log(`║  Mode   → DEMO (in-memory datastore)                 ║`);
    console.log(`║  Build  → v4.9.2                                     ║`);
    console.log('╚══════════════════════════════════════════════════════╝\n');
    memStore.log('system.startup', { details: { port: PORT, mode: 'demo' } });
  });
}

start().catch(err => {
  console.error('[FATAL]', err.message);
  process.exit(1);
});

module.exports = { app, io, server };
