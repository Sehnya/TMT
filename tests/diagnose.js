#!/usr/bin/env node
// Diagnostic Script for TMT
// Run: node tests/diagnose.js

const http = require('http');
const fs = require('fs');
const path = require('path');

const API = 'http://localhost:5001/api';
let token = null;

async function fetchJson(url, options = {}) {
  return new Promise((resolve) => {
    const urlObj = new URL(url);
    const reqOptions = {
      hostname: urlObj.hostname,
      port: urlObj.port,
      path: urlObj.pathname,
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        ...options.headers
      }
    };

    const req = http.request(reqOptions, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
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

async function diagnose() {
  console.log('\n🔍 TMT Diagnostics\n');
  console.log('═'.repeat(50));

  // 1. Check files exist
  console.log('\n📁 Project Structure\n');
  const requiredFiles = [
    'TodoApi/Program.cs',
    'TodoApi/Data/TodoDb.cs',
    'TodoApi/Models/TodoItem.cs',
    'todo-client/src/App.tsx',
    'todo-client/src/api.ts',
    'todo-client/src/types.ts'
  ];
  requiredFiles.forEach(f => {
    const exists = fs.existsSync(path.join(process.cwd(), f));
    console.log(`  ${exists ? '✅' : '❌'} ${f}`);
  });

  // 2. Check database
  console.log('\n💾 Database\n');
  const dbPath = path.join(process.cwd(), 'TodoApi/todos.db');
  if (fs.existsSync(dbPath)) {
    const stats = fs.statSync(dbPath);
    console.log(`  ✅ todos.db exists (${(stats.size / 1024).toFixed(1)} KB)`);
  } else {
    console.log('  ❌ todos.db not found - run backend to create');
  }

  // 3. Check API connectivity
  console.log('\n🌐 API Connectivity\n');
  
  const authCheck = await fetchJson(`${API}/auth/user/1`);
  console.log(`  Auth endpoint: ${authCheck.status === 200 || authCheck.status === 404 ? '✅ OK' : '❌ ' + (authCheck.error || authCheck.status)}`);

  // Try to login/register for further tests
  const testEmail = `diag${Date.now()}@test.com`;
  const regRes = await fetchJson(`${API}/auth/register`, {
    method: 'POST',
    body: JSON.stringify({ email: testEmail, passwordHash: 'test123', name: 'Diag' })
  });
  
  if (regRes.data?.accessToken) {
    token = regRes.data.accessToken;
    console.log('  Registration: ✅ OK');
  } else {
    console.log('  Registration: ❌ Failed');
  }

  // Test protected endpoints
  const todosRes = await fetchJson(`${API}/todos`);
  console.log(`  Todos endpoint: ${todosRes.status === 200 ? '✅ OK' : '❌ ' + todosRes.status}`);

  const tagsRes = await fetchJson(`${API}/tags`);
  console.log(`  Tags endpoint: ${tagsRes.status === 200 ? '✅ OK' : '❌ ' + tagsRes.status}`);

  const eventsRes = await fetchJson(`${API}/events`);
  console.log(`  Events endpoint: ${eventsRes.status === 200 ? '✅ OK' : '❌ ' + eventsRes.status}`);

  // 4. Test recurring task creation
  console.log('\n🔄 Recurring Tasks Test\n');
  
  const today = new Date();
  const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  
  const createRes = await fetchJson(`${API}/todos`, {
    method: 'POST',
    body: JSON.stringify({
      title: 'Diagnostic Recurring Task',
      recurrence: 'daily',
      recurrenceGroupId: `diag-${Date.now()}`,
      dueDate: `${dateStr}T00:00:00Z`
    })
  });

  if (createRes.status === 201) {
    console.log('  Create recurring task: ✅ OK');
    console.log(`  Task ID: ${createRes.data.id}`);
    console.log(`  Due Date: ${createRes.data.dueDate}`);
    console.log(`  Group ID: ${createRes.data.recurrenceGroupId}`);
    
    // Cleanup
    await fetchJson(`${API}/todos/${createRes.data.id}`, { method: 'DELETE' });
  } else {
    console.log(`  Create recurring task: ❌ Failed (${createRes.status})`);
  }

  // 5. Check frontend config
  console.log('\n⚙️  Frontend Config\n');
  
  const envPath = path.join(process.cwd(), 'todo-client/.env');
  if (fs.existsSync(envPath)) {
    const env = fs.readFileSync(envPath, 'utf8');
    const hasMapKey = env.includes('VITE_GOOGLE_MAPS_KEY');
    console.log(`  .env file: ✅ exists`);
    console.log(`  Google Maps key: ${hasMapKey ? '✅ configured' : '⚠️  not set (optional)'}`);
  } else {
    console.log('  .env file: ⚠️  not found (optional)');
  }

  // Summary
  console.log('\n' + '═'.repeat(50));
  console.log('📋 Diagnostic complete\n');
}

diagnose().catch(console.error);
