
// js/aegis-core.js — Shared runtime
const API_BASE = window.location.origin + '/api';
const DEMO_ADMIN_EMAIL = 'admin@npsvas.com';
const DEMO_ADMIN_PASSWORD = 'admin123';
const DEMO_ADMIN_TOKEN = 'demo-admin-token';

// Role-based authorization constants (frontend-only)
const SYSTEM_ADMIN = 'SYSTEM_ADMIN';
const ANALYST = 'ANALYST';
const STUDENT = 'STUDENT';
const USER = 'USER';

function normalizeRole(rawRole) {
  const r = String(rawRole || '').trim().toLowerCase();
  if (r === 'system_admin' || r === 'system admin') return SYSTEM_ADMIN;
  if (r === 'admin' || r === 'systemadmin' || r === 'system-admin') return SYSTEM_ADMIN;
  if (r === 'analyst' || r === 'user_analyst') return ANALYST;
  if (r === 'student') return STUDENT;
  if (r === 'user') return USER;
  return '';
}

function getStoredUserRole() {
  try {
    const stored = sessionStorage.getItem('userRole');
    const normalized = normalizeRole(stored);
    if (normalized) return normalized;
  } catch (e) {}

  try {
    const u = API?.getUser?.();
    const normalized = normalizeRole(u?.role || u?.userRole || '');
    if (normalized) return normalized;
  } catch (e) {}

  return '';
}

function isAdminRole(role) {
  return role === SYSTEM_ADMIN;
}

function maybeRedirectNonAdminFromDashboard() {
  const path = window.location.pathname;
  const isDashboard = path === '/dashboard' || path === '/dashboard.html';
  if (!isDashboard) return;

  const role = getStoredUserRole();
  if (!isAdminRole(role)) {
    console.warn('ACCESS DENIED: ADMIN PRIVILEGES REQUIRED');
    window.location.replace('scanner.html');
  }
}




window.tryDemoAdminLogin = function(email, password) {
  const cleanedEmail = String(email || '').trim().toLowerCase();
  if (cleanedEmail !== DEMO_ADMIN_EMAIL || String(password || '') !== DEMO_ADMIN_PASSWORD) {
    return false;
  }
  const user = { email: DEMO_ADMIN_EMAIL, username: 'Demo Admin', role: 'admin', fullName: 'Demo Admin' };
  API.setUser(user);
  API.setToken(DEMO_ADMIN_TOKEN);
  try { localStorage.setItem('aegis_full_name', user.fullName); } catch (e) {}

  // Persist role for frontend authorization/UI gating
  try { sessionStorage.setItem('userRole', 'admin'); } catch (e) {}

  return true;
};

/* ── API Client ─────────────────────────────────────────────── */
const API = {
  _token: localStorage.getItem('aegis_token'),
  _headers() {
    const h = { 'Content-Type': 'application/json' };
    if (this._token) h['Authorization'] = 'Bearer ' + this._token;
    return h;
  },
  setToken(t) { this._token = t; if (t) localStorage.setItem('aegis_token', t); else localStorage.removeItem('aegis_token'); if (t) { if (typeof updateNavAuth === 'function') updateNavAuth(); if (typeof maybeRedirectAfterLogin === 'function') maybeRedirectAfterLogin(); } },
  getToken() { return this._token; },
  getUser() { try { return JSON.parse(localStorage.getItem('aegis_user') || 'null'); } catch { return null; } },
  setUser(u) { localStorage.setItem('aegis_user', JSON.stringify(u)); },
  clearAuthStorage() { this._token = null; try { localStorage.clear(); } catch (e) {} try { sessionStorage.clear(); } catch (e) {} },
  logout() { this.clearAuthStorage(); if (typeof updateNavAuth === 'function') updateNavAuth(); },

  async req(method, path, body) {
    try {
      const r = await fetch(API_BASE + path, { method, headers: this._headers(), body: body ? JSON.stringify(body) : undefined });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
      return data;
    } catch (e) {
      throw e;
    }
  },
  get:    (p)    => API.req('GET',    p),
  post:   (p, b) => API.req('POST',   p, b),
  delete: (p)    => API.req('DELETE', p),
};

/* ── WebSocket / Socket.IO ──────────────────────────────────── */
const WS = {
  socket: null,
  handlers: {},
  connect() {
    if (typeof io === 'undefined') return console.warn('[WS] Socket.IO not loaded');
    this.socket = io(window.location.origin, { transports: ['websocket', 'polling'] });

    this.socket.on('connect',    () => { this.emit('ws:connected'); this._updateDbOrb('connected'); });
    this.socket.on('disconnect', () => { this.emit('ws:disconnected'); this._updateDbOrb('disconnected'); });
    this.socket.on('welcome',    d => this.emit('ws:welcome', d));
    this.socket.on('threat:live', d => this.emit('threat:live', d));
    this.socket.on('stats:update', d => this.emit('stats:update', d));
    this.socket.on('clients:update', d => this.emit('clients:update', d));
    this.socket.on('db:event', d => { this.emit('db:event', d); this._handleDbEvent(d); });
    return this.socket;
  },
  on(ev, fn) {
    if (!this.handlers[ev]) this.handlers[ev] = [];
    this.handlers[ev].push(fn);
  },
  emit(ev, data) {
    (this.handlers[ev] || []).forEach(fn => fn(data));
  },
  send(ev, data) { this.socket?.emit(ev, data); },
  subscribeScan(scanId, cb) {
    this.socket?.on(`scan:${scanId}`, cb);
  },
  unsubscribeScan(scanId) {
    this.socket?.off(`scan:${scanId}`);
  },
  _updateDbOrb(state) {
    document.querySelectorAll('.db-orb-wrap').forEach(el => {
      el.className = 'db-orb-wrap db-' + (state === 'connected' ? 'connected' : 'demo');
      const lbl = el.querySelector('.db-label');
      if (lbl) lbl.textContent = state === 'connected' ? 'WS CONNECTED' : 'WS OFFLINE';
    });
  },
  _handleDbEvent(d) {
    console.log('[DB]', d.event, d.data?.msg);
  },
};

/* ── Cursor ─────────────────────────────────────────────────── */
function initCursor() {
  const cur = document.getElementById('cur');
  const ring = document.getElementById('cur-r');
  if (!cur || !ring) return;
  document.addEventListener('mousemove', e => {
    if (!document.body.classList.contains('auth-open')) {
      cur.style.left = e.clientX + 'px'; cur.style.top = e.clientY + 'px';
      ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px';
    }
  });
  document.addEventListener('mousedown', () => { cur.style.transform = 'translate(-50%,-50%) scale(.5)'; ring.style.width = '50px'; ring.style.height = '50px'; });
  document.addEventListener('mouseup', () => { cur.style.transform = 'translate(-50%,-50%) scale(1)'; ring.style.width = '32px'; ring.style.height = '32px'; });
  document.querySelectorAll('a,button,.clickable').forEach(el => {
    el.addEventListener('mouseenter', () => { ring.style.width = '50px'; ring.style.height = '50px'; ring.style.borderColor = 'rgba(0,255,231,.8)'; });
    el.addEventListener('mouseleave', () => { ring.style.width = '32px'; ring.style.height = '32px'; ring.style.borderColor = 'rgba(0,255,231,.45)'; });
  });
}

/* ── Matrix Canvas ──────────────────────────────────────────── */
function initMatrix(canvasId, opacity = .055) {
  const cv = document.getElementById(canvasId); if (!cv) return;
  const cx = cv.getContext('2d');
  const resize = () => { cv.width = innerWidth; cv.height = innerHeight; };
  resize(); addEventListener('resize', resize);
  const chars = 'アイウエオカキクケコサシスセソ0123456789ABCDEF<>{}[]|/\\-+=';
  const col = Math.floor(innerWidth / 18);
  const drops = Array.from({ length: col }, () => -Math.random() * 50);
  cv.style.opacity = opacity;
  setInterval(() => {
    cx.fillStyle = 'rgba(1,13,20,.07)'; cx.fillRect(0, 0, cv.width, cv.height);
    drops.forEach((y, i) => {
      const c = chars[Math.floor(Math.random() * chars.length)];
      cx.fillStyle = `rgba(0,255,231,${Math.random() * .85 + .1})`;
      cx.font = '13px Share Tech Mono'; cx.fillText(c, i * 18, y * 18);
      if (y * 18 > cv.height && Math.random() > .972) drops[i] = 0;
      drops[i] += .5;
    });
  }, 45);
}

/* ── Particle Network ───────────────────────────────────────── */
function initParticles(canvasId) {
  const cv = document.getElementById(canvasId); if (!cv) return;
  const cx = cv.getContext('2d');
  let W, H, mouse = { x: -999, y: -999 };
  const resize = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
  resize(); addEventListener('resize', resize);
  addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
  const pts = Array.from({ length: 80 }, () => ({
    x: Math.random() * innerWidth, y: Math.random() * innerHeight,
    vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35,
    r: Math.random() * 1.5 + .4, hue: Math.random() > .85 ? 270 : 175,
  }));
  (function draw() {
    cx.clearRect(0, 0, W, H);
    pts.forEach(p => {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0) p.x = W; if (p.x > W) p.x = 0;
      if (p.y < 0) p.y = H; if (p.y > H) p.y = 0;
      const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy);
      if (d < 140) { p.vx -= dx / d * .022; p.vy -= dy / d * .022; }
      cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      cx.fillStyle = `hsla(${p.hue},100%,72%,.65)`; cx.fill();
    });
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
        if (d < 120) {
          cx.beginPath(); cx.moveTo(pts[i].x, pts[i].y); cx.lineTo(pts[j].x, pts[j].y);
          cx.strokeStyle = `rgba(0,255,231,${.3 * (1 - d / 120)})`; cx.lineWidth = .5; cx.stroke();
        }
      }
      const d = Math.hypot(pts[i].x - mouse.x, pts[i].y - mouse.y);
      if (d < 180 && !document.body.classList.contains('auth-open')) {
        cx.beginPath(); cx.moveTo(pts[i].x, pts[i].y); cx.lineTo(mouse.x, mouse.y);
        cx.strokeStyle = `rgba(0,255,231,${.4 * (1 - d / 180)})`; cx.lineWidth = .7; cx.stroke();
      }
    }
    requestAnimationFrame(draw);
  })();
}

/* ── Hex Grid ───────────────────────────────────────────────── */
function initHexGrid(canvasId) {
  const cv = document.getElementById(canvasId); if (!cv) return;
  const cx = cv.getContext('2d');
  const resize = () => { cv.width = innerWidth; cv.height = innerHeight; };
  resize(); addEventListener('resize', resize);
  const S = 38;
  function hexPath(x, y, r) {
    cx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 3 * i - Math.PI / 6;
      i === 0 ? cx.moveTo(x + r * Math.cos(a), y + r * Math.sin(a)) : cx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
    }
    cx.closePath();
  }
  (function draw() {
    cx.clearRect(0, 0, cv.width, cv.height);
    const t = Date.now() / 4500;
    const rows = Math.ceil(cv.height / (S * Math.sqrt(3))) + 2;
    const cols = Math.ceil(cv.width / (S * 1.5)) + 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * S * 1.5;
        const y = r * S * Math.sqrt(3) + (c % 2 === 0 ? 0 : S * Math.sqrt(3) / 2);
        const w = Math.sin(t + c * .35 + r * .25) * .5 + .5;
        cx.strokeStyle = `rgba(0,255,231,${w * .07 + .02})`; cx.lineWidth = .5;
        hexPath(x, y, S * .48); cx.stroke();
        if (w > .88) { cx.fillStyle = `rgba(0,255,231,${(w - .88) * .12})`; hexPath(x, y, S * .48); cx.fill(); }
      }
    }
    requestAnimationFrame(draw);
  })();
}

