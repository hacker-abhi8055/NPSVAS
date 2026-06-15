// backend/routes/reports.js
const express = require('express');
const router = express.Router();
const memStore = require('../utils/memStore');
const { optionalAuth } = require('../middleware/auth');

// GET /api/reports/:scanId — generate text/JSON report
router.get('/:scanId', optionalAuth, (req, res) => {
  const scan = memStore.getScan(req.params.scanId);
  if (!scan) return res.status(404).json({ success: false, error: 'Scan not found' });

  const report = buildReport(scan);
  res.json({ success: true, report });
});

// GET /api/reports/:scanId/text — plain-text executive summary
router.get('/:scanId/text', optionalAuth, (req, res) => {
  const scan = memStore.getScan(req.params.scanId);
  if (!scan) return res.status(404).json({ success: false, error: 'Scan not found' });

  res.setHeader('Content-Type', 'text/plain');
  res.setHeader('Content-Disposition', `attachment; filename="aegis-report-${req.params.scanId}.txt"`);
  res.send(buildTextReport(scan));
});

function buildReport(scan) {
  return {
    meta: {
      reportId: `RPT-${scan.scanId}`,
      generatedAt: new Date().toISOString(),
      scanId: scan.scanId,
      platform: 'AEGISSEC v4.9.2',
      classification: 'CONFIDENTIAL',
    },
    target: {
      host: scan.target,
      resolvedIp: scan.resolvedIp,
      hostname: scan.hostname,
      os: scan.osDetection,
      geo: scan.geoInfo,
    },
    config: {
      scanType: scan.scanType,
      portRange: scan.portRange,
      intensity: scan.intensity,
      duration: scan.durationMs,
    },
    summary: scan.summary,
    ports: scan.ports || [],
    vulnerabilities: (scan.vulnerabilities || []).sort((a,b) => (b.cvss||0)-(a.cvss||0)),
    remediation: buildRemediation(scan.vulnerabilities || []),
    compliance: buildComplianceMap(scan.vulnerabilities || []),
    riskMatrix: buildRiskMatrix(scan),
  };
}

function buildRemediation(vulns) {
  return vulns
    .filter(v => v.solution)
    .sort((a,b) => (b.cvss||0)-(a.cvss||0))
    .map((v, i) => ({
      priority: i + 1,
      cveId: v.cveId,
      severity: v.severity,
      cvss: v.cvss,
      action: v.solution,
      exploitAvailable: v.exploitAvailable,
      effort: v.cvss >= 9 ? 'IMMEDIATE' : v.cvss >= 7 ? 'HIGH' : 'MEDIUM',
    }));
}

function buildComplianceMap(vulns) {
  const critical = vulns.filter(v => v.severity === 'critical').length;
  const high = vulns.filter(v => v.severity === 'high').length;
  return {
    'SOC2': { status: critical > 0 ? 'FAIL' : 'PASS', findings: critical + high },
    'PCI-DSS': { status: critical > 0 ? 'FAIL' : high > 2 ? 'WARNING' : 'PASS', findings: critical },
    'ISO27001': { status: critical > 1 ? 'FAIL' : 'PASS', findings: vulns.length },
    'NIST': { status: vulns.length > 5 ? 'REMEDIATION_REQUIRED' : 'PASS', findings: vulns.length },
  };
}

function buildRiskMatrix(scan) {
  const s = scan.summary || {};
  return {
    overallScore: s.riskScore || 0,
    riskLevel: s.riskLevel || 'none',
    factors: [
      { factor: 'Open Attack Surface', score: Math.min(10, (s.openPorts||0) * 0.5) },
      { factor: 'Critical Vulnerabilities', score: (s.criticalVulns||0) * 2.5 },
      { factor: 'High Vulnerabilities', score: (s.highVulns||0) * 1.2 },
      { factor: 'Exposed Services', score: Math.min(10, (s.openPorts||0) * 0.3) },
    ],
  };
}

