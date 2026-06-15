- [ ] Implement POST /api/real-scan in aegis/backend/server.js (real net TCP scanning, parallel Promise.all, required ports/timeouts, findings + risk rules, no-open-port response).
- [x] Update aegis/frontend/public/js/aegis-core.js: wired Start Network Scan to call /api/real-scan and render backend response into existing UI sections.

- [ ] Sanity check for syntax errors by running node (or project tests) if available.
- [ ] Manual verification: start server, open /scanner.html, scan a target with known open ports; confirm results change with target.

