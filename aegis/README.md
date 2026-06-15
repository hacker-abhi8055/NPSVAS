# AEGISSEC — Military-Grade Cyber Defense Intelligence Platform
### Full-Stack Cybersecurity Application · Build 4.9.2

```
╔══════════════════════════════════════════════════════════╗
║     AEGISSEC CYBER DEFENSE PLATFORM — BUILD 4.9.2       ║
║     Node.js · Express · Socket.IO · MongoDB/MemStore    ║
╚══════════════════════════════════════════════════════════╝
```

---

## 🚀 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start the platform (includes pre-flight checks)
node start.js

# 3. Open browser
# http://localhost:4000
```

**Demo login:** `demo@aegissec.io` / `Demo@12345`  
*(Or click "DEMO ACCESS" on the sign-in modal)*

---

## 📁 Project Structure

```
aegis/
├── backend/
│   ├── server.js              # Express + Socket.IO main server
│   ├── config/
│   │   └── database.js        # MongoDB connection + event emitter
│   ├── models/
│   │   ├── User.js            # User schema (bcrypt, JWT, API keys)
│   │   ├── Scan.js            # Scan results schema (ports, vulns, OS)
│   │   ├── Threat.js          # CVE / Threat intelligence schema
│   │   └── AuditLog.js        # Capped audit log collection
│   ├── routes/
│   │   ├── auth.js            # Register, login, demo, /me
│   │   ├── scans.js           # Create, get, delete scans (WS streaming)
│   │   ├── threats.js         # Threat feed, stats, SSE live stream
│   │   ├── dashboard.js       # Stats, health, activity
│   │   └── reports.js         # JSON + text report generation
│   ├── middleware/
│   │   └── auth.js            # JWT verify, role check, optional auth
│   └── utils/
│       ├── scanEngine.js      # Simulated port scanner + CVE matcher
│       └── memStore.js        # In-memory store (demo mode, no DB needed)
├── frontend/
│   └── public/
│       ├── index.html         # Landing page (cinematic, full animations)
│       ├── scanner.html       # Live scan engine UI
│       ├── threats.html       # CVE threat intelligence browser
│       ├── dashboard.html     # SOC operations dashboard
│       ├── status.html        # DB connection animation + system status
│       ├── css/
│       │   └── aegis.css      # Shared design system (tokens, components)
│       └── js/
│           └── aegis-core.js  # API client, WS, cursor, canvas, helpers
├── .env                       # Environment configuration
├── start.js                   # Startup script with pre-flight checks
├── package.json
└── README.md
```

---

## 🌐 Pages

| URL | Description |
|-----|-------------|
| `/` | Cinematic landing page with hero, terminal typer, platform features, live threat feed |
| `/scanner` | Full live scan engine — configure target, stream results via WebSocket |
| `/threats` | CVE threat intelligence browser with filters, sorting, detail drawer |
| `/dashboard` | SOC dashboard with KPIs, charts, activity feed, system health |
| `/status` | Real-time connection architecture diagram + live system log |

---

## 🔌 API Reference

### Authentication
```
POST /api/auth/register    — Create account
POST /api/auth/login       — Login with email/password
POST /api/auth/demo        — Instant demo session
GET  /api/auth/me          — Get current user (JWT required)
```

### Scans
```
POST   /api/scans          — Create + start scan (returns scanId)
GET    /api/scans          — List scans
GET    /api/scans/:id      — Get scan result
DELETE /api/scans/:id      — Cancel or delete scan
```

### Threats
```
GET /api/threats           — List threats (filter: severity, exploit)
GET /api/threats/stats     — Aggregated threat statistics
GET /api/threats/live      — SSE live threat stream
```

### Dashboard
```
GET /api/dashboard/stats    — Platform statistics
GET /api/dashboard/health   — Server health check
GET /api/dashboard/activity — Recent scan activity
```

### Reports
```
GET /api/reports/:scanId       — JSON report
GET /api/reports/:scanId/text  — Downloadable text report
```

### System
```
GET /api/db/status  — Database connection status
```

---

## ⚡ WebSocket Events

The server uses **Socket.IO** for real-time communication.

### Server → Client
| Event | Payload | Description |
|-------|---------|-------------|
| `welcome` | `{ sessionId, serverTime, platformStats, version }` | On connect |
| `threat:live` | `{ cveId, title, cvss, severity }` | CVE broadcast every 4s |
| `stats:update` | `{ totalScans, activeScans, connectedClients, uptime }` | Every 5s |
| `clients:update` | `{ count }` | When clients join/leave |
| `scan:{scanId}` | `{ event, progress, status, message, result }` | Live scan stream |
| `db:event` | `{ event, data }` | Database connection events |

### Client → Server
| Event | Payload | Description |
|-------|---------|-------------|
| `scan:subscribe` | `{ scanId }` | Subscribe to scan results |
| `ping:custom` | — | Latency check |

---

## 🗄️ Database Modes

### Demo Mode (Default — no setup needed)
- Uses **in-memory MemStore** — zero configuration
- Seeded with 12 CVE threats and a demo user
- Data resets on server restart

### MongoDB Mode
1. Install and start MongoDB: `mongod`
2. Set `MONGODB_URI` in `.env`:
   ```
   MONGODB_URI=mongodb://localhost:27017/aegis_db
   ```
3. Restart server — it auto-detects and uses MongoDB

---

## 🔧 Environment Variables

```env
NODE_ENV=development
PORT=4000
MONGODB_URI=mongodb://localhost:27017/aegis_db
JWT_SECRET=your_super_secret_key_here
JWT_EXPIRES_IN=24h
RATE_LIMIT_WINDOW=15
RATE_LIMIT_MAX=200
```

---

## 📦 Tech Stack

### Backend
- **Node.js v16+** — Runtime
- **Express.js 4** — HTTP server + REST API
- **Socket.IO 4** — Real-time WebSocket bidirectional events
- **Mongoose 8** — MongoDB ODM with full schema validation
- **bcryptjs** — Password hashing (12 rounds)
- **jsonwebtoken** — JWT auth (RS256 compatible)
- **helmet** — Security headers
- **cors** — Cross-origin resource sharing
- **compression** — gzip/brotli response compression
- **express-rate-limit** — DDoS protection
- **morgan** — HTTP request logging
- **node-cron** — Scheduled jobs
- **uuid** — Scan ID and API key generation

### Frontend
- **Vanilla JS** — Zero framework dependencies, maximum performance
- **Socket.IO Client** — WebSocket real-time updates
- **Canvas API** — Matrix rain, particle network, hex grid, radar, globe
- **CSS Custom Properties** — Complete design token system
- **Google Fonts** — Orbitron, Syncopate, Share Tech Mono, Exo 2
- **CSS Animations** — Glitch effects, scan beams, typewriter terminal

### Design System
- **Dark base**: `#010d14` / `#010f1a` / `#02131f`
- **Primary accent**: `#00ffe7` (Cyan)
- **Alert**: `#ff2244` (Red)
- **Warning**: `#ffb400` (Amber)
- **Accent 2**: `#7b2fff` (Violet)
- **Success**: `#00ff88` (Green)

