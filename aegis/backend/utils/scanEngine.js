// backend/utils/scanEngine.js
const { v4: uuidv4 } = require('uuid');
const { EventEmitter } = require('events');

class ScanEngine extends EventEmitter {
  constructor() {
    super();
    this.activeScans = new Map();
    this.queue = [];
    this.maxConcurrent = 5;
    this.running = 0;
  }

  // ── CVE Database (demo) ──────────────────────────────────────
  get cveDatabase() {
    return [
      { cveId: 'CVE-2024-38063', title: 'Windows TCP/IP Remote Code Execution via IPv6', cvss: 9.8, severity: 'critical', affectedPort: 445, exploitAvailable: true, solution: 'Apply KB5040442 immediately. Disable IPv6 if not needed.', epssScore: 0.97 },
      { cveId: 'CVE-2024-21413', title: 'Microsoft Outlook MAPI Protocol Buffer Overflow RCE', cvss: 9.8, severity: 'critical', affectedPort: 25, exploitAvailable: true, solution: 'Install MS24-021 patch. Block MAPI traffic at perimeter.', epssScore: 0.94 },
      { cveId: 'CVE-2024-44000', title: 'Linux Kernel Netfilter Privilege Escalation', cvss: 7.8, severity: 'high', exploitAvailable: true, solution: 'Update kernel to 6.6.52+ or apply vendor patch.', epssScore: 0.78 },
      { cveId: 'CVE-2024-30040', title: 'Windows MSHTML Platform Security Feature Bypass', cvss: 8.8, severity: 'high', exploitAvailable: false, solution: 'Apply April 2024 Windows Security Update.', epssScore: 0.65 },
      { cveId: 'CVE-2024-26234', title: 'Windows Proxy Driver Spoofing — Code Injection', cvss: 6.7, severity: 'medium', exploitAvailable: false, solution: 'Windows Update KB5036893.', epssScore: 0.41 },
      { cveId: 'CVE-2024-21412', title: 'Internet Shortcut Files Security Feature Bypass', cvss: 8.1, severity: 'high', exploitAvailable: true, solution: 'Patch via Windows Update. Disable shortcut file previews.', epssScore: 0.88 },
      { cveId: 'CVE-2024-49138', title: 'Windows CLFS Driver Heap-Based Buffer Overflow', cvss: 7.8, severity: 'high', exploitAvailable: true, solution: 'Immediate patching required. Monitor event logs for exploitation.', epssScore: 0.82 },
      { cveId: 'CVE-2024-38178', title: 'Scripting Engine Memory Corruption (Edge/IE)', cvss: 7.5, severity: 'high', affectedPort: 80, exploitAvailable: false, solution: 'Update browsers and Windows scripting engine.', epssScore: 0.56 },
      { cveId: 'CVE-2024-38193', title: 'WFP Auxiliary Function Driver Privilege Escalation', cvss: 7.8, severity: 'high', exploitAvailable: true, solution: 'Apply Windows security cumulative update.', epssScore: 0.72 },
      { cveId: 'CVE-2024-6387',  title: 'OpenSSH regreSSHion — Unauthenticated RCE', cvss: 8.1, severity: 'critical', affectedPort: 22, exploitAvailable: true, solution: 'Update OpenSSH to 9.8p1+. Restrict SSH source IPs.', epssScore: 0.96 },
      { cveId: 'CVE-2024-4577',  title: 'PHP CGI Argument Injection RCE', cvss: 9.8, severity: 'critical', affectedPort: 80, exploitAvailable: true, solution: 'Upgrade PHP to 8.3.8+ or 8.2.20+.', epssScore: 0.99 },
      { cveId: 'CVE-2024-28986', title: 'SolarWinds Web Help Desk Java Deserialization RCE', cvss: 9.8, severity: 'critical', exploitAvailable: true, solution: 'Apply SolarWinds WHD 12.8.3 Hotfix 1.', epssScore: 0.91 },
    ];
  }

