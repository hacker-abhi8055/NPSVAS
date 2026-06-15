// IP Scanner API Documentation

## IP Scanner API — Real Network Scanning

The AEGIS IP Scanner API performs **real TCP port scanning** on target hosts and generates comprehensive security risk assessments.

---

### API Endpoints

#### 1. POST /api/scan-ip
**Perform a real network port scan on a target IP address**

**Request:**
```json
{
  "ip": "192.168.1.1",
  "ports": [21, 22, 23, 25, 53, 80, 110, 139, 143, 443, 445, 3389]
}
```

**Parameters:**
- `ip` (required): Target IPv4 address in format `xxx.xxx.xxx.xxx`
  - Must be valid IPv4 format (0-255 per octet)
  - No leading zeros (e.g., 192.168.01.1 is invalid)
  - Examples: `127.0.0.1`, `192.168.1.1`, `8.8.8.8`
  
- `ports` (optional): Array of port numbers to scan
  - Default: `[21, 22, 23, 25, 53, 80, 110, 139, 143, 443, 445, 3389]`
  - Each port must be integer 1-65535
  - Example: `[22, 80, 443]` for SSH, HTTP, HTTPS only

**Response (Success):**
```json
{
  "success": true,
  "data": {
    "ip": "192.168.1.1",
    "hostStatus": "up",
    "totalOpenPorts": 3,
    "ports": [
      {
        "port": 22,
        "service": "SSH"
      },
      {
        "port": 80,
        "service": "HTTP"
      },
      {
        "port": 443,
        "service": "HTTPS"
      }
    ],
    "findings": [
      {
        "port": 22,
        "service": "SSH",
        "protocol": "Secure Shell",
        "riskLevel": "Medium",
        "severity": "MEDIUM",
        "cvss": 6.5,
        "description": "SSH service detected — secure shell for remote administration",
        "whyDangerous": "SSH is inherently secure but vulnerable to brute force attacks, weak keys, and zero-day exploits",
        "attackerImpact": "Unauthorized remote access, privilege escalation, complete system compromise",
        "howToSecure": "Enforce key-based auth only. Disable password login. Run on non-standard port."
      },
      {
        "port": 80,
        "service": "HTTP",
        "protocol": "HyperText Transfer Protocol",
        "riskLevel": "Medium",
        "severity": "MEDIUM",
        "cvss": 5.8,
        "description": "HTTP service detected — unencrypted web service",
        "whyDangerous": "HTTP transmits data in plaintext. No confidentiality or integrity protection.",
        "attackerImpact": "Session hijacking, credential theft, malware injection",
        "howToSecure": "Redirect all HTTP to HTTPS. Implement HSTS headers."
      },
      {
        "port": 443,
        "service": "HTTPS",
        "protocol": "HTTP Secure",
        "riskLevel": "Low",
        "severity": "LOW",
        "cvss": 3.0,
        "description": "HTTPS service detected — encrypted web service",
        "whyDangerous": "HTTPS is secure by design. Risks are typically application-layer vulnerabilities.",
        "attackerImpact": "Application exploits (XSS, SQLi), certificate validation bypass",
        "howToSecure": "Use strong ciphers. Implement HSTS. Regular security audits."
      }
    ],
    "overallRisk": "Medium",
    "scanMetadata": {
      "timestamp": "2026-05-01T10:30:00.000Z",
      "durationMs": 4500,
      "portsScanned": 12,
      "detectionMethod": "TCP SYN Connect",
      "scannerVersion": "1.0.0"
    }
  },
  "timestamp": "2026-05-01T10:30:00.000Z"
}
```

**Response (Invalid IP):**
```json
{
  "success": false,
  "error": "Invalid IPv4 format: \"256.1.1.1\"",
  "details": "Please provide a valid IPv4 address (e.g., 192.168.1.1)",
  "format": "xxx.xxx.xxx.xxx where x is 0-255"
}
```

**Response (Missing IP):**
```json
{
  "success": false,
  "error": "Missing required parameter: ip",
  "example": {
    "ip": "192.168.1.1"
  }
}
```

---

#### 2. GET /api/scan-ip/validate/:ip
**Validate IPv4 format without scanning**

**Request:**
```
GET /api/scan-ip/validate/192.168.1.1
```

**Response (Valid):**
```json
{
  "ip": "192.168.1.1",
  "valid": true,
  "format": "Valid IPv4"
}
```

**Response (Invalid):**
```json
{
  "ip": "256.1.1.1",
  "valid": false,
  "format": "Invalid IPv4 format (expected xxx.xxx.xxx.xxx)"
}
```

---

### Risk Assessment Framework

Each open port is analyzed and assigned:

#### Risk Levels:
- **CRITICAL** — Immediate exploitation risk, often exposed to RCE
- **HIGH** — Significant attack vector, credential theft possible
- **MEDIUM** — Moderate risk, depends on service configuration
- **LOW** — Inherently secure service, risks typically application-layer

#### Risk Data Includes:
1. **Description** — What service is running
2. **whyDangerous** — Known vulnerabilities and attack vectors
3. **attackerImpact** — Consequences of successful exploitation
4. **howToSecure** — Specific hardening recommendations
5. **CVSS Score** — CVSS 3.1 severity rating