---

## 🛡️ Security Features

- JWT authentication with configurable expiry
- bcrypt password hashing (salt rounds: 12)
- Rate limiting on all API routes (200 req/15min)
- Helmet.js security headers
- CORS configuration
- Input validation with Joi
- Audit logging (capped MongoDB collection / in-memory)
- Role-based access control (analyst, admin, enterprise, viewer)

---

## 📊 Scan Engine

The `ScanEngine` class in `backend/utils/scanEngine.js` simulates realistic port scanning:

- **28 common service ports** with real version banners
- **12 CVE signatures** with CVSS 3.1 scores and EPSS
- Multi-step progress events streamed via WebSocket
- OS fingerprinting simulation
- Geo/ISP lookup simulation
- Configurable intensity (1–10) affects scan speed and depth
- `cancelScan()` support mid-execution

---

## 💡 Development

```bash
# Dev with file watching (install nodemon first)
npx nodemon backend/server.js

# Test API quickly
curl http://localhost:4000/api/dashboard/health
curl -X POST http://localhost:4000/api/auth/demo

# Check WebSocket connection
# Open http://localhost:4000/status — shows live system log
```

---

## 📜 License

AEGISSEC — Proprietary. Built for educational and demonstration purposes.  
All CVE data is simulated. Not for use in actual security assessments.

---

*Built with precision by the AEGISSEC Defense Labs · 2025*
