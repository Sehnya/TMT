#!/usr/bin/env node
// Health Check Script for TMT
// Run: node tests/health-check.js

const http = require('http');

const checks = [];
const API_URL = 'http://localhost:5001';
const CLIENT_URL = 'http://localhost:5173';

async function checkUrl(name, url, expectedStatus = 200) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      const pass = res.statusCode === expectedStatus || res.statusCode === 401; // 401 is ok for protected routes
      checks.push({ name, status: pass ? 'UP' : 'DOWN', code: res.statusCode });
      resolve(pass);
    });
    req.on('error', () => {
      checks.push({ name, status: 'DOWN', error: 'Connection refused' });
      resolve(false);
    });
    req.setTimeout(3000, () => {
      req.destroy();
      checks.push({ name, status: 'DOWN', error: 'Timeout' });
      resolve(false);
    });
  });
}

async function checkDb() {
  return new Promise((resolve) => {
    const req = http.get(`${API_URL}/api/auth/user/1`, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        const pass = res.statusCode === 200 || res.statusCode === 404;
        checks.push({ name: 'Database', status: pass ? 'UP' : 'DOWN', code: res.statusCode });
        resolve(pass);
      });
    });
    req.on('error', () => {
      checks.push({ name: 'Database', status: 'DOWN', error: 'API not reachable' });
      resolve(false);
    });
    req.setTimeout(3000, () => {
      req.destroy();
      checks.push({ name: 'Database', status: 'DOWN', error: 'Timeout' });
      resolve(false);
    });
  });
}

async function run() {
  console.log('\n🏥 TMT Health Check\n');
  console.log('─'.repeat(40));

  await checkUrl('Backend API', `${API_URL}/api/todos`);
  await checkDb();
  await checkUrl('Frontend Dev Server', CLIENT_URL);

  console.log();
  checks.forEach(c => {
    const icon = c.status === 'UP' ? '✅' : '❌';
    const detail = c.error || (c.code ? `HTTP ${c.code}` : '');
    console.log(`${icon} ${c.name.padEnd(20)} ${c.status.padEnd(6)} ${detail}`);
  });

  const allUp = checks.every(c => c.status === 'UP');
  console.log('\n' + '─'.repeat(40));
  console.log(allUp ? '✅ All systems operational' : '⚠️  Some services are down');
  
  if (!allUp) {
    console.log('\nTo start services:');
    if (checks.find(c => c.name === 'Backend API' && c.status === 'DOWN')) {
      console.log('  Backend: cd TodoApi && dotnet run --urls "http://localhost:5001"');
    }
    if (checks.find(c => c.name === 'Frontend Dev Server' && c.status === 'DOWN')) {
      console.log('  Frontend: cd todo-client && npm run dev');
    }
  }
  console.log();

  process.exit(allUp ? 0 : 1);
}

run();
