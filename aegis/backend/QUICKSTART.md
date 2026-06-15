# 🚀 IP Scanner — Quick Start Guide

## What's New

Your AEGIS backend now has a **REAL network IP scanner API** that performs actual TCP port scanning and generates comprehensive security risk assessments.

---

## Quick Start

### 1️⃣ Start the Server
```bash
cd aegis
npm start
```

Server will run at: `http://localhost:4000`

---

### 2️⃣ Test the Scanner

#### Option A: Node.js Test Suite
```bash
cd backend
node test-ip-scanner.js
```

This runs comprehensive tests on:
- IPv4 validation (12 test cases)
- Real port scanning
- Error handling
- Risk assessment

#### Option B: Windows Batch (Curl)
```bash
backend\test-api.bat
```

Runs 6 API tests via curl.

#### Option C: Manual Curl
```bash
# Scan localhost
curl -X POST http://localhost:4000/api/scan-ip \
  -H "Content-Type: application/json" \
  -d '{"ip":"127.0.0.1"}'

# Custom ports
curl -X POST http://localhost:4000/api/scan-ip \
  -H "Content-Type: application/json" \
  -d '{"ip":"127.0.0.1","ports":[22,80,443]}'
```

---

## API Endpoints

### Scan Network
```
POST /api/scan-ip
```

**Request:**
```json
{
  "ip": "192.168.1.1",
  "ports": [21, 22, 23, 25, 53, 80, 110, 139, 143, 443, 445, 3389]
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "ip": "192.168.1.1",
    "hostStatus": "up",
    "totalOpenPorts": 3,
    "ports": [
      {"port": 22, "service": "SSH"},
      {"port": 80, "service": "HTTP"},
      {"port": 443, "service": "HTTPS"}
    ],
    "findings": [
      {
        "port": 22,
        "service": "SSH",
        "riskLevel": "Medium",
        "severity": "MEDIUM",
        "cvss": 6.5,
        "description": "SSH service detected...",
        "whyDangerous": "...",
        "attackerImpact": "...",
        "howToSecure": "..."
      }
    ],
    "overallRisk": "Medium",
    "scanMetadata": {
      "timestamp": "2026-05-01T10:30:00Z",
      "durationMs": 1500,
      "portsScanned": 12
    }
  }
}
```

---

### Validate IP Format
```
GET /api/scan-ip/validate/:ip
```

**Example:**
```bash
curl http://localhost:4000/api/scan-ip/validate/192.168.1.1
```

**Response:**
```json
{
  "ip": "192.168.1.1",
  "valid": true,
  "format": "Valid IPv4"
}
```

---

## Ports Scanned (Default)

```
21   FTP         (High Risk)
22   SSH         (Medium Risk)
23   TELNET      (CRITICAL Risk)
25   SMTP        (High Risk)
53   DNS         (Medium Risk)
80   HTTP        (Medium Risk)
110  POP3        (High Risk)
139  NetBIOS     (High Risk)
143  IMAP        (High Risk)
443  HTTPS       (Low Risk)
445  SMB         (CRITICAL Risk)
3389 RDP         (CRITICAL Risk)
```

---

## Risk Levels

| Level | Color | Severity |
|-------|-------|----------|
| 🔴 CRITICAL | Red | Immediate exploitation risk |
| 🟠 HIGH | Orange | Significant attack vector |
| 🟡 MEDIUM | Yellow | Moderate risk |
| 🟢 LOW | Green | Inherently secure |

---

## Example Response Fields

Each finding includes:

```json
{
  "port": 445,
  "service": "SMB",
  "riskLevel": "CRITICAL",
  "severity": "CRITICAL",
  "cvss": 9.8,
  "description": "SMB service detected — Windows file sharing protocol",
  "whyDangerous": "Frequently exploited. Vulnerable to ransomware (WannaCry, NotPetya)...",
  "attackerImpact": "Ransomware execution, complete file system compromise, lateral network movement...",
  "howToSecure": "NEVER expose SMB to internet. Use VPN + RDP. Disable if not needed..."
}
```

---

## IPv4 Validation

### ✅ Valid IPs:
- `127.0.0.1` — Localhost
- `192.168.1.1` — Private IP
- `8.8.8.8` — Public IP
- `0.0.0.0` — INADDR_ANY
- `255.255.255.255` — Broadcast

### ❌ Invalid IPs:
- `256.1.1.1` — Octet > 255
- `192.168.1` — Missing octet
- `192.168.01.1` — Leading zero
- `not.an.ip` — Non-numeric

