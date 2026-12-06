const assert = require('node:assert/strict');
const http = require('node:http');
const jwt = require('jsonwebtoken');
const test = require('node:test');
const express = require('express');

const notificationRoutes = require('./notifications');
const JWT_TEST_SECRET = process.env.JWT_SECRET || 'medqueue-test-signing-secret';

test('only admins can publish announcements while notification APIs require authentication', async (t) => {
  const app = express();
  app.use(express.json());
  app.use('/api/notifications', notificationRoutes);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));
  const url = `http://127.0.0.1:${server.address().port}/api/notifications`;
  const tokenFor = (role) => jwt.sign({ id: '507f1f77bcf86cd799439011', role }, JWT_TEST_SECRET);

  for (const role of ['patient', 'doctor']) {
    const response = await fetch(`${url}/announcements`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenFor(role)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Test', message: 'Test announcement' }),
    });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).success, false);
    const unreadCountResponse = await fetch(`${url}/unread-count`, {
      headers: { Authorization: `Bearer ${tokenFor(role)}` },
    });
    assert.equal(unreadCountResponse.status, 503);
    assert.equal((await unreadCountResponse.json()).success, false);
  }

  const anonymousResponse = await fetch(url);
  assert.equal(anonymousResponse.status, 401);

  const adminResponse = await fetch(`${url}/announcements`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenFor('admin')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Test', message: 'Test announcement' }),
  });
  assert.equal(adminResponse.status, 503);
  assert.equal((await adminResponse.json()).success, false);
});