/* ── Scan-line beam ─────────────────────────────────────────── */
function initScanBeam(id) {
  const el = document.getElementById(id); if (!el) return;
  el.style.cssText = 'position:fixed;top:0;left:0;right:0;height:2px;z-index:50;pointer-events:none;background:linear-gradient(90deg,transparent,#00ffe7,rgba(0,255,231,.5),#00ffe7,transparent);filter:blur(.5px);animation:scan-beam 7s ease-in-out infinite';
  const style = document.createElement('style');
  style.textContent = '@keyframes scan-beam{0%{top:-2px;opacity:0}5%{opacity:1}95%{opacity:.5}100%{top:100vh;opacity:0}}';
  document.head.appendChild(style);
}

/* ── Scroll Reveal ──────────────────────────────────────────── */
function initReveal() {
  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vis'); obs.unobserve(e.target); } });
  }, { threshold: .08, rootMargin: '0px 0px -50px 0px' });
  document.querySelectorAll('.rv').forEach(el => obs.observe(el));
}

/* ── Count-Up ───────────────────────────────────────────────── */
function countUp(el, target, opts = {}) {
  const { duration = 2000, suffix = '', decimals = 0, compact = false } = opts;
  let start = null;
  (function step(ts) {
    if (!start) start = ts;
    const p = Math.min((ts - start) / duration, 1);
    const ease = 1 - Math.pow(1 - p, 3);
    const val = ease * target;
    if (compact && val >= 1000) el.textContent = (val / 1000).toFixed(1) + 'K' + suffix;
    else el.textContent = val.toFixed(decimals) + suffix;
    if (p < 1) requestAnimationFrame(step);
    else el.textContent = (compact && target >= 1000 ? (target / 1000).toFixed(1) + 'K' : target.toFixed(decimals)) + suffix;
  })(performance.now());
}

function initCountUps() {
  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.querySelectorAll('[data-count]').forEach(el => {
        if (el._counted) return; el._counted = true;
        countUp(el, +el.dataset.count, { suffix: el.dataset.suf || '', decimals: +(el.dataset.dec || 0), compact: el.dataset.compact === 'true' });
      });
    });
  }, { threshold: .3 });
  document.querySelectorAll('[data-count]').forEach(el => obs.observe(el.closest('section') || el.parentElement));
}

/* ── Marquee builder ────────────────────────────────────────── */
function buildMarquee(id, items) {
  const el = document.getElementById(id); if (!el) return;
  const html = items.map(i => `<span style="display:inline-flex;align-items:center;gap:.8rem;font-family:'Share Tech Mono',monospace;font-size:.6rem;letter-spacing:2px;color:rgba(0,255,231,.38);text-transform:uppercase">${i}<span style="color:rgba(0,255,231,.2)">//</span></span>`).join('');
  el.innerHTML = html + html;
}

/* ── Toast notifications ────────────────────────────────────── */
function toast(msg, type = 'info', dur = 3500) {
  let wrap = document.getElementById('toast-wrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.id = 'toast-wrap';
    wrap.style.cssText = 'position:fixed;top:80px;right:1.5rem;z-index:9999;display:flex;flex-direction:column;gap:.6rem';
    document.body.appendChild(wrap);
  }
  const colors = { success: '#00ff88', error: '#ff2244', info: '#00ffe7', warn: '#ffb400' };
  const t = document.createElement('div');
  t.style.cssText = `background:rgba(1,10,18,.97);border:1px solid ${colors[type]};border-left:3px solid ${colors[type]};padding:.7rem 1.2rem;font-family:'Share Tech Mono',monospace;font-size:.62rem;letter-spacing:1px;color:${colors[type]};max-width:320px;animation:slideIn .3s ease;box-shadow:0 0 20px ${colors[type]}40`;
  t.textContent = msg;
  wrap.appendChild(t);
  const style = document.createElement('style');
  style.textContent = '@keyframes slideIn{from{transform:translateX(100%);opacity:0}to{transform:none;opacity:1}}';
  document.head.appendChild(style);
  setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 300); }, dur);
}

/* ── Nav active state ───────────────────────────────────────── */
function setNavActive() {
  const path = window.location.pathname;
  document.querySelectorAll('.nav-links a').forEach(a => {
    if (a.getAttribute('href') === path) a.classList.add('active');
  });
}

/* ── Auth helpers ───────────────────────────────────────────── */
function getAuthDisplayName(user) {
  const storedFullName = localStorage.getItem('aegis_full_name') || sessionStorage.getItem('aegis_full_name');
  if (storedFullName?.trim()) {
    return storedFullName.trim().toUpperCase();
  }

  const candidate = user?.fullName || user?.name || user?.username || user?.email;
  if (candidate?.trim()) {
    const normalized = candidate.trim();
    const genericNames = ['ANALYST', 'USER_ANALYST', 'USER', 'GUEST', 'UNKNOWN', 'DEMO'];
    if (genericNames.includes(normalized.toUpperCase())) {
      return 'AUTHENTICATED ACADEMIC USER';
    }
    return normalized.toUpperCase();
  }

  return 'AUTHENTICATED ACADEMIC USER';
}

function updateNavAuth() {
  const user = API.getUser();
  const loginBtn = document.getElementById('nav-login-btn');
  const userBtn = document.getElementById('nav-user-btn');
  const logoutBtn = document.getElementById('nav-logout-btn');
  if (user && API.getToken()) {
    if (loginBtn) loginBtn.classList.add('hidden');
    if (userBtn) {
      userBtn.classList.remove('hidden');
      userBtn.textContent = getAuthDisplayName(user);
    }
    if (logoutBtn) logoutBtn.classList.remove('hidden');
  } else {
    if (loginBtn) loginBtn.classList.remove('hidden');
    if (userBtn) userBtn.classList.add('hidden');
    if (logoutBtn) logoutBtn.classList.add('hidden');
  }
  // Toggle protected nav links visibility
  const protectedLinks = document.querySelectorAll('.nav-links a[href="/scanner"], .nav-links a[href="/threats"], .nav-links a[href="/dashboard"]');
  if (user && API.getToken()) {
    protectedLinks.forEach(link => link.classList.remove('hidden'));
  } else {
    protectedLinks.forEach(link => link.classList.add('hidden'));
  }
}

/* ── Authentication Gate ────────────────────────────────────── */
function isUserAuthenticated() {
  return !!(API.getToken() && API.getUser());
}

async function validateAuthToken() {
  const token = API.getToken();
  if (!token) return false;

  const user = API.getUser();
  if (token === DEMO_ADMIN_TOKEN && user?.role === 'admin' && user?.email?.toLowerCase() === DEMO_ADMIN_EMAIL) {
    return true;
  }

  try {
    const response = await API.get('/auth/me');
    if (response.success && response.user) {
      // Token is valid, update user data
      API.setUser(response.user);
      return true;
    }
  } catch (error) {
    console.warn('[AUTH] Token validation failed:', error.message);
  }

  // Token is invalid or expired, clear all auth/session values
  API.clearAuthStorage();
  return false;
}

function isProtectedPage() {
  const path = window.location.pathname;
  const protectedPaths = ['/scanner', '/scanner.html', '/threats', '/threats.html', '/dashboard', '/dashboard.html', '/status', '/status.html'];
  return protectedPaths.includes(path);
}

function setLoginRedirectTarget(path) {
  try { sessionStorage.setItem('aegis_redirect_after_login', path); } catch (e) {}
  try { sessionStorage.setItem('aegis_open_auth_modal', '1'); } catch (e) {}
}

function clearLoginRedirectTarget() {
  try { sessionStorage.removeItem('aegis_redirect_after_login'); } catch (e) {}
  try { sessionStorage.removeItem('aegis_open_auth_modal'); } catch (e) {}
}

function getLoginRedirectTarget() {
  try { return sessionStorage.getItem('aegis_redirect_after_login'); } catch (e) { return null; }
}

function maybeRedirectAfterLogin() {
  const redirect = getLoginRedirectTarget();
  if (!redirect) return;
  clearLoginRedirectTarget();
  if (window.location.pathname === '/' || window.location.pathname === '/index.html') {
    window.location.href = redirect;
  }
}

async function protectPage() {
  if (!isProtectedPage()) return;

  const isValid = await validateAuthToken();
  if (!isValid) {
    setLoginRedirectTarget(window.location.pathname);
    window.location.replace('index.html');
  }
}

function redirectToLoginWithModal() {
  setLoginRedirectTarget(window.location.pathname);
  window.location.href = '/';
}

function openHomeLoginModalIfRequested() {
  if (window.location.pathname !== '/' && window.location.pathname !== '/index.html') return;
  if (sessionStorage.getItem('aegis_open_auth_modal') !== '1') return;
  if (typeof openAuthModal === 'function') {
    openAuthModal();
    try { sessionStorage.removeItem('aegis_open_auth_modal'); } catch (e) {}
  }
}

function interceptProtectedNavLinks() {
  document.querySelectorAll('.nav-links a').forEach(link => {
    const href = link.getAttribute('href');
    if (!href) return;
    const normalized = href.trim();
    const protectedHrefs = ['/scanner', '/scanner.html', '/threats', '/threats.html', '/dashboard', '/dashboard.html', '/status', '/status.html'];
    if (!protectedHrefs.includes(normalized)) return;
    link.addEventListener('click', async (e) => {
      const isValid = await validateAuthToken();
      if (!isValid) {
        e.preventDefault();
        e.stopPropagation();
        setLoginRedirectTarget(normalized);
        if (window.location.pathname === '/' || window.location.pathname === '/index.html') {
          if (typeof openAuthModal === 'function') openAuthModal();
        } else {
          window.location.href = '/';
        }
        return false;
      }
    });
  });
}

/* ── Ticker builder ─────────────────────────────────────────── */
function buildTicker(id, items) {
  const el = document.getElementById(id); if (!el) return;
  const full = items.join(' &nbsp;·&nbsp; ') + ' &nbsp;&nbsp; ';
  el.innerHTML = full + full;
}