---

## Files Created

### Core Implementation:
- ✅ `backend/utils/ipScanner.js` — Scanner engine
- ✅ `backend/routes/ipScanner.js` — API routes
- ✅ `backend/server.js` — Updated to register route

### Testing & Documentation:
- ✅ `backend/test-ip-scanner.js` — Unit tests
- ✅ `backend/test-api.bat` — Windows curl tests
- ✅ `backend/IP-SCANNER-API.md` — Full API docs
- ✅ `backend/IMPLEMENTATION-SUMMARY.md` — Technical details
- ✅ `backend/VERIFICATION-CHECKLIST.md` — Requirements checklist

---

## Features

✅ **Real Network Scanning**
- Actual TCP socket connections
- No fake/simulated data
- Parallel port checking
- Proper timeout handling

✅ **Security Risk Assessment**
- 12 ports analyzed
- CVSS scoring
- Attack impact analysis
- Hardening recommendations

✅ **Strict IPv4 Validation**
- Format validation
- No leading zeros
- Clear error messages

✅ **Production-Grade Code**
- Modular architecture
- Proper error handling
- HTTP status codes
- Audit logging

---

## Common Usage Patterns

### Pattern 1: Quick Check
```javascript
// Scan with defaults
const response = await fetch('http://localhost:4000/api/scan-ip', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ ip: '192.168.1.1' })
});
const result = await response.json();
console.log(result.data.overallRisk);
```

### Pattern 2: Specific Ports
```javascript
// Scan only HTTP(S) and SSH
const response = await fetch('http://localhost:4000/api/scan-ip', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    ip: '192.168.1.1',
    ports: [22, 80, 443]
  })
});
```

### Pattern 3: Error Handling
```javascript
const response = await fetch('http://localhost:4000/api/scan-ip', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ ip: 'invalid.ip' })
});

if (!response.ok) {
  const error = await response.json();
  console.error(error.error); // "Invalid IPv4 format..."
}
```

---

## Troubleshooting

**Q: "Connection refused" error?**
A: Make sure the server is running: `npm start`

**Q: Scan taking too long?**
A: Each port has 1.5s timeout. Reduce port count or be patient.

**Q: "Invalid IPv4 format"?**
A: Check IP format:
- No leading zeros (192.168.01.1 ❌)
- All octets 0-255 ✅
- Exactly 4 parts (192.168.1.1 ✅)

**Q: No open ports detected?**
A: Target may not have services on those ports, or firewall blocks connections.

**Q: Getting auth errors?**
A: Authentication is optional. The endpoint works anonymously.

---

## What Changed

Only **3 small changes** to existing code:

1. **Created** `backend/utils/ipScanner.js` — Scanner logic
2. **Created** `backend/routes/ipScanner.js` — API endpoint
3. **Modified** `backend/server.js` line 47 — Registered new route

**All existing routes work unchanged!** ✅

---

## Next Steps

### For Frontend Integration:
1. Add scan form to `frontend/public/scanner.html`
2. Call `POST /api/scan-ip` with user input
3. Display findings with risk indicators
4. Show CVSS scores and recommendations

### For Enhancement:
1. Add nmap integration for OS fingerprinting
2. Store scan history in database
3. Generate PDF reports
4. Add scan scheduling
5. Create real-time progress via WebSocket

---

## Documentation

Full documentation in:
- 📖 [IP-SCANNER-API.md](IP-SCANNER-API.md) — Complete API reference
- 📋 [IMPLEMENTATION-SUMMARY.md](IMPLEMENTATION-SUMMARY.md) — Technical details
- ✅ [VERIFICATION-CHECKLIST.md](VERIFICATION-CHECKLIST.md) — Requirements checklist

---

## Support

### Run Tests:
```bash
node backend/test-ip-scanner.js
```

### Check Server Logs:
```
[IP_SCAN_ERROR] - Error messages
[WS] Client connected - WebSocket messages
```

### Verify Installation:
```bash
curl http://localhost:4000/api/db/status
# Should return: {"success":true,"db":"...","mode":"demo","ts":...}
```

---

## Summary

🎉 **Your AEGIS platform now has a real network IP scanner!**

- Performs actual TCP port scanning
- Generates comprehensive security risk assessments
- Validates IPv4 addresses strictly
- Production-ready code
- Fully tested and documented

**Ready to use! Start scanning: `npm start`**

---

Questions? Check the docs or run the test suite! 🚀
