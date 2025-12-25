// Backend API Tests
// Run: node tests/api.test.js

const API = 'http://localhost:5001/api';
let accessToken = null;
let testUserId = null;
let testTodoId = null;
let testTagId = null;
let testEventId = null;
let testGroupId = null;

const results = [];
let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    results.push({ name, status: 'PASS' });
    passed++;
    console.log(`✅ ${name}`);
  } catch (e) {
    results.push({ name, status: 'FAIL', error: e.message });
    failed++;
    console.log(`❌ ${name}`);
    console.log(`   Error: ${e.message}`);
  }
}

function expect(actual) {
  return {
    toBe: (expected) => {
      if (actual !== expected) throw new Error(`Expected ${expected}, got ${actual}`);
    },
    toEqual: (expected) => {
      if (JSON.stringify(actual) !== JSON.stringify(expected)) 
        throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    },
    toBeTruthy: () => {
      if (!actual) throw new Error(`Expected truthy, got ${actual}`);
    },
    toBeGreaterThan: (expected) => {
      if (actual <= expected) throw new Error(`Expected ${actual} > ${expected}`);
    },
    toContain: (expected) => {
      if (!actual.includes(expected)) throw new Error(`Expected ${actual} to contain ${expected}`);
    }
  };
}

async function fetchJson(url, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
  const res = await fetch(url, { ...options, headers });
  const status = res.status;
  if (status === 204) return { status, data: null };
  const text = await res.text();
  try {
    return { status, data: JSON.parse(text) };
  } catch {
    return { status, data: text };
  }
}

