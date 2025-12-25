#!/usr/bin/env node
/**
 * TMT Health Diagnostics & Self-Patch System
 * 
 * Usage:
 *   node tests/health-diagnostics.js              # Run once
 *   node tests/health-diagnostics.js --fix        # Run once with auto-fix
 *   node tests/health-diagnostics.js --watch      # Run every 30s
 *   node tests/health-diagnostics.js --watch 60   # Run every 60s
 *   node tests/health-diagnostics.js --watch --fix # Watch mode with auto-fix
 */

const http = require('http');
const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const API_URL = 'http://localhost:5001';
const FRONTEND_URL = 'http://localhost:5173';
const ROOT = process.cwd();

let token = null;
let issues = [];
let fixes = [];

// Utility functions
const log = (icon, msg) => console.log(`  ${icon} ${msg}`);
const section = (title) => console.log(`\n${title}\n`);

async function fetchJson(url, options = {}) {
  return new Promise((resolve) => {
    const urlObj = new URL(url);
    const req = http.request({
      hostname: urlObj.hostname,
      port: urlObj.port,
      path: urlObj.pathname + urlObj.search,
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    }, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: data ? JSON.parse(data) : null });
        } catch {
          resolve({ status: res.statusCode, data });
        }
      });
    });
    req.on('error', (e) => resolve({ status: 0, error: e.message }));
    req.setTimeout(5000, () => { req.destroy(); resolve({ status: 0, error: 'Timeout' }); });
    if (options.body) req.write(options.body);
    req.end();
  });
}