function buildTextReport(scan) {
  const s = scan.summary || {};
  const line = '═'.repeat(60);
  const thin = '─'.repeat(60);
  const vulns = (scan.vulnerabilities || []).sort((a,b)=>(b.cvss||0)-(a.cvss||0));

  let out = `
${line}
  AEGISSEC CYBER DEFENSE PLATFORM — SECURITY ASSESSMENT REPORT
  CLASSIFICATION: CONFIDENTIAL
${line}

  Report ID    : RPT-${scan.scanId}
  Generated    : ${new Date().toUTCString()}
  Platform     : AEGISSEC v4.9.2
  Scan ID      : ${scan.scanId}

${thin}
  EXECUTIVE SUMMARY
${thin}

  Target Host  : ${scan.target}
  Resolved IP  : ${scan.resolvedIp || 'N/A'}
  OS Detection : ${scan.osDetection?.name || 'Unknown'}
  Scan Type    : ${(scan.scanType||'syn').toUpperCase()}
  Duration     : ${scan.durationMs ? (scan.durationMs/1000).toFixed(1)+'s' : 'N/A'}
  Location     : ${scan.geoInfo?.city||''}, ${scan.geoInfo?.country||'Unknown'}
  ISP          : ${scan.geoInfo?.isp||'Unknown'}

  RISK LEVEL   : *** ${(s.riskLevel||'NONE').toUpperCase()} *** (Score: ${s.riskScore||0}/100)

${thin}
  PORT SCAN RESULTS
${thin}

  Total Ports Scanned : ${s.totalPorts || 'N/A'}
  Open Ports          : ${s.openPorts || 0}
  Filtered Ports      : ${s.filteredPorts || 0}
  Closed Ports        : ${s.closedPorts || 0}

  OPEN PORT DETAILS:
${(scan.ports||[]).filter(p=>p.state==='open').map(p=>
  `  [OPEN]    ${String(p.port+'/'+p.protocol).padEnd(10)} ${p.service.padEnd(15)} ${p.version}`
).join('\n')||'  None detected'}

  FILTERED PORT DETAILS:
${(scan.ports||[]).filter(p=>p.state==='filtered').map(p=>
  `  [FILT]    ${String(p.port+'/'+p.protocol).padEnd(10)} ${p.service}`
).join('\n')||'  None detected'}

${thin}
  VULNERABILITY ASSESSMENT
${thin}

  Total Vulnerabilities : ${s.totalVulns || 0}
  ├── Critical          : ${s.criticalVulns || 0}
  ├── High              : ${s.highVulns || 0}
  ├── Medium            : ${s.mediumVulns || 0}
  └── Low               : ${s.lowVulns || 0}

${vulns.map((v,i) => `  [${String(i+1).padStart(2,'0')}] ${v.cveId} — CVSS ${v.cvss||'N/A'} — ${(v.severity||'').toUpperCase()}
       ${v.title}
       Exploit Available: ${v.exploitAvailable?'YES ⚠':'NO'}
       Solution: ${v.solution||'N/A'}
`).join('\n')||'  No vulnerabilities detected'}

${thin}
  REMEDIATION PRIORITIES
${thin}

${vulns.filter(v=>v.solution).map((v,i)=>`  ${String(i+1).padStart(2,'0')}. [${(v.severity||'').toUpperCase()}] ${v.cveId}
      Action: ${v.solution}
      Urgency: ${v.cvss>=9?'IMMEDIATE':v.cvss>=7?'HIGH PRIORITY':'MEDIUM PRIORITY'}
`).join('\n')||'  No immediate actions required'}

${thin}
  COMPLIANCE STATUS
${thin}

  SOC 2 Type II  : ${s.criticalVulns>0?'⚠ REMEDIATION REQUIRED':'✓ PASSING'}
  PCI DSS v4.0   : ${s.criticalVulns>0?'✗ NON-COMPLIANT':'✓ COMPLIANT'}
  ISO 27001      : ${(s.totalVulns||0)>5?'⚠ REVIEW REQUIRED':'✓ PASSING'}
  NIST CSF 2.0   : ${s.criticalVulns>1?'✗ FAILING':'✓ PASSING'}

${line}
  END OF REPORT — AEGISSEC DEFENSE SYSTEMS INC.
  This report is confidential and for authorized use only.
${line}
`;
  return out.trim();
}

module.exports = router;