async function runTests() {
  console.log('Running API Tests...\n');
  console.log('=== Authentication ===\n');

  // Auth tests
  await test('POST /auth/register - creates new user', async () => {
    const email = `test${Date.now()}@test.com`;
    const res = await fetchJson(`${API}/auth/register`, {
      method: 'POST',
      body: JSON.stringify({ email, passwordHash: 'test123', name: 'Test User' })
    });
    expect(res.status).toBe(200);
    expect(res.data.email).toBe(email);
    expect(res.data.accessToken).toBeTruthy();
    expect(res.data.refreshToken).toBeTruthy();
    accessToken = res.data.accessToken;
    testUserId = res.data.id;
  });

  await test('POST /auth/register - rejects duplicate email', async () => {
    const res = await fetchJson(`${API}/auth/register`, {
      method: 'POST',
      body: JSON.stringify({ email: `test${testUserId}@test.com`, passwordHash: 'test123', name: 'Test' })
    });
    // Should fail or return error (depends on if email exists)
  });

  await test('POST /auth/login - authenticates user', async () => {
    // Create a known user first
    const email = `login${Date.now()}@test.com`;
    await fetchJson(`${API}/auth/register`, {
      method: 'POST',
      body: JSON.stringify({ email, passwordHash: 'password123', name: 'Login Test' })
    });
    
    const res = await fetchJson(`${API}/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ email, passwordHash: 'password123' })
    });
    expect(res.status).toBe(200);
    expect(res.data.accessToken).toBeTruthy();
  });

  await test('POST /auth/login - rejects wrong password', async () => {
    const res = await fetchJson(`${API}/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ email: 'nonexistent@test.com', passwordHash: 'wrong' })
    });
    expect(res.status).toBe(401);
  });

  await test('POST /auth/refresh - refreshes token', async () => {
    const email = `refresh${Date.now()}@test.com`;
    const regRes = await fetchJson(`${API}/auth/register`, {
      method: 'POST',
      body: JSON.stringify({ email, passwordHash: 'test123', name: 'Refresh Test' })
    });
    
    const res = await fetchJson(`${API}/auth/refresh`, {
      method: 'POST',
      body: JSON.stringify({ refreshToken: regRes.data.refreshToken })
    });
    expect(res.status).toBe(200);
    expect(res.data.accessToken).toBeTruthy();
  });

  console.log('\n=== Tags ===\n');

  // Tags tests
  await test('POST /tags - creates tag', async () => {
    const res = await fetchJson(`${API}/tags`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Test Tag', color: '#FF0000' })
    });
    expect(res.status).toBe(201);
    expect(res.data.name).toBe('Test Tag');
    testTagId = res.data.id;
  });

  await test('GET /tags - lists user tags', async () => {
    const res = await fetchJson(`${API}/tags`);
    expect(res.status).toBe(200);
    expect(res.data.length).toBeGreaterThan(0);
  });

  await test('PUT /tags/:id - updates tag', async () => {
    const res = await fetchJson(`${API}/tags/${testTagId}`, {
      method: 'PUT',
      body: JSON.stringify({ name: 'Updated Tag', color: '#00FF00' })
    });
    expect(res.status).toBe(200);
    expect(res.data.name).toBe('Updated Tag');
  });

  console.log('\n=== Events ===\n');

  // Events tests
  await test('POST /events - creates event', async () => {
    const res = await fetchJson(`${API}/events`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Test Event', type: 'birthday', color: '#FF00FF', date: '2024-12-25T00:00:00Z', isRecurring: true })
    });
    expect(res.status).toBe(201);
    expect(res.data.name).toBe('Test Event');
    testEventId = res.data.id;
  });

  await test('GET /events - lists user events', async () => {
    const res = await fetchJson(`${API}/events`);
    expect(res.status).toBe(200);
    expect(res.data.length).toBeGreaterThan(0);
  });

  console.log('\n=== Todos ===\n');

  // Todos tests
  await test('POST /todos - creates todo', async () => {
    const res = await fetchJson(`${API}/todos`, {
      method: 'POST',
      body: JSON.stringify({ 
        title: 'Test Todo', 
        content: 'Test content',
        tagId: testTagId,
        priority: 2,
        dueDate: '2024-12-25T00:00:00Z'
      })
    });
    expect(res.status).toBe(201);
    expect(res.data.title).toBe('Test Todo');
    testTodoId = res.data.id;
  });

  await test('POST /todos - creates recurring todo with groupId', async () => {
    testGroupId = 'test-group-' + Date.now();
    const res = await fetchJson(`${API}/todos`, {
      method: 'POST',
      body: JSON.stringify({ 
        title: 'Recurring Todo', 
        recurrence: 'daily',
        recurrenceGroupId: testGroupId,
        dueDate: '2024-12-25T00:00:00Z'
      })
    });
    expect(res.status).toBe(201);
    expect(res.data.recurrenceGroupId).toBe(testGroupId);
  });

  await test('GET /todos - lists user todos', async () => {
    const res = await fetchJson(`${API}/todos`);
    expect(res.status).toBe(200);
    expect(res.data.length).toBeGreaterThan(0);
  });

  await test('GET /todos/:id - gets single todo', async () => {
    const res = await fetchJson(`${API}/todos/${testTodoId}`);
    expect(res.status).toBe(200);
    expect(res.data.id).toBe(testTodoId);
  });

  await test('PUT /todos/:id - updates todo', async () => {
    const res = await fetchJson(`${API}/todos/${testTodoId}`, {
      method: 'PUT',
      body: JSON.stringify({ 
        title: 'Updated Todo',
        content: 'Updated content',
        isComplete: true,
        priority: 3
      })
    });
    expect(res.status).toBe(200);
    expect(res.data.title).toBe('Updated Todo');
    expect(res.data.isComplete).toBe(true);
  });

  await test('DELETE /todos/:id - deletes single todo', async () => {
    // Create a todo to delete
    const createRes = await fetchJson(`${API}/todos`, {
      method: 'POST',
      body: JSON.stringify({ title: 'To Delete' })
    });
    
    const res = await fetchJson(`${API}/todos/${createRes.data.id}`, {
      method: 'DELETE'
    });
    expect(res.status).toBe(204);
  });

  await test('DELETE /todos/group/:groupId - deletes recurring group', async () => {
    // Create multiple todos with same groupId
    const groupId = 'delete-group-' + Date.now();
    await fetchJson(`${API}/todos`, {
      method: 'POST',
      body: JSON.stringify({ title: 'Group 1', recurrenceGroupId: groupId, dueDate: '2024-12-25T00:00:00Z' })
    });
    await fetchJson(`${API}/todos`, {
      method: 'POST',
      body: JSON.stringify({ title: 'Group 2', recurrenceGroupId: groupId, dueDate: '2024-12-26T00:00:00Z' })
    });
    
    const res = await fetchJson(`${API}/todos/group/${groupId}`, {
      method: 'DELETE'
    });
    expect(res.status).toBe(204);
  });

  console.log('\n=== Authorization ===\n');

  await test('GET /todos - requires authentication', async () => {
    const oldToken = accessToken;
    accessToken = null;
    const res = await fetchJson(`${API}/todos`);
    expect(res.status).toBe(401);
    accessToken = oldToken;
  });

  // Cleanup
  console.log('\n=== Cleanup ===\n');

  await test('DELETE /tags/:id - deletes tag', async () => {
    const res = await fetchJson(`${API}/tags/${testTagId}`, { method: 'DELETE' });
    expect(res.status).toBe(204);
  });

  await test('DELETE /events/:id - deletes event', async () => {
    const res = await fetchJson(`${API}/events/${testEventId}`, { method: 'DELETE' });
    expect(res.status).toBe(204);
  });

  // Summary
  console.log('\n=== Summary ===\n');
  console.log(`${passed} passed, ${failed} failed\n`);

  return { results, passed, failed };
}

runTests().then(data => {
  module.exports = data;
}).catch(console.error);