function checkPort(port) {
  return new Promise((resolve) => {
    const req = http.request({ hostname: 'localhost', port, method: 'GET', path: '/' }, (res) => {
      resolve(true);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(2000, () => { req.destroy(); resolve(false); });
    req.end();
  });
}

function fileExists(filePath) {
  return fs.existsSync(path.join(ROOT, filePath));
}

function runCommand(cmd, silent = true) {
  try {
    return execSync(cmd, { cwd: ROOT, stdio: silent ? 'pipe' : 'inherit', encoding: 'utf8' });
  } catch (e) {
    return null;
  }
}

// Self-patch functions
const patches = {
  async startBackend() {
    log('🔧', 'Starting backend server...');
    const proc = spawn('dotnet', ['watch', 'run'], { cwd: path.join(ROOT, 'TodoApi'), detached: true, stdio: 'ignore' });
    proc.unref();
    await new Promise(r => setTimeout(r, 5000));
    return await checkPort(5001);
  },

  async startFrontend() {
    log('🔧', 'Starting frontend server...');
    const proc = spawn('npm', ['run', 'dev'], { cwd: path.join(ROOT, 'todo-client'), detached: true, stdio: 'ignore' });
    proc.unref();
    await new Promise(r => setTimeout(r, 3000));
    return await checkPort(5173);
  },

  resetDatabase() {
    log('🔧', 'Resetting database...');
    const dbFiles = ['todos.db', 'todos.db-shm', 'todos.db-wal'];
    dbFiles.forEach(f => {
      const p = path.join(ROOT, 'TodoApi', f);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    });
    return true;
  },

  installBackendDeps() {
    log('🔧', 'Restoring .NET packages...');
    return runCommand('dotnet restore', false) !== null;
  },

  installFrontendDeps() {
    log('🔧', 'Installing frontend dependencies...');
    return runCommand('cd todo-client && npm install', false) !== null;
  },

  createEnvFile() {
    log('🔧', 'Creating .env file...');
    fs.writeFileSync(path.join(ROOT, 'todo-client/.env'), 'VITE_GOOGLE_MAPS_KEY=\n');
    return true;
  },
};

// Health checks
async function runHealthCheck(autoFix, silent = false) {
  token = null;
  issues = [];
  fixes = [];
  
  const log = silent ? () => {} : (icon, msg) => console.log(`  ${icon} ${msg}`);
  const section = silent ? () => {} : (title) => console.log(`\n${title}\n`);
  
  if (!silent) {
    console.log('\n🏥 TMT Health Diagnostics');
    console.log('═'.repeat(50));
  }
  
  // Run all checks
  await checkProjectFiles(log, section);
  const backendOk = await checkBackendServer(log, section);
  
  if (backendOk) {
    await checkDatabase(log, section);
    await checkAuthEndpoints(log, section);
    await checkTodoEndpoints(log, section);
    await checkTagEndpoints(log, section);
    await checkEventEndpoints(log, section);
  }
  
  await checkFrontendServer(log, section);

  // Summary
  section('📊 Summary');
  
  if (issues.length === 0) {
    log('✅', 'All systems healthy!');
  } else {
    log('⚠️', `${issues.length} issue(s) found`);
    issues.forEach(i => log('  •', i.type));
    
    if (autoFix) {
      await applyFixes(log);
      if (fixes.length > 0) {
        log('✅', `${fixes.length} issue(s) auto-fixed`);
      }
    } else if (!silent) {
      console.log('\n  Run with --fix to auto-patch issues');
    }
  }
  
  if (!silent) console.log('\n' + '═'.repeat(50) + '\n');
  
  return { issues: issues.length, fixes: fixes.length, healthy: issues.length - fixes.length === 0 };
}

async function main() {
  const args = process.argv.slice(2);
  const autoFix = args.includes('--fix') || args.includes('-f');
  const watchMode = args.includes('--watch') || args.includes('-w');
  
  // Parse interval (default 30s)
  let interval = 30;
  const intervalIdx = args.findIndex(a => a === '--watch' || a === '-w');
  if (intervalIdx !== -1 && args[intervalIdx + 1] && !args[intervalIdx + 1].startsWith('-')) {
    interval = parseInt(args[intervalIdx + 1], 10) || 30;
  }
  
  if (watchMode) {
    console.log(`\n🔄 Watch mode enabled - checking every ${interval}s (Ctrl+C to stop)\n`);
    
    const runCheck = async () => {
      const timestamp = new Date().toLocaleTimeString();
      const result = await runHealthCheck(autoFix, false);
      
      if (!result.healthy) {
        console.log(`[${timestamp}] ⚠️  Issues detected`);
      } else {
        console.log(`[${timestamp}] ✅ Healthy`);
      }
    };
    
    await runCheck();
    setInterval(runCheck, interval * 1000);
  } else {
    const result = await runHealthCheck(autoFix);
    process.exit(result.healthy ? 0 : 1);
  }
}

// Refactored check functions to accept log/section
async function checkBackendServer(log, section) {
  section('🖥️  Backend Server (Port 5001)');
  
  const running = await checkPort(5001);
  if (running) {
    log('✅', 'Server is running');
    return true;
  }
  
  log('❌', 'Server not running');
  issues.push({ type: 'backend_down', fix: 'startBackend' });
  return false;
}

async function checkFrontendServer(log, section) {
  section('🌐 Frontend Server (Port 5173)');
  
  const running = await checkPort(5173);
  if (running) {
    log('✅', 'Server is running');
    return true;
  }
  
  log('⚠️', 'Server not running (optional)');
  return true;
}

async function checkDatabase(log, section) {
  section('💾 Database');
  
  const dbPath = path.join(ROOT, 'TodoApi/todos.db');
  if (fs.existsSync(dbPath)) {
    const stats = fs.statSync(dbPath);
    log('✅', `todos.db exists (${(stats.size / 1024).toFixed(1)} KB)`);
    
    const result = runCommand('sqlite3 TodoApi/todos.db "SELECT COUNT(*) FROM Todos;"');
    if (result === null) {
      log('❌', 'Database may be corrupted');
      issues.push({ type: 'db_corrupted', fix: 'resetDatabase' });
      return false;
    }
    return true;
  }
  
  log('⚠️', 'Database not found - will be created on first run');
  return true;
}

async function checkAuthEndpoints(log, section) {
  section('🔐 Auth Endpoints');
  
  const testEmail = `health${Date.now()}@test.com`;
  const regRes = await fetchJson(`${API_URL}/api/auth/register`, {
    method: 'POST',
    body: JSON.stringify({ email: testEmail, passwordHash: 'test123', name: 'HealthCheck' }),
  });
  
  if (regRes.status === 200 && regRes.data?.accessToken) {
    log('✅', 'POST /api/auth/register');
    token = regRes.data.accessToken;
  } else {
    log('❌', `POST /api/auth/register (${regRes.status || regRes.error})`);
    issues.push({ type: 'auth_register_fail', error: regRes });
    return false;
  }

  const loginRes = await fetchJson(`${API_URL}/api/auth/login`, {
    method: 'POST',
    body: JSON.stringify({ email: testEmail, passwordHash: 'test123' }),
  });
  log(loginRes.status === 200 ? '✅' : '❌', `POST /api/auth/login`);

  if (regRes.data?.refreshToken) {
    const refreshRes = await fetchJson(`${API_URL}/api/auth/refresh`, {
      method: 'POST',
      body: JSON.stringify({ refreshToken: regRes.data.refreshToken }),
    });
    log(refreshRes.status === 200 ? '✅' : '❌', `POST /api/auth/refresh`);
  }

  const userRes = await fetchJson(`${API_URL}/api/auth/user/${regRes.data?.id || 1}`);
  log(userRes.status === 200 ? '✅' : '❌', `GET /api/auth/user/:id`);

  return true;
}

async function checkTodoEndpoints(log, section) {
  section('📝 Todo Endpoints');
  
  const createRes = await fetchJson(`${API_URL}/api/todos`, {
    method: 'POST',
    body: JSON.stringify({ title: 'Health Check Task', dueDate: new Date().toISOString() }),
  });
  log(createRes.status === 201 ? '✅' : '❌', `POST /api/todos`);
  
  const todoId = createRes.data?.id;

  const listRes = await fetchJson(`${API_URL}/api/todos`);
  log(listRes.status === 200 ? '✅' : '❌', `GET /api/todos`);

  if (todoId) {
    const getRes = await fetchJson(`${API_URL}/api/todos/${todoId}`);
    log(getRes.status === 200 ? '✅' : '❌', `GET /api/todos/:id`);

    const updateRes = await fetchJson(`${API_URL}/api/todos/${todoId}`, {
      method: 'PUT',
      body: JSON.stringify({ ...createRes.data, title: 'Updated Task' }),
    });
    log(updateRes.status === 200 ? '✅' : '❌', `PUT /api/todos/:id`);

    const deleteRes = await fetchJson(`${API_URL}/api/todos/${todoId}`, { method: 'DELETE' });
    log(deleteRes.status === 204 ? '✅' : '❌', `DELETE /api/todos/:id`);
  }

  const groupRes = await fetchJson(`${API_URL}/api/todos/group/nonexistent`, { method: 'DELETE' });
  log(groupRes.status === 404 ? '✅' : '❌', `DELETE /api/todos/group/:groupId`);

  return true;
}

async function checkTagEndpoints(log, section) {
  section('🏷️  Tag Endpoints');
  
  const createRes = await fetchJson(`${API_URL}/api/tags`, {
    method: 'POST',
    body: JSON.stringify({ name: 'HealthTag', color: '#FF0000' }),
  });
  log(createRes.status === 201 ? '✅' : '❌', `POST /api/tags`);

  const listRes = await fetchJson(`${API_URL}/api/tags`);
  log(listRes.status === 200 ? '✅' : '❌', `GET /api/tags`);

  if (createRes.data?.id) {
    const updateRes = await fetchJson(`${API_URL}/api/tags/${createRes.data.id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...createRes.data, name: 'UpdatedTag' }),
    });
    log(updateRes.status === 200 ? '✅' : '❌', `PUT /api/tags/:id`);

    const deleteRes = await fetchJson(`${API_URL}/api/tags/${createRes.data.id}`, { method: 'DELETE' });
    log(deleteRes.status === 204 ? '✅' : '❌', `DELETE /api/tags/:id`);
  }

  return true;
}

async function checkEventEndpoints(log, section) {
  section('📅 Event Endpoints');
  
  const createRes = await fetchJson(`${API_URL}/api/events`, {
    method: 'POST',
    body: JSON.stringify({ name: 'HealthEvent', type: 'other', color: '#0000FF', date: new Date().toISOString() }),
  });
  log(createRes.status === 201 ? '✅' : '❌', `POST /api/events`);

  const listRes = await fetchJson(`${API_URL}/api/events`);
  log(listRes.status === 200 ? '✅' : '❌', `GET /api/events`);

  if (createRes.data?.id) {
    const updateRes = await fetchJson(`${API_URL}/api/events/${createRes.data.id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...createRes.data, name: 'UpdatedEvent' }),
    });
    log(updateRes.status === 200 ? '✅' : '❌', `PUT /api/events/:id`);

    const deleteRes = await fetchJson(`${API_URL}/api/events/${createRes.data.id}`, { method: 'DELETE' });
    log(deleteRes.status === 204 ? '✅' : '❌', `DELETE /api/events/:id`);
  }

  return true;
}

