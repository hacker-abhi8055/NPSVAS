#!/usr/bin/env node
// start.js — AEGISSEC Platform Startup Script
require('dotenv').config();

const { execSync, spawn } = require('child_process');
const path = require('path');

const CYAN   = '\x1b[36m';
const GREEN  = '\x1b[32m';
const RED    = '\x1b[31m';
const YELLOW = '\x1b[33m';
const BOLD   = '\x1b[1m';
const RESET  = '\x1b[0m';
const DIM    = '\x1b[2m';

function c(color, txt) { return color + txt + RESET; }
function line(ch='═', len=62) { return ch.repeat(len); }

function banner() {
  console.log('\n' + c(CYAN, line()));
  console.log(c(CYAN,'║') + c(BOLD+CYAN,'         AEGISSEC CYBER DEFENSE PLATFORM              ') + c(CYAN,'║'));
  console.log(c(CYAN,'║') + c(DIM,'         Military-Grade Security Intelligence          ') + c(CYAN,'║'));
  console.log(c(CYAN,'║') + c(DIM,'         Build 4.9.2 — Node.js Backend Stack           ') + c(CYAN,'║'));
  console.log(c(CYAN, line()) + '\n');
}

function check(label, ok, detail='') {
  const icon = ok ? c(GREEN,'  ✓ ') : c(RED,'  ✗ ');
  const lbl  = ok ? c(GREEN, label.padEnd(28)) : c(RED, label.padEnd(28));
  console.log(icon + lbl + c(DIM, detail));
}

async function preflight() {
  console.log(c(CYAN+BOLD, '  PRE-FLIGHT CHECKS\n'));

  // Node version
  const nodeVer = process.version;
  const nodeMaj = parseInt(nodeVer.slice(1));
  check('Node.js version', nodeMaj >= 16, nodeVer);

  // Required modules
  const required = ['express','socket.io','mongoose','bcryptjs','jsonwebtoken','uuid','joi','morgan','compression','cors','helmet','node-cron'];
  for (const mod of required) {
    try { require(mod); check(`Module: ${mod}`, true, 'OK'); }
    catch { check(`Module: ${mod}`, false, 'MISSING — run: npm install'); }
  }

  // Frontend files
  const fs = require('fs');
  const pages = ['index.html','scanner.html','threats.html','dashboard.html','status.html'];
  for (const p of pages) {
    const exists = fs.existsSync(path.join(__dirname, 'frontend/public', p));
    check(`Page: ${p}`, exists, exists ? 'Found' : 'MISSING');
  }

  // Static assets
  const css = fs.existsSync(path.join(__dirname,'frontend/public/css/aegis.css'));
  const js  = fs.existsSync(path.join(__dirname,'frontend/public/js/aegis-core.js'));
  check('CSS: aegis.css', css, css ? 'Found' : 'MISSING');
  check('JS: aegis-core.js', js, js ? 'Found' : 'MISSING');

  console.log('');
}

async function startServer() {
  console.log(c(CYAN+BOLD, '  STARTING SERVER\n'));

  const server = spawn('node', ['backend/server.js'], {
    cwd: __dirname,
    stdio: 'inherit',
    env: { ...process.env }
  });

  server.on('error', err => {
    console.error(c(RED, '  ✗ Server failed: ') + err.message);
    process.exit(1);
  });

  server.on('exit', code => {
    if (code !== 0) {
      console.error(c(RED, `\n  Server exited with code ${code}`));
    }
  });

  // Give server a moment then print access info
  setTimeout(() => {
    const port = process.env.PORT || 4000;
    console.log('\n' + c(CYAN, line('─')));
    console.log(c(GREEN+BOLD, '  ✓ AEGISSEC PLATFORM ONLINE\n'));
    console.log(c(CYAN,'  ') + '🌐 Landing Page'.padEnd(22) + c(BOLD, `http://localhost:${port}`));
    console.log(c(CYAN,'  ') + '🎯 Scanner'.padEnd(22) + c(BOLD, `http://localhost:${port}/scanner`));
    console.log(c(CYAN,'  ') + '⚠  Threat Intel'.padEnd(22) + c(BOLD, `http://localhost:${port}/threats`));
    console.log(c(CYAN,'  ') + '📊 Dashboard'.padEnd(22) + c(BOLD, `http://localhost:${port}/dashboard`));
    console.log(c(CYAN,'  ') + '🔌 Connection Status'.padEnd(22) + c(BOLD, `http://localhost:${port}/status`));
    console.log(c(CYAN,'  ') + '🔑 API Health'.padEnd(22) + c(BOLD, `http://localhost:${port}/api/dashboard/health`));
    console.log('\n' + c(CYAN,'  ') + 'Demo credentials: demo@aegissec.io / Demo@12345');
    console.log(c(CYAN,'  ') + 'Or use the "DEMO ACCESS" button on the login modal');
    console.log('\n' + c(CYAN, line('─')) + '\n');
  }, 3000);

  // Graceful shutdown
  process.on('SIGINT', () => {
    console.log(c(YELLOW,'\n  ⚠ Shutting down AEGISSEC...'));
    server.kill('SIGINT');
    process.exit(0);
  });
}

async function main() {
  banner();
  await preflight();
  await startServer();
}

main().catch(err => {
  console.error(c(RED, '  FATAL: ') + err.message);
  process.exit(1);
});