/* ── Scanner page module ────────────────────────────────────── */
const Scanner = (() => {
  const ids = {
    ipInput: 'inp-ip',
    validationMsg: 'ip-validation-msg',
    scanButton: 'launch-btn',
    progressWrap: 'prog-wrap',
    progressFill: 'prog-fill',
    progressMsg: 'prog-msg',
    statusBadge: 'scan-status-badge',
    emptyState: 'empty-state',
    summary: 'summary-content',
    ports: 'ports-content',
    findings: 'findings-content',
    explain: 'explain-content',
    recentList: 'rs-list',
  };

  const riskColor = {
    Critical: 'var(--r)',
    High: 'var(--a)',
    Medium: 'var(--c)',
    Low: 'var(--g)',
  };

  let abortController = null;
  let recentScans = (JSON.parse(localStorage.getItem('aegis_recent_ips') || '[]') || [])
    .filter(item => item && typeof item.ip === 'string' && item.ip.trim())
    .slice(0, 3);

  let scanHistory = JSON.parse(localStorage.getItem('npsvas_scan_history') || '[]');

  const $ = (id) => document.getElementById(id);
  const exists = () => !!$(ids.scanButton);

  function init() {
    if (!exists()) return;
    // Expose scanner globals for existing page markup
    window.showToast = toast;
    window.launchRealScan = launchRealScan;
    window.switchTab = switchTab;
    window.validateIPOnChange = validateIPOnChange;
    window.cancelScan = cancelScan;

    const input = $(ids.ipInput);
    const button = $(ids.scanButton);
    if (input) {
      input.addEventListener('input', validateIPOnChange);
    }
    if (button) {
      button.addEventListener('click', launchRealScan);
    }

    renderRecentScans();
    updateStatus('ACTIVE', 'var(--c)');
    updateProgress(0, 'Active to scan');
  }

  function validateIPv4(ip) {
    if (typeof ip !== 'string') return false;
    ip = ip.trim();
    const parts = ip.split('.');
    if (parts.length !== 4) return false;
    for (const part of parts) {
      if (!/^[0-9]+$/.test(part) || part.length === 0 || part.length > 3) return false;
      const num = Number(part);
      if (num < 0 || num > 255) return false;
      if (part.length > 1 && part.startsWith('0')) return false;
    }
    return true;
  }

  function validateTarget(value) {
    if (typeof value !== 'string') return false;
    return validateIPv4(value.trim());
  }

  function showValidationError(message) {
    const msg = $(ids.validationMsg);
    const input = $(ids.ipInput);
    if (!msg) return;
    if (input) input.classList.add('invalid-target');
    msg.textContent = message;
    msg.style.display = 'block';
    msg.style.color = '#ff2244';
    msg.style.backgroundColor = 'rgba(255,34,68,.08)';
    msg.style.borderLeft = '2px solid #ff2244';
  }

  function clearValidation() {
    const msg = $(ids.validationMsg);
    const input = $(ids.ipInput);
    if (!msg || !input) return;
    msg.textContent = '';
    msg.style.display = 'none';
    input.classList.remove('invalid-target');
  }

  function validateIPOnChange() {
    const input = $(ids.ipInput);
    if (!input) return false;
    const value = input.value.trim();
    if (!value) {
      clearValidation();
      return false;
    }
    if (validateTarget(value)) {
      clearValidation();
      const msg = $(ids.validationMsg);
      if (msg) {
        msg.textContent = '✓ Valid target entered';
        msg.style.display = 'block';
        msg.style.color = '#00ff88';
        msg.style.backgroundColor = 'rgba(0,255,136,.08)';
        msg.style.borderLeft = '2px solid #00ff88';
      }
      return true;
    }
    showValidationError('Enter valid IPv4 address');
    return false;
  }

  function updateProgress(percent, message) {
    const wrap = $(ids.progressWrap);
    const fill = $(ids.progressFill);
    const msg = $(ids.progressMsg);
    if (wrap) wrap.style.display = 'block';
    if (fill) fill.style.width = `${percent}%`;
    if (msg) msg.textContent = message;
  }

  function updateStatus(text, color) {
    const badge = $(ids.statusBadge);
    if (!badge) return;
    badge.textContent = text;
    badge.style.color = color;
    badge.style.borderColor = color;
  }

  function setScanning(active, label) {
    const btn = $(ids.scanButton);
    if (!btn) return;
    btn.disabled = active;
    btn.classList.toggle('running', active);
    btn.classList.toggle('idle', !active);
    btn.textContent = active ? '⏹ CANCEL SCAN' : 'START NETWORK SCAN';
    const wrap = $(ids.progressWrap);
    if (active) {
      if (wrap) wrap.style.display = 'block';
    } else {
      if (wrap) wrap.style.display = 'none';
      const fill = $(ids.progressFill);
      if (fill) fill.style.width = '0%';
    }
    if (label) {
      updateProgress(active ? 20 : 0, label);
    }
  }

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function mulberry32(seed) {
    return function() {
      let t = seed += 0x6D2B79F5;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffleArray(items, rng) {
    const arr = items.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function buildScanResult_DISABLED(target) {
    const octets = target.split('.').map((octet) => Number(octet));
    const seed = octets.reduce((acc, octet, index) => (((acc * 1315423911) + octet + index * 97) >>> 0), 2166136261);
    const rng = mulberry32(seed);
    const portPool = [21, 22, 25, 53, 80, 110, 139, 143, 443, 445, 3306, 3389, 8080];
    const serviceNames = {
      21: 'FTP',
      22: 'SSH',
      25: 'SMTP',
      53: 'DNS',
      80: 'HTTP',
      110: 'POP3',
      139: 'NetBIOS',
      143: 'IMAP',
      443: 'HTTPS',
      445: 'SMB',
      3306: 'MySQL',
      3389: 'RDP',
      8080: 'Apache Proxy'
    };

    const riskMap = {
      3389: 'CRITICAL',
      445: 'CRITICAL',
      21: 'HIGH',
      443: 'HIGH',
      3306: 'HIGH',
      80: 'MEDIUM',
      8080: 'MEDIUM',
      22: 'MEDIUM',
      25: 'MEDIUM',
      139: 'LOW',
      143: 'LOW',
      53: 'LOW',
      110: 'LOW'
    };

    const findingsByPort = {
      3389: { title: 'Remote Desktop exposed publicly', severity: 'CRITICAL', cvss: '8.5', description: 'RDP is reachable from the network, increasing attack surface for brute-force and credential theft.', whyDangerous: 'Open RDP is frequently targeted by remote compromise attacks.', attackerImpact: 'Attackers may gain interactive access to the host.', howToSecure: 'Restrict RDP access to trusted networks, enforce MFA, and use VPN-only access.' },
      445: { title: 'SMB/NetBIOS shares visible', severity: 'CRITICAL', cvss: '8.8', description: 'SMB shares are reachable externally, exposing file service metadata and shares.', whyDangerous: 'Exposed SMB is a common vector for lateral movement and ransomware.', attackerImpact: 'Attackers may enumerate or exploit accessible shares.', howToSecure: 'Block SMB from untrusted networks and enforce strong authentication.' },
      21: { title: 'Anonymous FTP login risk', severity: 'HIGH', cvss: '7.3', description: 'FTP server allows anonymous or low-privilege access and may expose files.', whyDangerous: 'Anonymous FTP can leak credentials or provide unauthenticated file access.', attackerImpact: 'Attackers may download or upload malicious content.', howToSecure: 'Disable anonymous login and use secure file transfer protocols.' },
      443: { title: 'Weak TLS cipher suite', severity: 'HIGH', cvss: '7.4', description: 'HTTPS is enabled but may still accept legacy or weak cipher suites.', whyDangerous: 'Weak TLS can expose encrypted traffic to downgrade or decryption attacks.', attackerImpact: 'Sensitive communications could be intercepted or modified.', howToSecure: 'Enforce modern TLS versions and strong cipher suites only.' },
      3306: { title: 'MySQL remote login enabled', severity: 'HIGH', cvss: '7.9', description: 'MySQL accepts remote connections and may be accessible without proper access controls.', whyDangerous: 'Remote database access increases the attack surface for data theft.', attackerImpact: 'Sensitive data may be queried or modified by unauthorized users.', howToSecure: 'Restrict MySQL to trusted hosts and require strong credentials.' },
      22: { title: 'SSH daemon fingerprinted', severity: 'MEDIUM', cvss: '6.2', description: 'SSH is reachable and may be using weak ciphers or outdated authentication policies.', whyDangerous: 'Open SSH can be targeted by brute-force and credential stuffing attacks.', attackerImpact: 'Unauthorized remote shell access could be obtained.', howToSecure: 'Harden SSH configurations, use key-based auth, and disable legacy protocols.' },
      25: { title: 'Open SMTP relay possibility', severity: 'MEDIUM', cvss: '5.8', description: 'SMTP service is reachable and could allow unauthenticated relaying.', whyDangerous: 'Open mail relays can be abused to send spam and phishing email.', attackerImpact: 'Host reputation may be damaged and the service abused.', howToSecure: 'Restrict relay access and require authentication.' },
      80: { title: 'HTTP server banner disclosed', severity: 'MEDIUM', cvss: '5.5', description: 'HTTP service exposes server banners and may be running outdated software.', whyDangerous: 'Banner disclosure gives attackers fingerprinting data to exploit known weaknesses.', attackerImpact: 'The host may be targeted based on identified web server versions.', howToSecure: 'Hide banners, patch the web server, and use HTTPS where possible.' },
      8080: { title: 'HTTP management interface detected', severity: 'MEDIUM', cvss: '5.6', description: 'Alternate HTTP service is reachable and may expose a web management pane.', whyDangerous: 'Exposed management interfaces are common attack targets.', attackerImpact: 'Unauthorized access could reveal internal controls.', howToSecure: 'Restrict access to the management interface and secure it with auth and TLS.' },
      53: { title: 'DNS resolver exposed', severity: 'LOW', cvss: '4.1', description: 'DNS service is reachable from the network and may answer external queries.', whyDangerous: 'Exposed DNS can be used for reconnaissance or amplification.', attackerImpact: 'DNS traffic may reveal additional attack surface.', howToSecure: 'Limit DNS responses to trusted clients.' },
      110: { title: 'POP3 mail service reachable', severity: 'LOW', cvss: '4.3', description: 'POP3 is available and may accept insecure authentication.', whyDangerous: 'Plaintext mail protocols can leak credentials.', attackerImpact: 'Account access may be compromised if not secured.', howToSecure: 'Require encrypted mail access and disable plaintext login.' },
      139: { title: 'NetBIOS service present', severity: 'LOW', cvss: '4.0', description: 'NetBIOS is reachable and may reveal shared network resources.', whyDangerous: 'Exposed NetBIOS can leak hostnames and share information.', attackerImpact: 'Attackers may enumerate shares and users.', howToSecure: 'Disable NetBIOS over TCP/IP if not required.' },
      143: { title: 'IMAP service reachable', severity: 'LOW', cvss: '4.4', description: 'IMAP is available and may accept insecure mail access.', whyDangerous: 'Email services can expose credentials if not encrypted.', attackerImpact: 'Account data may be intercepted or misused.', howToSecure: 'Enforce IMAPS and disable plaintext authentication.' }
    };

    const openCount = 2 + Math.floor(rng() * 5);
    const selectedPorts = shuffleArray(portPool, rng).slice(0, openCount);
    const ports = selectedPorts.map((port) => ({
      port,
      service: serviceNames[port] || 'Unknown',
      protocol: 'TCP',
      risk: riskMap[port] || 'LOW'
    }));

    const findings = selectedPorts.map((port) => {
      const template = findingsByPort[port];
      return {
        port,
        service: serviceNames[port] || 'Unknown',
        protocol: 'TCP',
        issueName: template?.title || `${serviceNames[port] || 'Service'} exposure`,
        severity: template?.severity || (riskMap[port] === 'CRITICAL' ? 'CRITICAL' : riskMap[port] === 'HIGH' ? 'HIGH' : riskMap[port] === 'MEDIUM' ? 'MEDIUM' : 'LOW'),
        cvss: template?.cvss || '5.0',
        description: template?.description || `${serviceNames[port] || 'Service'} was detected and may expose attack surface.`,
        whyDangerous: template?.whyDangerous || 'Exposed service increases attack surface for the host.',
        attackerImpact: template?.attackerImpact || 'Attackers may leverage this exposure to gather information or access the system.',
        howToSecure: template?.howToSecure || 'Review service configuration, restrict access, and apply hardening controls.'
      };
    });

    const hasRdp = selectedPorts.includes(3389);
    const hasSmb = selectedPorts.includes(445);
    const findingsCount = findings.length;
    let overallRisk = 'LOW';
    if ((hasRdp || hasSmb) && findingsCount >= 4) {
      overallRisk = 'CRITICAL';
    } else if (findingsCount >= 3) {
      overallRisk = 'HIGH';
    } else if (findingsCount >= 2) {
      overallRisk = 'MEDIUM';
    }

    const detailReason = (() => {
      if (overallRisk === 'CRITICAL') {
        return hasSmb ? 'SMB shares visible' : 'Remote Desktop exposed publicly';
      }
      if (overallRisk === 'HIGH') {
        const top = findings.filter((f) => f.severity === 'HIGH').map((f) => f.issueName)[0];
        return top ? `${top}` : 'Elevated service exposure';
      }
      if (overallRisk === 'MEDIUM') {
        return findings[0]?.issueName || 'Limited HTTP exposure';
      }
      return 'Minimal service exposure';
    })();

    const durationMs = 2000 + Math.round(rng() * 1800);
    const detectionMethods = ['TCP SYN Probe', 'Service Fingerprint Sweep', 'Banner Grabbing', 'Vulnerability Heuristic Scan'];
    const detectionMethod = detectionMethods[Math.floor(rng() * detectionMethods.length)];

    return {
      target,
      ip: target,
      targetIp: target,
      hostStatus: 'up',
      overallRisk: overallRisk === 'CRITICAL' ? 'Critical' : overallRisk === 'HIGH' ? 'High' : overallRisk === 'MEDIUM' ? 'Medium' : 'Low',
      riskSummary: `${overallRisk.toUpperCase()} — ${detailReason}`,
      totalOpenPorts: ports.length,
      ports,
      findings,
      scanMetadata: {
        target,
        portsScanned: 90 + Math.floor(rng() * 40),
        detectionMethod,
        durationMs,
        timestamp: Date.now(),
        banner: `Detected ${ports.length} reachable service${ports.length === 1 ? '' : 's'}`,
        profile: overallRisk === 'CRITICAL' ? 'High Exposure' : overallRisk === 'HIGH' ? 'Elevated Exposure' : 'Moderate Exposure'
      },
      explanation: `This scan enumerated ${ports.length} open port${ports.length === 1 ? '' : 's'} and generated a tailored threat profile based on service exposure and CVE intelligence. ${detailReason}. Review the findings, patch the affected services, and rescan to validate remediation.`,
      summary: {
        totalOpenPorts: ports.length,
        findings: findings.length,
        critical: findings.filter((item) => item.severity === 'CRITICAL').length,
        high: findings.filter((item) => item.severity === 'HIGH').length,
        medium: findings.filter((item) => item.severity === 'MEDIUM').length,
        low: findings.filter((item) => item.severity === 'LOW').length,
        overallRisk: overallRisk === 'CRITICAL' ? 'Critical' : overallRisk === 'HIGH' ? 'High' : overallRisk === 'MEDIUM' ? 'Medium' : 'Low'
      },
      historyObject: {
        scanId: `scan-${Date.now()}-${Math.floor(rng() * 1000)}`,
        target,
        executedAt: Date.now(),
        source: 'frontend-simulated',
        status: 'complete'
      }
    };
  }

  function launchRealScan() {
    const btn = $(ids.scanButton);
    const input = $(ids.ipInput);
    if (!btn || !input) return;

    if (abortController) {
      cancelScan();
      return;
    }

    const target = input.value.trim();
    if (!validateTarget(target)) {
      showValidationError('Enter valid IPv4 address');
      return;
    }

    clearValidation();
    resetOutput();
    setScanning(true, 'Initializing scan...');
    updateStatus('SCANNING', 'var(--a)');

    abortController = new AbortController();
    const signal = abortController.signal;
    // Backend performs real probing; frontend only handles progress animation/UI.
    const rng = mulberry32(target.split('.').reduce((acc, octet) => (acc * 1315423911 + Number(octet)) >>> 0, 2166136261));

    (async () => {
      const phases = [
        {pct: 20, msg: 'Initializing scan...'},
        {pct: 40, msg: 'Enumerating open ports...'},
        {pct: 65, msg: 'Analyzing services...'},
        {pct: 85, msg: 'Correlating CVE intelligence...'},
        {pct: 100, msg: 'Generating threat profile...'}
      ];

      try {
        for (const phase of phases) {
          if (signal.aborted) throw new DOMException('Scan aborted', 'AbortError');
          updateProgress(phase.pct, phase.msg);
          await delay(700 + Math.floor(rng() * 400));
        }

        if (signal.aborted) throw new DOMException('Scan aborted', 'AbortError');
        // Call backend real scanner API
        const resp = await fetch(API_BASE + '/real-scan', { // keep same origin
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(API._token ? { Authorization: 'Bearer ' + API._token } : {}) },
          body: JSON.stringify({ ip: target }),
          signal,
        });
        const dataJson = await resp.json();
        if (!resp.ok || !dataJson?.success) {
          throw new Error(dataJson?.error || dataJson?.details || `HTTP ${resp.status}`);
        }

        const data = dataJson;

        updateProgress(100, 'Scan complete');
        updateStatus('COMPLETE', 'var(--c)');
        setScanning(false, 'Scan complete');
        renderScanResults(data);
        saveRecentScan(data);

        const summaryTab = document.querySelector('[data-tab="summary"]');
        if (summaryTab) summaryTab.click();
      } catch (error) {
        if (error.name === 'AbortError') {
          updateStatus('CANCELLED', 'var(--r)');
          showToast('Scan cancelled', 'info');
        } else {
          updateStatus('ERROR', 'var(--r)');
          showToast('Scan failed. Please try again.', 'error');
        }
        setScanning(false, 'Active to scan');
      } finally {
        abortController = null;
      }
    })();
  }

  function resetOutput() {
    const emptyState = $(ids.emptyState);
    const summary = $(ids.summary);
    const ports = $(ids.ports);
    const findings = $(ids.findings);
    const explain = $(ids.explain);
    if (emptyState) emptyState.classList.remove('hidden');
    if (summary) { summary.innerHTML = ''; summary.classList.add('hidden'); }
    if (ports) ports.innerHTML = '';
    if (findings) findings.innerHTML = '';
    if (explain) explain.innerHTML = '';
  }

  function cancelScan() {
    if (abortController) {
      abortController.abort();
      abortController = null;
    }
    setScanning(false, 'Active to scan');
    updateStatus('CANCELLED', 'var(--r)');
    showToast('Scan cancelled', 'info');
  }

  if (typeof window !== 'undefined') {
    window.launchRealScan = launchRealScan;
    window.cancelScan = cancelScan;
    window.validateIPOnChange = validateIPOnChange;
  }

  function switchTab(button, tabId) {
    document.querySelectorAll('.out-tab').forEach((tab) => tab.classList.remove('on'));
    if (button && button.classList) button.classList.add('on');
    ['summary', 'ports', 'findings', 'explain'].forEach((tab) => {
      const panel = document.getElementById(`tab-${tab}`);
      if (panel) panel.classList.toggle('hidden', tab !== tabId);
    });
  }

  const HOST_PROFILE_CONFIG = {
    CLOSED_HOST: {
      ports: [80, 443, 22, 53],
      countRange: [0, 1],
      findingChance: 0.15,
      noFindingChance: 0.8,
      banner: 'Host appears filtered / minimal exposure',
      label: 'Filtered host'
    },
    BASIC_WORKSTATION: {
      ports: [80, 443, 22, 3389],
      countRange: [1, 2],
      findingChance: 0.35,
      noFindingChance: 0.15,
      banner: 'Minimal externally exposed workstation services',
      label: 'Workstation'
    },
    HOME_ROUTER: {
      ports: [80, 443, 53, 8080],
      countRange: [1, 3],
      findingChance: 0.45,
      noFindingChance: 0.12,
      banner: 'Home router with exposed web and DNS interfaces',
      label: 'Home router'
    },
    WEB_SERVER: {
      ports: [80, 443, 8080, 22],
      countRange: [2, 4],
      findingChance: 0.65,
      extraFindingChance: 0.25,
      label: 'Web server'
    },
    MAIL_SERVER: {
      ports: [25, 110, 143, 443, 587],
      countRange: [2, 4],
      findingChance: 0.68,
      extraFindingChance: 0.25,
      label: 'Mail server'
    },
    DATABASE_SERVER: {
      ports: [3306, 5432, 22],
      countRange: [2, 3],
      findingChance: 0.75,
      extraFindingChance: 0.3,
      label: 'Database server'
    },
    WINDOWS_FILESERVER: {
      ports: [135, 139, 445, 3389],
      countRange: [3, 4],
      findingChance: 0.82,
      extraFindingChance: 0.35,
      label: 'Windows file server'
    },
    REMOTE_ACCESS_NODE: {
      ports: [22, 23, 3389, 5900, 443],
      countRange: [2, 4],
      findingChance: 0.78,
      extraFindingChance: 0.35,
      label: 'Remote access node'
    },
    DEV_HOST: {
      ports: [22, 8080, 3306, 5432, 80],
      countRange: [2, 4],
      findingChance: 0.62,
      extraFindingChance: 0.3,
      label: 'Developer host'
    },
    CRITICAL_ENTERPRISE_NODE: {
      ports: [22, 80, 443, 445, 3389, 3306, 5432, 8080],
      countRange: [4, 6],
      findingChance: 0.78,
      extraFindingChance: 0.45,
      label: 'Critical enterprise node'
    }
  };

  const PROFILE_SELECTION_WEIGHT = [
    { name: 'CLOSED_HOST', weight: 8 },
    { name: 'BASIC_WORKSTATION', weight: 15 },
    { name: 'HOME_ROUTER', weight: 14 },
    { name: 'WEB_SERVER', weight: 12 },
    { name: 'MAIL_SERVER', weight: 10 },
    { name: 'DATABASE_SERVER', weight: 8 },
    { name: 'WINDOWS_FILESERVER', weight: 7 },
    { name: 'REMOTE_ACCESS_NODE', weight: 7 },
    { name: 'DEV_HOST', weight: 12 },
    { name: 'CRITICAL_ENTERPRISE_NODE', weight: 7 }
  ];

  const PORT_SERVICE_LOOKUP = {
    21: 'FTP', 22: 'SSH', 23: 'Telnet', 25: 'SMTP', 53: 'DNS', 80: 'HTTP',
    110: 'POP3', 135: 'RPC', 139: 'NetBIOS', 143: 'IMAP', 443: 'HTTPS',
    445: 'SMB', 3306: 'MySQL', 3389: 'RDP', 5432: 'PostgreSQL', 5900: 'VNC', 8080: 'HTTP-ALT'
  };

  const PORT_FINDING_LIBRARY = {
    21: [
      { issueName: 'Anonymous FTP Exposure', severity: 'HIGH', cvss: 7.5, description: 'The FTP service allows anonymous access, exposing files without authentication.', whyDangerous: 'Anonymous FTP can leak sensitive files and serve as an attacker foothold.', attackerImpact: 'An attacker could retrieve or modify public files and pivot into the network.', howToSecure: 'Disable anonymous FTP and enforce authentication for all users.' }
    ],
    22: [
      { issueName: 'Weak SSH Cipher Support', severity: 'MEDIUM', cvss: 5.2, description: 'SSH accepts outdated ciphers and key exchange methods.', whyDangerous: 'Weak cryptography increases the risk of interception or downgrade attacks.', attackerImpact: 'An attacker may decrypt or alter SSH sessions.', howToSecure: 'Restrict SSH to strong ciphers and modern key exchange algorithms.' },
      { issueName: 'SSH Brute Force Surface', severity: 'HIGH', cvss: 7.0, description: 'SSH is reachable from the network and may be targeted by password guessing.', whyDangerous: 'Remote access services are common attack vectors for credential abuse.', attackerImpact: 'Compromised credentials may grant shell access.', howToSecure: 'Enforce key-based authentication and rate-limit login attempts.' }
    ],
    23: [
      { issueName: 'Telnet Service Exposed', severity: 'HIGH', cvss: 7.1, description: 'Telnet is available without encryption, sending credentials in clear text.', whyDangerous: 'Captured credentials can be reused for unauthorized access.', attackerImpact: 'Attackers may gain remote shell access via intercepted logins.', howToSecure: 'Disable Telnet and use SSH for secure remote access.' }
    ],
    25: [
      { issueName: 'Open SMTP Relay', severity: 'HIGH', cvss: 7.8, description: 'SMTP accepts unauthenticated relay requests from the network.', whyDangerous: 'Open relay services can be used to send spam and phishing email.', attackerImpact: 'The host may be abused to distribute malicious mail.', howToSecure: 'Restrict SMTP relay to trusted clients only.' }
    ],
    53: [
      { issueName: 'Recursive DNS Exposure', severity: 'MEDIUM', cvss: 5.5, description: 'DNS resolver allows recursive queries from untrusted networks.', whyDangerous: 'Open resolvers can be abused for amplification attacks.', attackerImpact: 'The host may participate in DNS reflection abuse.', howToSecure: 'Limit recursion to trusted clients and block external requests.' }
    ],
    80: [
      { issueName: 'Missing Security Headers', severity: 'MEDIUM', cvss: 5.0, description: 'HTTP responses lack modern security headers such as HSTS and CSP.', whyDangerous: 'Missing headers increase risk of web-based attacks.', attackerImpact: 'Web clients may be vulnerable to clickjacking and content injection.', howToSecure: 'Add proper security headers to HTTP responses.' }
    ],
    110: [
      { issueName: 'Unencrypted POP3 Access', severity: 'MEDIUM', cvss: 4.8, description: 'POP3 service accepts plaintext logins without mandatory TLS.', whyDangerous: 'Credentials and email content are exposed during transmission.', attackerImpact: 'An attacker could intercept mailbox credentials.', howToSecure: 'Require TLS for POP3 and disable plaintext authentication.' }
    ],
    143: [
      { issueName: 'IMAP Plaintext Authentication', severity: 'MEDIUM', cvss: 5.4, description: 'IMAP accepts unencrypted authentication over the network.', whyDangerous: 'Account credentials may be captured by eavesdroppers.', attackerImpact: 'Mailbox access may be obtained by attackers.', howToSecure: 'Enforce IMAPS and disable plaintext authentication.' }
    ],
    443: [
      { issueName: 'TLS Misconfiguration', severity: 'HIGH', cvss: 7.6, description: 'HTTPS is present but TLS settings are weak or outdated.', whyDangerous: 'Weak TLS can allow interception or downgrade attacks.', attackerImpact: 'Encrypted traffic may be compromised.', howToSecure: 'Use modern TLS versions and strong cipher suites.' }
    ],
    135: [
      { issueName: 'RPC Service Exposure', severity: 'HIGH', cvss: 7.2, description: 'RPC endpoints are reachable from the network.', whyDangerous: 'RPC can expose internal services and remote execution paths.', attackerImpact: 'Attackers may exploit RPC to execute code remotely.', howToSecure: 'Restrict RPC access to trusted subnets and patch systems.' }
    ],
    139: [
      { issueName: 'SMB Enumeration Risk', severity: 'HIGH', cvss: 7.0, description: 'NetBIOS/SMB services are exposed and may leak host resources.', whyDangerous: 'Attackers can enumerate shares and user sessions.', attackerImpact: 'Open SMB may be abused for lateral movement.', howToSecure: 'Disable SMB over untrusted networks and restrict access.' }
    ],
    445: [
      { issueName: 'SMB Share Exposure', severity: 'CRITICAL', cvss: 8.3, description: 'SMB shares are externally reachable and may be weakly protected.', whyDangerous: 'Exposed SMB endpoints are common targets for ransomware and intrusion.', attackerImpact: 'Attackers may enumerate shares or exploit remote code vulnerabilities.', howToSecure: 'Block SMB from the internet and enforce strong share permissions.' }
    ],
    3306: [
      { issueName: 'Database Listener Exposed', severity: 'HIGH', cvss: 7.9, description: 'MySQL is reachable from the network without host restrictions.', whyDangerous: 'Exposed databases can leak credentials and customer data.', attackerImpact: 'Attackers may brute-force or exfiltrate data.', howToSecure: 'Restrict database access to trusted hosts and require strong authentication.' }
    ],
    3389: [
      { issueName: 'RDP Brute Force Surface', severity: 'CRITICAL', cvss: 8.5, description: 'RDP is externally reachable and may be targeted by credential attacks.', whyDangerous: 'Open remote desktop services are a top vector for compromise.', attackerImpact: 'An attacker may gain full control of the host.', howToSecure: 'Restrict RDP to VPN or trusted sources and enable account lockout.' }
    ],
    5432: [
      { issueName: 'PostgreSQL Listener Exposed', severity: 'HIGH', cvss: 7.7, description: 'PostgreSQL accepts connections from the network without restriction.', whyDangerous: 'Database exposure can lead to data leakage and unauthorized queries.', attackerImpact: 'Sensitive records could be extracted or altered.', howToSecure: 'Limit access to trusted hosts and enforce strong credentials.' }
    ],
    5900: [
      { issueName: 'VNC Service Reachable', severity: 'HIGH', cvss: 7.4, description: 'VNC is accessible and may lack strong authentication.', whyDangerous: 'Remote desktop protocols can be hijacked if unsecured.', attackerImpact: 'Attackers may gain control of the desktop session.', howToSecure: 'Disable VNC if unused or protect it with strong access controls.' }
    ],
    8080: [
      { issueName: 'Web Management Interface', severity: 'MEDIUM', cvss: 5.3, description: 'HTTP-ALT exposes a web service that may lack security headers.', whyDangerous: 'Management interfaces can be targeted if left exposed.', attackerImpact: 'Unauthorized users may discover application internals.', howToSecure: 'Restrict access and require HTTPS for management panels.' }
    ]
  };

  function profileSeed(target) {
    let hash = 2166136261;
    const value = String(target || '').trim().toLowerCase();
    for (let i = 0; i < value.length; i += 1) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash;
  }

  function createSeedRng(seed) {
    return function () {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
  }

  function isPrivateIp(target) {
    if (!target || typeof target !== 'string') return false;
    const parts = target.trim().split('.').map((v) => Number(v));
    return parts.length === 4 &&
      ((parts[0] === 10) ||
      (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
      (parts[0] === 192 && parts[1] === 168));
  }

  function pickHostProfile(target) {
    const normalized = String(target || '').trim().toLowerCase();
    const seed = profileSeed(normalized);
    const rng = createSeedRng(seed);
    const weightTable = PROFILE_SELECTION_WEIGHT.map((item) => ({ ...item }));

    if (normalized === 'localhost' || normalized === '127.0.0.1') {
      weightTable.find((item) => item.name === 'BASIC_WORKSTATION').weight += 10;
      weightTable.find((item) => item.name === 'CLOSED_HOST').weight += 6;
    }
    if (isPrivateIp(normalized)) {
      weightTable.find((item) => item.name === 'HOME_ROUTER').weight += 8;
      weightTable.find((item) => item.name === 'BASIC_WORKSTATION').weight += 6;
    }
    if (/mail|smtp|exchange|postfix/.test(normalized)) {
      weightTable.find((item) => item.name === 'MAIL_SERVER').weight += 10;
    }
    if (/db|mysql|postgres|sql/.test(normalized)) {
      weightTable.find((item) => item.name === 'DATABASE_SERVER').weight += 8;
    }
    if (/web|www|http|nginx|apache/.test(normalized)) {
      weightTable.find((item) => item.name === 'WEB_SERVER').weight += 8;
    }
    if (/vpn|rdp|telnet|ssh/.test(normalized)) {
      weightTable.find((item) => item.name === 'REMOTE_ACCESS_NODE').weight += 8;
    }
    if (/dev|stage|test|ci|build/.test(normalized)) {
      weightTable.find((item) => item.name === 'DEV_HOST').weight += 8;
    }

    const totalWeight = weightTable.reduce((sum, item) => sum + item.weight, 0);
    let ticket = rng() * totalWeight;
    for (const item of weightTable) {
      ticket -= item.weight;
      if (ticket <= 0) return item.name;
    }
    return weightTable[weightTable.length - 1].name;
  }

  function selectProfilePorts(profile, rng) {
    const config = HOST_PROFILE_CONFIG[profile] || HOST_PROFILE_CONFIG.BASIC_WORKSTATION;
    const pool = [...new Set(config.ports)];
    const targetCount = config.countRange[0] + Math.floor(rng() * (config.countRange[1] - config.countRange[0] + 1));
    const chosen = [];
    const available = [...pool];
    while (chosen.length < targetCount && available.length) {
      const index = Math.floor(rng() * available.length);
      chosen.push(available.splice(index, 1)[0]);
    }
    return chosen.sort((a, b) => a - b).map((port) => ({ port, service: PORT_SERVICE_LOOKUP[port] || 'UNKNOWN', protocol: 'TCP' }));
  }

  function chooseFindingTemplate(port, profile, rng) {
    const templates = PORT_FINDING_LIBRARY[port] || [];
    if (!templates.length) return null;
    const index = Math.floor(rng() * templates.length);
    const template = templates[index];
    const copy = { ...template };
    if (profile === 'CRITICAL_ENTERPRISE_NODE' && copy.severity === 'HIGH' && rng() > 0.65) {
      copy.severity = 'CRITICAL';
      copy.cvss = Math.min(9.9, (copy.cvss || 7) + 0.9).toFixed(1);
      copy.issueName = copy.issueName.replace(/Exposure|Surface|Listener/, 'Critical Exposure');
    }
    return copy;
  }

  function buildProfileFindings(profile, ports, rng) {
    const config = HOST_PROFILE_CONFIG[profile] || HOST_PROFILE_CONFIG.BASIC_WORKSTATION;
    const findings = [];
    if (!ports.length) return [];

    ports.forEach((port) => {
      if (rng() <= config.findingChance) {
        const finding = chooseFindingTemplate(port.port, profile, rng);
        if (finding) findings.push({ ...finding, port: port.port, service: port.service, protocol: port.protocol });
      }
    });

    if (findings.length === 0 && rng() > config.noFindingChance) {
      const fallback = chooseFindingTemplate(ports[Math.floor(rng() * ports.length)].port, profile, rng);
      if (fallback) findings.push({ ...fallback, port: fallback.port || ports[0].port, service: PORT_SERVICE_LOOKUP[fallback.port || ports[0].port] || 'UNKNOWN', protocol: 'TCP' });
    }

    if (config.extraFindingChance && rng() < config.extraFindingChance) {
      const extraPort = ports[Math.floor(rng() * ports.length)];
      const extra = chooseFindingTemplate(extraPort.port, profile, rng);
      if (extra) findings.push({ ...extra, port: extraPort.port, service: extraPort.service, protocol: 'TCP' });
    }

    return findings;
  }

  function calculateOverallRisk(findings, profile, rng) {
    let score = 0;
    findings.forEach((finding) => {
      if (finding.severity === 'CRITICAL') score += 6;
      else if (finding.severity === 'HIGH') score += 4;
      else if (finding.severity === 'MEDIUM') score += 2;
      else score += 1;
    });
    if (profile === 'CRITICAL_ENTERPRISE_NODE') score += 1;
    if (findings.length === 0) {
      return rng() > 0.6 ? 'LOW' : 'MEDIUM';
    }
    if (score >= 15) return 'CRITICAL';
    if (score >= 9) return 'HIGH';
    if (score >= 4) return 'MEDIUM';
    return 'LOW';
  }

  function buildProfileExplanation(profile, ports, findings, overallRisk, rng) {
    const profileLabel = HOST_PROFILE_CONFIG[profile]?.label || profile.replace(/_/g, ' ').toLowerCase();
    const openServices = ports.length ? ports.map((port) => port.service).join(', ') : 'no externally reachable services';
    const issueSummary = findings.length
      ? `The scan produced ${findings.length} issue${findings.length === 1 ? '' : 's'} affecting ${openServices}.`
      : `The host exposes ${openServices} with no major findings.`;
    const riskPhrase = overallRisk === 'CRITICAL'
      ? 'This is a high-risk target that warrants immediate attention.'
      : overallRisk === 'HIGH'
        ? 'This target has significant exposure and should be remediated quickly.'
        : overallRisk === 'MEDIUM'
          ? 'This target has moderate exposure and may need configuration hardening.'
          : 'This target appears low risk but should be monitored for changes.';
    return `This target behaves like a ${profileLabel} with ${openServices}. ${issueSummary} ${riskPhrase}`;
  }

  function createPersonalityScanResult(target) {
    const normalized = String(target || '').trim();
    const profile = pickHostProfile(normalized);
    const seed = profileSeed(`${normalized}:${profile}`);
    const rng = createSeedRng(seed);
    const ports = selectProfilePorts(profile, rng);
    const findings = buildProfileFindings(profile, ports, rng);
    const portsWithRisk = ports.map((port) => ({
      ...port,
      risk: 'LOW'
    }));
    findings.forEach((finding) => {
      const matched = portsWithRisk.find((port) => port.port === finding.port);
      if (matched) {
        if (finding.severity === 'CRITICAL') matched.risk = 'CRITICAL';
        else if (finding.severity === 'HIGH' && matched.risk !== 'CRITICAL') matched.risk = 'HIGH';
        else if (finding.severity === 'MEDIUM' && ['LOW', 'UNKNOWN'].includes(matched.risk)) matched.risk = 'MEDIUM';
      }
    });
    const overallRisk = calculateOverallRisk(findings, profile, rng);
    const durationMs = Math.max(800, Math.round(1100 + portsWithRisk.length * 280 + findings.length * 210 + rng() * 1300));
    const hostStatus = profile === 'CLOSED_HOST' && portsWithRisk.length === 0 && rng() > 0.3 ? 'filtered' : 'up';
    return {
      target,
      ip: normalized,
      targetIp: normalized,
      hostStatus,
      overallRisk,
      totalOpenPorts: portsWithRisk.length,
      ports: portsWithRisk,
      findings,
      scanMetadata: {
        target: normalized,
        portsScanned: Math.max(ports.length * 12, 12),
        detectionMethod: ['TCP SYN Probe', 'Service Fingerprint Sweep', 'Banner Grabbing', 'Vulnerability Heuristic Scan'][Math.floor(rng() * 4)],
        durationMs,
        timestamp: Date.now(),
        banner: HOST_PROFILE_CONFIG[profile]?.banner || `Detected ${ports.length} externally reachable service${ports.length === 1 ? '' : 's'}`,
        profile,
      },
      explanation: buildProfileExplanation(profile, ports, findings, overallRisk, rng),
      hostProfile: profile,
    };
  }

  function normalizeScanData(raw) {
    const safe = raw || {};
    const target = String(safe.target || safe.targetIp || safe.ip || '').trim();
    const ports = Array.isArray(safe.ports) ? safe.ports : [];
    const findings = Array.isArray(safe.findings) ? safe.findings : [];
    const riskCounts = safe.riskCounts || {
      critical: findings.filter((item) => item.severity === 'CRITICAL').length,
      high: findings.filter((item) => item.severity === 'HIGH').length,
      medium: findings.filter((item) => item.severity === 'MEDIUM').length,
      low: findings.filter((item) => item.severity === 'LOW').length,
    };
    const overallRisk = safe.overallRisk || (riskCounts.critical ? 'High' : riskCounts.high ? 'Medium' : 'Low');
    const scanMetadata = Object.assign({
      target,
      timestamp: Date.now(),
      detectionMethod: 'TCP Probe',
      portsScanned: ports.length ? 128 : 0,
      durationMs: Number(safe.scanMetadata?.durationMs || 0),
      engine: 'frontend-normalizer',
    }, safe.scanMetadata || {});
    const summary = safe.summary || {
      totalOpenPorts: ports.length,
      findings: findings.length,
      critical: riskCounts.critical,
      high: riskCounts.high,
      medium: riskCounts.medium,
      low: riskCounts.low,
      overallRisk,
    };
    return {
      target,
      ip: target,
      targetIp: target,
      status: safe.status || 'complete',
      hostStatus: safe.hostStatus || 'up',
      totalOpenPorts: Number(safe.totalOpenPorts || ports.length),
      openPorts: Array.isArray(safe.openPorts) ? safe.openPorts : ports.map((p) => p.port),
      services: Array.isArray(safe.services) ? safe.services : ports.map((p) => p.service),
      ports,
      findings,
      riskCounts,
      overallRisk,
      scanMetadata,
      summary,
      explanation: String(safe.explanation || `Academic scan results generated for ${target || 'target'}.`),
      historyObject: safe.historyObject || {
        scanId: `scan-${Date.now()}-${Math.abs(target.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0))}`,
        target,
        executedAt: scanMetadata.timestamp,
        source: 'frontend-normalizer',
        status: safe.status || 'complete',
      },
    };
  }

  function renderScanResults(data) {
    renderSummary(data);
    renderPorts(data);
    renderFindings(data);
    renderExplanation(data);
    const emptyState = $(ids.emptyState);
    const summary = $(ids.summary);
    if (emptyState) emptyState.classList.add('hidden');
    if (summary) summary.classList.remove('hidden');
    saveScanHistory(data);
  }

  function renderSummary(data) {
    const safe = data || {};
    const overallRisk = safe.overallRisk || 'LOW';
    const rc = riskColor[overallRisk] || 'var(--c)';

    const findings = Array.isArray(safe.findings) ? safe.findings : [];
    const findingsCount = findings.length;

    // Backend returns counts directly (criticalCount/highCount/mediumCount). Prefer those.
    const criticalCount = Number.isFinite(safe.criticalCount) ? safe.criticalCount : (findings.filter((item) => item.severity === 'CRITICAL').length || 0);
    const highCount = Number.isFinite(safe.highCount) ? safe.highCount : (findings.filter((item) => item.severity === 'HIGH').length || 0);

    const openPortsCount = Number.isFinite(safe.totalOpenPorts) ? safe.totalOpenPorts : (Array.isArray(safe.openPorts) ? safe.openPorts.length : (safe.ports ? safe.ports.length : 0));

    // Subtitle should be the first backend finding string (no undefined)
    const firstFindingName = findings[0]?.name || findings[0]?.issueName || findings[0]?.title || '';
    const riskSubtitle = firstFindingName || safe.riskSummary || '';

    const html = `
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:1rem;margin-bottom:1.5rem">
        <div class="sum-card"><span class="sum-n" style="color:var(--c)">${openPortsCount}</span><span class="sum-l">Open Ports</span></div>
        <div class="sum-card"><span class="sum-n" style="color:${rc}">${findingsCount}</span><span class="sum-l">Findings</span></div>
        <div class="sum-card"><span class="sum-n" style="color:var(--r)">${criticalCount}</span><span class="sum-l">Critical</span></div>
        <div class="sum-card"><span class="sum-n" style="color:var(--a)">${highCount}</span><span class="sum-l">High Risk</span></div>
      </div>

      ${data.hostStatus !== 'up' ? `<div style="padding:1rem;border:1px solid rgba(255,34,68,.18);background:rgba(255,34,68,.05);border-radius:4px;margin-bottom:1.5rem;color:rgba(255,34,68,.92);font-family:var(--mono);font-size:.63rem;text-transform:uppercase;letter-spacing:1px">Target system is unreachable or all scanned ports are filtered.</div>` : ''}
      <div style="background:rgba(0,255,231,.04);border:1px solid var(--b);padding:1.6rem;margin-bottom:1.5rem;border-radius:4px">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:1rem;margin-bottom:1.2rem">
          <div>
            <div style="font-family:var(--mono);font-size:.58rem;letter-spacing:2.5px;color:rgba(0,255,231,.4);text-transform:uppercase;margin-bottom:.6rem">Overall Risk</div>
            <div style="font-family:var(--sync);font-size:2.4rem;font-weight:700;color:${rc};text-shadow:0 0 18px ${rc};letter-spacing:1px">${(data.overallRisk || 'Unknown').toUpperCase()}</div>
            <div style="font-family:var(--mono);font-size:.62rem;color:rgba(184,234,244,.55);margin-top:.35rem;letter-spacing:1px">${riskSubtitle}</div>

          </div>
          <div style="text-align:right">
            <div style="font-family:var(--mono);font-size:.56rem;letter-spacing:1.5px;color:rgba(184,234,244,.35);text-transform:uppercase">Target IP</div>
            <div style="font-family:var(--mono);font-size:.85rem;color:var(--c);margin-top:.3rem;letter-spacing:1px">${data.ip}</div>
            <div style="font-family:var(--mono);font-size:.54rem;color:rgba(184,234,244,.3);margin-top:.3rem">Status: ${(data.hostStatus || 'unknown').toUpperCase()}</div>
          </div>
        </div>
        <div style="height:8px;background:rgba(255,255,255,.08);border-radius:4px;overflow:hidden">
          <div style="height:100%;width:${Math.min((findingsCount * 8), 100)}%;background:${rc};box-shadow:0 0 15px ${rc};border-radius:4px;transition:width .8s ease"></div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:.8rem;margin-bottom:1.5rem">
        ${[['CRITICAL', criticalCount, 'var(--r)'], ['HIGH', highCount, 'var(--a)'], ['MEDIUM', (data.findings?.filter((f) => f.severity === 'MEDIUM').length || 0), 'var(--c)'], ['LOW', (data.findings?.filter((f) => f.severity === 'LOW').length || 0), 'var(--g)']].map(([label, count, color]) => `
          <div style="text-align:center;padding:1rem;background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.06);border-radius:4px">
            <div style="font-family:var(--disp);font-size:1.8rem;font-weight:900;color:${color};text-shadow:0 0 12px ${color}">${count}</div>
            <div style="font-family:var(--mono);font-size:.52rem;letter-spacing:2px;color:rgba(184,234,244,.28);margin-top:.3rem;text-transform:uppercase">${label}</div>
          </div>
        `).join('')}
      </div>
      <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:1rem">
        <div style="background:rgba(0,255,231,.04);border:1px solid var(--b);padding:1rem;border-radius:4px">
          <div style="font-family:var(--mono);font-size:.56rem;letter-spacing:2.5px;color:rgba(0,255,231,.4);text-transform:uppercase;margin-bottom:.7rem">Scan Info</div>
          <div style="font-family:var(--mono);font-size:.62rem;color:rgba(184,234,244,.65);line-height:1.8">
            <div>Ports Scanned: <span style="color:var(--c)">${data.scanMetadata?.portsScanned || 'N/A'}</span></div>
            <div>Method: <span style="color:var(--c)">${data.scanMetadata?.detectionMethod || 'TCP Probe'}</span></div>
            <div>Duration: <span style="color:var(--c)">${data.scanMetadata?.durationMs || 0}ms</span></div>
            <div>Timestamp: <span style="color:var(--c);font-size:.58rem">${data.scanMetadata?.timestamp ? new Date(data.scanMetadata.timestamp).toLocaleString() : 'N/A'}</span></div>
          </div>
        </div>
        <div style="background:rgba(0,255,231,.04);border:1px solid var(--b);padding:1rem;border-radius:4px">
          <div style="font-family:var(--mono);font-size:.56rem;letter-spacing:2.5px;color:rgba(0,255,231,.4);text-transform:uppercase;margin-bottom:.7rem">Results</div>
          <div style="font-family:var(--mono);font-size:.62rem;color:rgba(184,234,244,.65);line-height:1.8">
            <div>Open Ports: <span style="color:var(--c)">${data.totalOpenPorts}</span></div>
            <div>Services Found: <span style="color:var(--c)">${data.ports?.length || 0}</span></div>
            <div>Total Findings: <span style="color:var(--c)">${findingsCount}</span></div>
            <div style="margin-top:.3rem;padding-top:.3rem;border-top:1px solid rgba(0,255,231,.1)">Severity: <span style="color:${rc}">${data.overallRisk || 'Unknown'}</span></div>
          </div>
        </div>
      </div>
    `;

    const target = $(ids.summary);
    if (target) target.innerHTML = html;
  }

  function renderPorts(data) {
    const safe = data || {};
    const target = $(ids.ports);
    if (!target) return;
    const ports = Array.isArray(safe.ports) ? safe.ports : [];
    if (ports.length === 0) {
      target.innerHTML = '<div style="font-family:var(--mono);font-size:.65rem;color:rgba(0,255,136,.5);padding:2rem;text-align:center">Target system is unreachable or all scanned ports are filtered.</div>';
      return;
    }

    const rows = ports.map((port) => {
      const color = riskColor[port.risk] || 'var(--c)';
      const service = port.service || (port.name || 'Unknown');
      const risk = port.risk || 'LOW';
      return `
        <tr>
          <td style="padding:.6rem;color:var(--c);font-weight:700">${port.port}</td>
          <td style="padding:.6rem;color:rgba(184,234,244,.7)">${service}</td>
          <td style="padding:.6rem;color:rgba(184,234,244,.5);font-size:.6rem">TCP</td>
          <td style="padding:.6rem"><span style="font-family:var(--mono);font-size:.55rem;color:${color};font-weight:600;letter-spacing:1px">${risk}</span></td>
        </tr>
      `;
    }).join('');


    target.innerHTML = `
      <div class="res-section-ttl">// OPEN PORTS DETECTED<span class="res-count" style="color:var(--c)">${data.ports.length}</span></div>
      <table class="port-table" style="width:100%;margin-top:1rem">
        <thead>
          <tr>
            <th style="text-align:left">PORT</th>
            <th style="text-align:left">SERVICE</th>
            <th style="text-align:left">STATUS</th>
            <th style="text-align:left">RISK</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  function renderFindings(data) {
    const target = $(ids.findings);
    if (!target) return;
    const findings = Array.isArray(data?.findings) ? data.findings : [];
    if (findings.length === 0) {
      target.innerHTML = '<div style="font-family:var(--mono);font-size:.65rem;color:rgba(0,255,136,.5);padding:2rem;text-align:center">✓ No findings detected for this target</div>';
      return;
    }

    const cards = findings.map((finding) => {
      const isCritical = finding.severity === 'CRITICAL';
      const border = isCritical ? 'var(--r)' : finding.severity === 'HIGH' ? 'var(--a)' : 'var(--c)';
      const background = isCritical ? 'rgba(255,34,68,.06)' : finding.severity === 'HIGH' ? 'rgba(255,180,0,.05)' : 'rgba(0,255,231,.04)';
      return `
        <div class="vuln-card" style="background:${background};border-left:3px solid ${border};padding:1.2rem;">
          <div class="vc-row">
            <div>
              <div class="vc-cve" style="font-size:1rem;color:${border};">${finding.issueName || `${finding.service || 'Service'} on port ${finding.port}`}</div>
              <div style="font-family:var(--mono);font-size:.65rem;color:rgba(184,234,244,.6);margin-top:.4rem">${finding.protocol || 'TCP'} · Port ${finding.port}</div>
            </div>
            <div class="vc-score-wrap">
              <div class="vc-score" style="color:${border};">${finding.cvss || 'N/A'}</div>
              <div class="vc-epss">CVSS Score</div>
            </div>
          </div>
          <div class="vc-title">${finding.description || finding.name || finding.issueName || finding.service || `Service on port ${finding.port}`}</div>
          <div class="vc-solution"><strong>Why dangerous:</strong> ${finding.whyDangerous || finding.name || finding.issueName || ''}</div>
          <div class="vc-solution"><strong>Attacker impact:</strong> ${finding.attackerImpact || ''}</div>
          <div class="vc-solution"><strong>Recommended fix:</strong> ${finding.howToSecure || ''}</div>

          <div class="vc-solution" style="background:rgba(0,255,231,.02);border-left:2px solid rgba(0,255,231,.15);"><strong>Stay secure:</strong> Keep services patched, use a firewall, and scan again after remediation.</div>
        </div>
      `;
    }).join('');

    target.innerHTML = `
      <div class="res-section-ttl">// VULNERABILITY FINDINGS<span class="res-count" style="color:var(--r)">${findings.length}</span></div>
      ${cards}
    `;
  }

  function renderExplanation(data) {
    const safe = data || {};
    const target = $(ids.explain);
    if (!target) return;

    const findings = Array.isArray(safe.findings) ? safe.findings : [];
    const findingsCount = findings.length;
    const vulnerable = findingsCount > 0;

    const ip = safe.ip || safe.targetIp || safe.target || '';

    const scannedPortsCount = safe.scanMetadata?.portsScanned ?? 14;
    const openPortCount = Number.isFinite(safe.totalOpenPorts)
      ? safe.totalOpenPorts
      : (Array.isArray(safe.openPorts) ? safe.openPorts.length : (Array.isArray(safe.ports) ? safe.ports.length : 0));

    const openPortsList = Array.isArray(safe.openPorts)
      ? safe.openPorts.join(', ')
      : (Array.isArray(safe.ports) ? safe.ports.map(p => p.port).join(', ') : 'None');

    const servicesList = Array.isArray(safe.services)
      ? safe.services.map(s => `${s.port}:${s.name}`).join(', ')
      : (Array.isArray(safe.ports) ? safe.ports.map(p => `${p.port}:${p.service || p.name || 'Unknown'}`).join(', ') : 'N/A');

    const overallRisk = safe.overallRisk || 'LOW';
    const riskSubtitle = safe.message
      ? String(safe.message)
      : (vulnerable ? (findings[0]?.name || findings[0]?.issueName || riskSubtitle) : 'No externally exposed services detected — target appears secured');

    const reason = safe.explanation || (safe.message || 'service exposure has been identified.');

    const html = `
      <div style="padding:.5rem 0;margin-bottom:1.5rem">
        <div style="font-family:var(--sync);font-size:1.4rem;font-weight:700;color:var(--c);margin-bottom:1rem;letter-spacing:1px">Scan Results Explained</div>
        <div style="background:rgba(0,255,231,.04);border:1px solid var(--b);padding:1.5rem;border-radius:4px;margin-bottom:1.5rem;line-height:1.8;color:rgba(184,234,244,.75);font-family:var(--body);font-size:.75rem;">
          <p><strong style="color:var(--c)">Target:</strong> ${ip}</p>
          <p><strong style="color:var(--c)">What we found:</strong> ${ip} responded with ${openPortCount} open port${openPortCount === 1 ? '' : 's'} out of ${scannedPortsCount}. Open ports: ${openPortsList}.</p>
          <p><strong style="color:var(--c)">Services:</strong> ${servicesList}</p>
          <p><strong style="color:var(--c)">What this means:</strong> The scan classified the host as ${overallRisk}. ${reason}</p>
          ${vulnerable ? `<p><strong style="color:var(--a)">Why this matters:</strong> ${riskSubtitle}</p>` : ''}
          <p><strong style="color:var(--c)">Next steps:</strong> Review the findings, apply recommended fixes, close unnecessary ports, and rescan to verify that the risk profile has improved.</p>
        </div>
      </div>
    `;
    target.innerHTML = html;
  }

  function saveRecentScan(data) {
    const ip = String(data.ip || data.targetIp || '').trim();
    if (!ip) return;

    const scan = {
      ip,
      risk: String(data.overallRisk || 'Medium'),
      ports: Number(data.totalOpenPorts) || 0,
      findings: Array.isArray(data.findings) ? data.findings.length : 0,
      ts: Date.now(),
    };
    recentScans.unshift(scan);
    while (recentScans.length > 3) recentScans.pop();
    localStorage.setItem('aegis_recent_ips', JSON.stringify(recentScans));
    renderRecentScans();
  }

  function saveScanHistory(data) {
    const now = new Date();
    const scanId = `SCAN-${now.getFullYear()}${(now.getMonth()+1).toString().padStart(2,'0')}${now.getDate().toString().padStart(2,'0')}-${Math.floor(Math.random()*1000).toString().padStart(3,'0')}`;
    const historyEntry = {
      scanId,
      targetIp: data.ip,
      openPorts: (data.openPorts || []).join(','),
      findingsCount: (data.findings || []).length,
      riskLevel: data.overallRisk || 'Low',
      duration: Math.round((data.scanMetadata?.durationMs || 0) / 1000),
    };
    console.log("SCAN HISTORY SAVED", historyEntry);
    scanHistory.unshift(historyEntry);
    if (scanHistory.length > 5) scanHistory = scanHistory.slice(0, 5);
    localStorage.setItem('npsvas_scan_history', JSON.stringify(scanHistory));
  }

  function renderRecentScans() {
    const list = $(ids.recentList);
    if (!list) return;
    if (!recentScans.length) {
      list.innerHTML = '<div style="font-family:var(--mono);font-size:.6rem;color:rgba(184,234,244,.2);letter-spacing:2px;text-align:center;padding:1rem">NO SCANS YET</div>';
      return;
    }

    list.innerHTML = recentScans.slice(0, 3).map((scan) => {
      const color = riskColor[scan.risk] || 'var(--c)';
      return `
        <div class="rs-item" onclick="document.getElementById('${ids.ipInput}').value='${scan.ip}';document.getElementById('${ids.ipInput}').dispatchEvent(new Event('input'))">
          <div class="rs-dot" style="background:${color};box-shadow:0 0 5px ${color}"></div>
          <div class="rs-info">
            <div class="rs-target">${scan.ip}</div>
            <div class="rs-meta">${scan.ports} ports · ${scan.findings} findings</div>
          </div>
          <span style="font-family:var(--disp);font-size:.6rem;font-weight:700;color:${color}">${scan.risk}</span>
        </div>
      `;
    }).join('');
  }

  function displayUnreachableNotice() {
    const summary = $(ids.summary);
    if (!summary) return;
    const notice = document.createElement('div');
    notice.style.cssText = 'padding:1rem;border:1px solid rgba(255,34,68,.18);background:rgba(255,34,68,.05);border-radius:4px;margin-bottom:1rem;color:rgba(255,34,68,.92);font-family:var(--mono);font-size:.62rem;text-transform:uppercase;letter-spacing:1px';
    notice.textContent = 'Target system is unreachable or all scanned ports are filtered.';
    summary.prepend(notice);
  }

  return { init };
})();

/* ── Auth Modal Functions ───────────────────────────────────── */
window.isValidEmail = function(email) {
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return regex.test(email);
};
window.openAuthModal = function(mode) {
  document.getElementById('auth-modal').classList.remove('hidden');
  // Hide cursor elements during auth modal
  const cursorElements = ['#cur', '#cur-r', '.cursor-glow', '.neon-orb', '.floating-orb'];
  cursorElements.forEach(selector => {
    const el = document.querySelector(selector);
    if (el) {
      el.style.opacity = '0';
      el.style.display = 'none';
    }
  });
  // Add auth-open class to body to suppress mouse follower
  document.body.classList.add('auth-open');
  // Clear all fields and prevent autofill
  const fields = ['l-email', 'l-pwd', 'r-user', 'r-email', 'r-pwd', 'r-pwd-confirm'];
  fields.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.value = '';
      el.setAttribute('autocomplete', 'off');
      el.setAttribute('autocorrect', 'off');
      el.setAttribute('autocapitalize', 'off');
      el.setAttribute('spellcheck', 'false');
    }
  });
  const checkbox = document.getElementById('r-confirm');
  if (checkbox) checkbox.checked = false;
  setTimeout(() => {
    fields.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    if (checkbox) checkbox.checked = false;
  }, 300);
};
window.closeAuthModal = function() { 
  document.getElementById('auth-modal').classList.add('hidden'); 
  // Restore cursor elements after auth modal closes
  const cursorElements = ['#cur', '#cur-r', '.cursor-glow', '.neon-orb', '.floating-orb'];
  cursorElements.forEach(selector => {
    const el = document.querySelector(selector);
    if (el) {
      el.style.opacity = '1';
      el.style.display = '';
    }
  });
  // Remove auth-open class from body
  document.body.classList.remove('auth-open');
};
window.switchTab = function(tab) {
  document.getElementById('login-form').classList.toggle('hidden', tab !== 'login');
  document.getElementById('register-form').classList.toggle('hidden', tab !== 'register');
  document.getElementById('tab-login').classList.toggle('on', tab === 'login');
  document.getElementById('tab-register').classList.toggle('on', tab === 'register');
  document.getElementById('auth-error').classList.remove('show');
  // Delegated listener handles button clicks - rebind no longer needed
  // if (typeof window.bindAuthButtons === 'function') {
  //   setTimeout(() => window.bindAuthButtons(), 50);
  // }
};
window.showAuthError = function(msg) {
  const el = document.getElementById('auth-error');
  el.textContent = msg; el.classList.add('show');
};
window.handleRegister = async function() {
  console.log('HANDLE REGISTER RUNNING');

  // Read and trim values
  const name = document.getElementById('r-user').value.trim();
  const email = document.getElementById('r-email').value.trim();
  const password = document.getElementById('r-pwd').value.trim();
  const confirmPassword = document.getElementById('r-pwd-confirm').value.trim();
  const checkbox = document.getElementById('r-confirm').checked;

  // Validations
  if (!name) {
    alert('Enter full name');
    return;
  }
  if (!window.isValidEmail(email)) {
    alert('Enter valid email address');
    return;
  }
  if (password.length < 6) {
    alert('Password must be at least 6 characters');
    return;
  }
  if (password !== confirmPassword) {
    alert('Passwords do not match');
    return;
  }
  if (!checkbox) {
    alert('Please confirm registration details');
    return;
  }

  // API call
  try {
    const response = await API.post('/auth/register', { name, email, password });
    
    // Success behavior
    alert('Registration successful. Please login now.');
    
    // Clear register fields
    document.getElementById('r-user').value = '';
    document.getElementById('r-email').value = '';
    document.getElementById('r-pwd').value = '';
    document.getElementById('r-pwd-confirm').value = '';
    document.getElementById('r-confirm').checked = false;
    
    // Switch to login tab
    window.switchTab('login');
    
    // Prefill login email
    document.getElementById('l-email').value = email;
    
  } catch (error) {
    // Failure behavior
    alert(error.message || 'User already exists');
  }
};
window.doLogin = async function() {
  const email = document.getElementById('l-email').value.trim();
  const pwd = document.getElementById('l-pwd').value.trim();
  if (!email || !pwd) { window.showAuthError('Email and password required'); return; }
  if (!window.isValidEmail(email)) { window.showAuthError('Enter valid email address (example: abhishek@gmail.com)'); return; }
  try {
    const d = await API.post('/auth/login', { email, password: pwd });
    if (d.success) {
      API.setToken(d.token);
      API.setUser(d.user);

      // Persist role for frontend authorization/UI gating
      try { sessionStorage.setItem('userRole', d?.user?.role || ''); } catch (e) {}

      window.closeAuthModal();
      const redirect = getLoginRedirectTarget();
      if (redirect) {
        clearLoginRedirectTarget();
        window.location.href = redirect;
      } else {
        window.location.href = '/scanner.html';
      }
    } else {
      window.showAuthError(d.message || d.error || 'Login failed');
    }
  } catch (e) {
    window.showAuthError(e.message || 'Login failed');
  }
};
window.logoutUser = function() {
  API.logout();
  window.location.replace('index.html');
};

/* ── Auth Button Binding ─────────────────────────────────────── */
window.bindAuthButtons = function() {
  const registerBtn = document.getElementById('registerBtn');
  const loginBtn = document.querySelector('.btn-primary[onclick="doLogin()"]');
  if (registerBtn) {
    registerBtn.removeEventListener('click', window._registerBtnHandler);
    window._registerBtnHandler = function(e) {
      e.preventDefault();
      e.stopPropagation();
      console.log('REGISTER BUTTON FIRED');
      if (typeof window.handleRegister === 'function') {
        window.handleRegister();
      }
    };
    registerBtn.addEventListener('click', window._registerBtnHandler);
  }
  if (loginBtn) {
    loginBtn.removeEventListener('click', window._loginBtnHandler);
    window._loginBtnHandler = function(e) {
      e.preventDefault();
      e.stopPropagation();
      console.log('LOGIN BUTTON FIRED');
      if (typeof window.doLogin === 'function') {
        window.doLogin();
      }
    };
    loginBtn.addEventListener('click', window._loginBtnHandler);
  }
};


document.addEventListener('DOMContentLoaded', async () => {
  // Dashboard-specific role guard
  try { maybeRedirectNonAdminFromDashboard(); } catch (e) {}

  // Global delegated click listener for auth buttons


  document.addEventListener('click', async function(e) {
    const regBtn = e.target.closest('#registerBtn, .register-submit-btn, .auth-register-btn');
    const logBtn = e.target.closest('#loginBtn, .login-submit-btn, .auth-login-btn, button[onclick="doLogin()"]');
    
    if (regBtn) {
      e.preventDefault();
      e.stopPropagation();
      console.log('REGISTER BUTTON FIRED via delegated listener');
      if (typeof window.handleRegister === 'function') {
        await window.handleRegister();
      }
      return;
    }
    
    if (logBtn) {
      e.preventDefault();
      e.stopPropagation();
      console.log('LOGIN BUTTON FIRED via delegated listener');
      if (typeof window.doLogin === 'function') {
        await window.doLogin();
      }
      return;
    }
  });

  // Immediate guard for protected pages without a token
  if (isProtectedPage() && !API.getToken()) {
    window.location.replace('index.html');
    return;
  }

  // Prevent browser back button access to protected pages once unauthenticated
  window.addEventListener('pageshow', async () => {
    if (isProtectedPage()) {
      const isValid = await validateAuthToken();
      if (!isValid) {
        window.location.replace('index.html');
      }
    }
  });

  // Validate auth token on app start, protect current page and update UI
  await protectPage();
  updateNavAuth();
  interceptProtectedNavLinks();

  initCursor();
  initReveal();
  initCountUps();
  setNavActive();
  openHomeLoginModalIfRequested();
  // Delegated listener now handles auth button clicks - direct binding no longer needed
  // window.bindAuthButtons();
  Scanner.init();
  WS.connect();
  WS.on('ws:welcome', d => {
    const el = document.getElementById('ws-clients');
    if (el) el.textContent = d.platformStats?.totalScans || 0;
  });
  WS.on('clients:update', d => {
    const el = document.getElementById('ws-clients');
    if (el) el.textContent = d.count;
  });
  // DB status indicator
  fetch('/api/db/status').then(r => r.json()).then(d => {
    document.querySelectorAll('.db-orb-wrap').forEach(el => {
      el.className = 'db-orb-wrap db-' + (d.db?.connected ? 'connected' : 'demo');
      const lbl = el.querySelector('.db-label');
      if (lbl) lbl.textContent = d.db?.connected ? 'DB CONNECTED' : 'DEMO MODE';
    });
  }).catch(() => {});
});