async function checkProjectFiles(log, section) {
  section('📁 Project Files');
  
  const required = [
    'TodoApi/Program.cs',
    'TodoApi/TodoApi.csproj',
    'TodoApi/Data/TodoDb.cs',
    'TodoApi/Models/TodoItem.cs',
    'todo-client/package.json',
    'todo-client/src/App.tsx',
    'todo-client/src/api.ts',
  ];

  let allExist = true;
  required.forEach(f => {
    const exists = fileExists(f);
    log(exists ? '✅' : '❌', f);
    if (!exists) allExist = false;
  });

  if (!fileExists('todo-client/.env')) {
    log('⚠️', 'todo-client/.env (optional)');
    issues.push({ type: 'missing_env', fix: 'createEnvFile' });
  } else {
    log('✅', 'todo-client/.env');
  }

  return allExist;
}

async function applyFixes(log) {
  if (issues.length === 0) return;
  
  log('🔧', 'Auto-patching...');
  
  for (const issue of issues) {
    if (issue.fix && patches[issue.fix]) {
      const success = await patches[issue.fix]();
      if (success) {
        fixes.push(issue.type);
        log('✅', `Fixed: ${issue.type}`);
      } else {
        log('❌', `Failed: ${issue.type}`);
      }
    }
  }
}

main().catch(console.error);
