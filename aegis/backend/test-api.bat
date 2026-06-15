@echo off
REM IP Scanner API Test Script (Windows)
REM Usage: test-api.bat

echo.
echo ╔═══════════════════════════════════════════════════════╗
echo ║      AEGIS IP SCANNER API — CURL TEST SUITE         ║
echo ╚═══════════════════════════════════════════════════════╝
echo.

REM Test server is running on localhost:4000
set SERVER=http://localhost:4000

echo [TEST 1] Validate IPv4 format (valid)
curl -s "%SERVER%/api/scan-ip/validate/192.168.1.1" | jq . 2>nul || echo "jq not found, raw output:" && curl -s "%SERVER%/api/scan-ip/validate/192.168.1.1"
echo.

echo [TEST 2] Validate IPv4 format (invalid)
curl -s "%SERVER%/api/scan-ip/validate/256.1.1.1" | jq . 2>nul || curl -s "%SERVER%/api/scan-ip/validate/256.1.1.1"
echo.

echo [TEST 3] Scan localhost with default ports
echo Scanning 127.0.0.1...
curl -s -X POST "%SERVER%/api/scan-ip" ^
  -H "Content-Type: application/json" ^
  -d "{\"ip\":\"127.0.0.1\"}" | jq . 2>nul || curl -s -X POST "%SERVER%/api/scan-ip" ^
  -H "Content-Type: application/json" ^
  -d "{\"ip\":\"127.0.0.1\"}"
echo.

echo [TEST 4] Scan with custom ports
echo Scanning 127.0.0.1 with ports 22,80,443...
curl -s -X POST "%SERVER%/api/scan-ip" ^
  -H "Content-Type: application/json" ^
  -d "{\"ip\":\"127.0.0.1\",\"ports\":[22,80,443]}" | jq . 2>nul || curl -s -X POST "%SERVER%/api/scan-ip" ^
  -H "Content-Type: application/json" ^
  -d "{\"ip\":\"127.0.0.1\",\"ports\":[22,80,443]}"
echo.

echo [TEST 5] Invalid IP error handling
curl -s -X POST "%SERVER%/api/scan-ip" ^
  -H "Content-Type: application/json" ^
  -d "{\"ip\":\"256.1.1.1\"}" | jq . 2>nul || curl -s -X POST "%SERVER%/api/scan-ip" ^
  -H "Content-Type: application/json" ^
  -d "{\"ip\":\"256.1.1.1\"}"
echo.

echo [TEST 6] Missing IP error handling
curl -s -X POST "%SERVER%/api/scan-ip" ^
  -H "Content-Type: application/json" ^
  -d "{}" | jq . 2>nul || curl -s -X POST "%SERVER%/api/scan-ip" ^
  -H "Content-Type: application/json" ^
  -d "{}"
echo.

echo ═════════════════════════════════════════════════════════
echo ✓ All tests completed!
echo.
echo Note: Install jq for formatted JSON output (optional)
echo   Download from: https://stedolan.github.io/jq/
echo.