  get commonPorts() {
    return [
      { port: 21, service: 'FTP', banner: 'vsftpd 3.0.5' },
      { port: 22, service: 'SSH', banner: 'OpenSSH 8.9p1 Ubuntu' },
      { port: 23, service: 'Telnet', banner: 'Linux telnetd' },
      { port: 25, service: 'SMTP', banner: 'Postfix smtpd' },
      { port: 53, service: 'DNS', banner: 'BIND 9.18.12' },
      { port: 80, service: 'HTTP', banner: 'Apache httpd 2.4.54' },
      { port: 110, service: 'POP3', banner: 'Dovecot pop3d' },
      { port: 135, service: 'MSRPC', banner: 'Microsoft Windows RPC' },
      { port: 139, service: 'NetBIOS-SSN', banner: 'Microsoft Windows netbiossn' },
      { port: 143, service: 'IMAP', banner: 'Dovecot imapd' },
      { port: 443, service: 'HTTPS', banner: 'nginx/1.23.1' },
      { port: 445, service: 'SMB', banner: 'Windows Server 2019 microsoft-ds' },
      { port: 993, service: 'IMAPS', banner: 'Dovecot imapd' },
      { port: 1433, service: 'MSSQL', banner: 'Microsoft SQL Server 2019' },
      { port: 1521, service: 'Oracle', banner: 'Oracle Database 19c' },
      { port: 2181, service: 'Zookeeper', banner: 'Apache Zookeeper 3.8' },
      { port: 3000, service: 'HTTP-DEV', banner: 'Node.js Express' },
      { port: 3306, service: 'MySQL', banner: 'MariaDB 10.6.12' },
      { port: 3389, service: 'RDP', banner: 'Microsoft Terminal Services' },
      { port: 4000, service: 'HTTP-ALT', banner: 'Node.js' },
      { port: 5432, service: 'PostgreSQL', banner: 'PostgreSQL 14.0' },
      { port: 5900, service: 'VNC', banner: 'RealVNC 6.7.1' },
      { port: 6379, service: 'Redis', banner: 'Redis 6.2.6 (no auth)' },
      { port: 8080, service: 'HTTP-ALT', banner: 'Apache Tomcat 9.0.71' },
      { port: 8443, service: 'HTTPS-ALT', banner: 'Jetty 9.4.50' },
      { port: 8888, service: 'HTTP-8888', banner: 'Jupyter Notebook' },
      { port: 9200, service: 'Elasticsearch', banner: 'Elasticsearch 8.4.3' },
      { port: 27017, service: 'MongoDB', banner: 'MongoDB 6.0.3' },
    ];
  }

  // ── Simulate a scan ──────────────────────────────────────────
  async executeScan(scanConfig, onProgress) {
    const { scanId, target, portRange, scanType, intensity } = scanConfig;
    const start = Date.now();

    const steps = [
      { pct: 5,  status: 'initializing', msg: `Initializing AEGIS scanner v4.9.2` },
      { pct: 10, status: 'initializing', msg: `Resolving target: ${target}` },
      { pct: 15, status: 'scanning',     msg: `Loading CVE database [200,847 signatures]` },
      { pct: 20, status: 'scanning',     msg: `Starting ${scanType.toUpperCase()} port scan` },
      { pct: 35, status: 'scanning',     msg: `Probing ports in range ${portRange}` },
      { pct: 50, status: 'scanning',     msg: `Service version detection in progress` },
      { pct: 65, status: 'scanning',     msg: `OS fingerprinting analysis` },
      { pct: 78, status: 'analyzing',    msg: `Matching vulnerability signatures` },
      { pct: 88, status: 'analyzing',    msg: `Calculating CVSS scores and risk matrix` },
      { pct: 95, status: 'analyzing',    msg: `Generating intelligence report` },
      { pct: 100, status: 'complete',    msg: `Scan complete — ${target} analyzed` },
    ];

    // Parse port range
    const [portStart, portEnd] = portRange.includes('-')
      ? portRange.split('-').map(Number)
      : [1, parseInt(portRange)];

    // Select open ports based on intensity and range
    const openCount = Math.min(Math.floor(Math.random() * 6 * (intensity / 5)) + 3, 12);
    const selectedPorts = this.commonPorts
      .filter(p => p.port >= portStart && p.port <= portEnd)
      .sort(() => Math.random() - 0.5)
      .slice(0, openCount);

    // Add some filtered ports
    const filteredPorts = this.commonPorts
      .filter(p => !selectedPorts.find(s => s.port === p.port) && p.port >= portStart && p.port <= portEnd)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);

    // Select vulnerabilities based on open ports + randomness
    const portNums = selectedPorts.map(p => p.port);
    const relevantVulns = this.cveDatabase.filter(v =>
      !v.affectedPort || portNums.includes(v.affectedPort) || Math.random() > 0.6
    ).slice(0, Math.min(Math.floor(Math.random() * 5 * (intensity / 5)) + 2, 8));