---

### Default Ports Scanned

The scanner targets these common ports by default:

```
21     FTP              High Risk
22     SSH              Medium Risk
23     TELNET           Critical Risk
25     SMTP             High Risk
53     DNS              Medium Risk
80     HTTP             Medium Risk
110    POP3             High Risk
139    NetBIOS          High Risk
143    IMAP             High Risk
443    HTTPS            Low Risk
445    SMB              Critical Risk
3389   RDP              Critical Risk
```

---

### Usage Examples

#### Example 1: Scan localhost with default ports
```bash
curl -X POST http://localhost:4000/api/scan-ip \
  -H "Content-Type: application/json" \
  -d '{"ip":"127.0.0.1"}'
```

#### Example 2: Scan specific IP with custom ports
```bash
curl -X POST http://localhost:4000/api/scan-ip \
  -H "Content-Type: application/json" \
  -d '{"ip":"192.168.1.1","ports":[22,80,443]}'
```

#### Example 3: Validate IP format
```bash
curl http://localhost:4000/api/scan-ip/validate/192.168.1.1
```

#### Example 4: JavaScript/Fetch
```javascript
const response = await fetch('http://localhost:4000/api/scan-ip', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    ip: '192.168.1.1',
    ports: [22, 80, 443]
  })
});

const result = await response.json();
console.log(result.data);
```

---

### IPv4 Validation Rules

The scanner implements **strict IPv4 validation**:

✓ **Valid:**
- `127.0.0.1` — Localhost
- `192.168.1.1` — Standard private IP
- `8.8.8.8` — Public IP
- `255.255.255.255` — Broadcast

✗ **Invalid:**
- `256.1.1.1` — Octet > 255
- `192.168.1` — Missing octet
- `192.168.01.1` — Leading zero
- `192.168.-1.1` — Negative number
- `not.an.ip` — Non-numeric

---

### Port Scanning Methodology

The scanner uses **real TCP socket connections**:

1. **Connection-based scanning** — Actual TCP three-way handshake
2. **Parallel scanning** — All ports checked simultaneously
3. **Timeout handling** — 1.5 second connection timeout per port
4. **Production-grade** — No fake/simulated results

---

### Service Port Mapping

```
21   → FTP (File Transfer Protocol)
22   → SSH (Secure Shell)
23   → TELNET (Telnet)
25   → SMTP (Simple Mail Transfer Protocol)
53   → DNS (Domain Name System)
80   → HTTP (HyperText Transfer Protocol)
110  → POP3 (Post Office Protocol 3)
139  → NetBIOS (NetBIOS Session Service)
143  → IMAP (Internet Message Access Protocol)
443  → HTTPS (HTTP Secure)
445  → SMB (Server Message Block)
3389 → RDP (Remote Desktop Protocol)
```

---

### Integration with AEGIS Platform

The IP Scanner integrates with AEGIS:

- ✓ Authentication optional (works anonymously)
- ✓ Audit logging of all scans
- ✓ User statistics tracking
- ✓ Production-style error handling
- ✓ No rate limiting (inherited from `/api/` prefix)

---

### Error Handling

All errors return appropriate HTTP status codes:

- `400` — Invalid input (bad IPv4, missing parameters)
- `404` — Route not found
- `500` — Server error during scan

Each error includes:
- `success: false`
- `error` — Human-readable error message
- Optional `details` and `format` fields for guidance

---

### Performance Characteristics

- **Timeout per port**: 1.5 seconds
- **Parallel connections**: All ports simultaneously
- **Max scan time**: ~1.5-3 seconds for 12 ports
- **Memory efficient**: Minimal memory footprint

---

### Security Considerations

⚠️ **Legal Notice:**
- Only scan systems you own or have explicit permission to scan
- Unauthorized port scanning may violate computer fraud laws
- Use in controlled environments or with proper authorization

🔒 **Best Practices:**
- Implement rate limiting on the frontend
- Log all scan requests for audit trail
- Validate user intent before scanning
- Use VPN/secure network for scanning
- Consider network impact of parallel scanning

---

### Testing

Run the test suite:
```bash
cd backend
node test-ip-scanner.js
```

Tests cover:
- IPv4 format validation (12 test cases)
- Real network scanning
- Error handling
- Risk assessment data
- Port mapping

---

### Troubleshooting

**Q: Why are no ports showing as open?**
A: The target host may not have any open ports on the default port list, or a firewall is blocking connections. Try specific ports like `[80, 443]`.

**Q: "Invalid IPv4 format" error?**
A: Check the IP format. Common issues:
- Leading zeros (192.168.01.1 instead of 192.168.1.1)
- Out of range (256.x.x.x instead of 255.x.x.x)
- Missing octet (192.168.1 instead of 192.168.1.1)

**Q: Scan taking too long?**
A: Each port has a 1.5 second timeout. Scanning many custom ports will take longer. Reduce the port list or increase timeout in `ipScanner.js`.

**Q: Permission denied errors?**
A: Some ports below 1024 may require elevated privileges. Run the server with appropriate permissions or scan higher-numbered ports.

---

End of Documentation
