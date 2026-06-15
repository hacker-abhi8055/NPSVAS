// backend/test-ip-scanner.js
/**
 * Test file for IP Scanner API
 * Run with: node test-ip-scanner.js
 * 
 * This tests the real network scanning functionality
 */

const ipScanner = require('./utils/ipScanner');

// Color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
};

function log(color, ...args) {
  console.log(`${color}${args.join(' ')}${colors.reset}`);
}

async function runTests() {
  console.log('\n╔═══════════════════════════════════════════════════════╗');
  console.log('║    AEGIS IP SCANNER — REAL PORT SCAN TEST SUITE    ║');
  console.log('╚═══════════════════════════════════════════════════════╝\n');

  // ── Test 1: IPv4 Validation ─────────────────────────────────
  log(colors.cyan, '[TEST 1] IPv4 Format Validation');
  log(colors.gray, '─────────────────────────────────────────────────');

  const validationTests = [
    { ip: '192.168.1.1', expected: true, desc: 'Valid local IP' },
    { ip: '8.8.8.8', expected: true, desc: 'Valid public IP (Google DNS)' },
    { ip: '127.0.0.1', expected: true, desc: 'Valid localhost' },
    { ip: '255.255.255.255', expected: true, desc: 'Valid broadcast' },
    { ip: '0.0.0.0', expected: true, desc: 'Valid INADDR_ANY' },
    { ip: '192.168.1', expected: false, desc: 'Missing octet' },
    { ip: '192.168.1.1.1', expected: false, desc: 'Too many octets' },
    { ip: '256.1.1.1', expected: false, desc: 'Octet > 255' },
    { ip: '192.168.01.1', expected: false, desc: 'Leading zero' },
    { ip: '192.168.-1.1', expected: false, desc: 'Negative number' },
    { ip: 'not.an.ip.addr', expected: false, desc: 'Non-numeric' },
    { ip: '192.168.1.1a', expected: false, desc: 'Alphanumeric' },
  ];

  let passCount = 0;
  for (const test of validationTests) {
    const result = ipScanner.validateIPv4(test.ip);
    const status = result === test.expected ? '✓ PASS' : '✗ FAIL';
    const statusColor = result === test.expected ? colors.green : colors.red;
    log(statusColor, `${status} — ${test.desc}: "${test.ip}"`);
    if (result === test.expected) passCount++;
  }

  log(colors.cyan, `\nValidation: ${passCount}/${validationTests.length} passed\n`);

  // ── Test 2: Real Network Scan ────────────────────────────────
  log(colors.cyan, '[TEST 2] Real Port Scanning (localhost)');
  log(colors.gray, '─────────────────────────────────────────────────');

  try {
    log(colors.yellow, 'Scanning localhost (127.0.0.1) for open ports...');
    log(colors.gray, 'Testing ports: 21, 22, 23, 25, 53, 80, 110, 139, 143, 443, 445, 3389\n');

    const scanResult = await ipScanner.scan('127.0.0.1', [21, 22, 23, 25, 53, 80, 110, 139, 143, 443, 445, 3389]);

    log(colors.green, '✓ Scan completed successfully');
    log(colors.gray, `\nHost Status: ${scanResult.hostStatus}`);
    log(colors.gray, `Total Open Ports: ${scanResult.totalOpenPorts}`);
    log(colors.gray, `Overall Risk Level: ${scanResult.overallRisk}`);
    log(colors.gray, `Scan Duration: ${scanResult.scanMetadata.durationMs}ms`);

    if (scanResult.totalOpenPorts > 0) {
      log(colors.yellow, '\nOpen Ports Detected:');
      for (const port of scanResult.ports) {
        log(colors.green, `  • Port ${port.port} — ${port.service}`);
      }

      log(colors.yellow, '\nSecurity Findings:');
      for (const finding of scanResult.findings) {
        const riskColor =
          finding.severity === 'CRITICAL' ? colors.red
            : finding.severity === 'HIGH' ? colors.yellow
              : colors.cyan;
        log(
          riskColor,
          `\n  ⚠ Port ${finding.port} (${finding.service}) — ${finding.severity}`
        );
        log(colors.gray, `     Description: ${finding.description}`);
        log(colors.gray, `     Why Dangerous: ${finding.whyDangerous}`);
        log(colors.gray, `     Attacker Impact: ${finding.attackerImpact}`);
        log(colors.gray, `     How to Secure: ${finding.howToSecure}`);
        log(colors.gray, `     CVSS Score: ${finding.cvss}`);
      }
    } else {
      log(colors.gray, 'No open ports detected on default scan ports.');
    }
  } catch (error) {
    log(colors.red, `✗ SCAN FAILED: ${error.message}`);
  }

  // ── Test 3: Invalid IP Error Handling ────────────────────────
  log(colors.cyan, '\n[TEST 3] Invalid IP Error Handling');
  log(colors.gray, '─────────────────────────────────────────────────');

  const invalidIPs = ['192.168.1.256', '192.168.1', 'not-an-ip'];
  for (const invalidIP of invalidIPs) {
    try {
      await ipScanner.scan(invalidIP);
      log(colors.red, `✗ FAIL — Should have rejected: "${invalidIP}"`);
    } catch (error) {
      log(colors.green, `✓ PASS — Correctly rejected "${invalidIP}": ${error.message}`);
    }
  }

  // ── Test 4: Risk Assessment Data ─────────────────────────────
  log(colors.cyan, '\n[TEST 4] Risk Assessment Database');
  log(colors.gray, '─────────────────────────────────────────────────');

  const criticalPorts = [23, 445, 3389];
  log(colors.yellow, 'Critical Risk Ports:');
  for (const port of criticalPorts) {
    const risk = ipScanner.getRiskAssessment(port);
    log(colors.red, `  Port ${port}: ${risk.riskLevel} Risk`);
  }

  log(colors.cyan, '\n═════════════════════════════════════════════════════');
  log(colors.green, '✓ All tests completed!');
  console.log();
}

// Run tests
runTests().catch((error) => {
  log(colors.red, 'Fatal error:', error);
  process.exit(1);
});