    const totalPorts = portEnd - portStart + 1;
    const closedPorts = totalPorts - selectedPorts.length - filteredPorts.length;

    // Simulate delay per step
    const baseDelay = Math.max(200, 2000 / steps.length / (intensity / 5));

    for (const step of steps) {
      await sleep(baseDelay + Math.random() * 300);
      onProgress({
        scanId,
        progress: step.pct,
        status: step.status,
        message: step.msg,
        partial: step.pct > 30 ? {
          ports: selectedPorts.slice(0, Math.floor(selectedPorts.length * step.pct / 100)),
        } : null,
      });
      if (this.activeScans.get(scanId)?.cancelled) break;
    }

    // Build final result
    const ports = [
      ...selectedPorts.map(p => ({
        port: p.port,
        protocol: 'tcp',
        state: 'open',
        service: p.service,
        version: p.banner,
        banner: p.banner,
        riskLevel: getRiskForPort(p.port),
      })),
      ...filteredPorts.map(p => ({
        port: p.port,
        protocol: 'tcp',
        state: 'filtered',
        service: p.service,
        version: '',
        banner: '',
        riskLevel: 'low',
      })),
    ].sort((a, b) => a.port - b.port);

    const vulns = relevantVulns.map(v => ({
      ...v,
      affectedService: v.affectedPort
        ? selectedPorts.find(p => p.port === v.affectedPort)?.service || ''
        : '',
    }));

    const critCount = vulns.filter(v => v.severity === 'critical').length;
    const highCount = vulns.filter(v => v.severity === 'high').length;
    const medCount  = vulns.filter(v => v.severity === 'medium').length;
    const riskScore = Math.min(100, critCount * 25 + highCount * 12 + medCount * 5 + selectedPorts.length);

    const resolvedIp = `${Math.floor(Math.random()*200+10)}.${Math.floor(Math.random()*255)}.${Math.floor(Math.random()*255)}.${Math.floor(Math.random()*254+1)}`;

    return {
      scanId,
      status: 'complete',
      target,
      resolvedIp,
      hostname: target,
      ports,
      vulnerabilities: vulns,
      osDetection: {
        name: ['Windows Server 2022', 'Ubuntu 22.04 LTS', 'CentOS 8', 'Debian 11', 'RHEL 9'][Math.floor(Math.random()*5)],
        accuracy: Math.floor(Math.random() * 20 + 80),
        ttl: [64, 128, 255][Math.floor(Math.random()*3)],
      },
      summary: {
        totalPorts,
        openPorts: selectedPorts.length,
        filteredPorts: filteredPorts.length,
        closedPorts,
        totalVulns: vulns.length,
        criticalVulns: critCount,
        highVulns: highCount,
        mediumVulns: medCount,
        lowVulns: vulns.filter(v => v.severity === 'low').length,
        riskScore,
        riskLevel: critCount > 0 ? 'critical' : highCount > 0 ? 'high' : medCount > 0 ? 'medium' : 'low',
      },
      durationMs: Date.now() - start,
      geoInfo: {
        country: ['United States', 'Germany', 'Netherlands', 'Singapore', 'Japan'][Math.floor(Math.random()*5)],
        city: ['New York', 'Frankfurt', 'Amsterdam', 'Singapore', 'Tokyo'][Math.floor(Math.random()*5)],
        isp: ['Amazon AWS', 'Google Cloud', 'Microsoft Azure', 'Cloudflare', 'DigitalOcean'][Math.floor(Math.random()*5)],
      },
    };
  }

  cancelScan(scanId) {
    const scan = this.activeScans.get(scanId);
    if (scan) {
      scan.cancelled = true;
      this.activeScans.delete(scanId);
      return true;
    }
    return false;
  }

  registerScan(scanId) {
    this.activeScans.set(scanId, { scanId, cancelled: false, startedAt: Date.now() });
  }

  unregisterScan(scanId) {
    this.activeScans.delete(scanId);
  }

  getActiveScanCount() {
    return this.activeScans.size;
  }
}

function getRiskForPort(port) {
  const high = [21, 23, 445, 3389, 5900, 6379, 27017];
  const medium = [22, 25, 80, 8080, 9200, 1433, 1521];
  if (high.includes(port)) return 'high';
  if (medium.includes(port)) return 'medium';
  return 'low';
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = new ScanEngine();
