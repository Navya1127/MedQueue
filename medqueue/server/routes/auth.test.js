const assert = require('node:assert/strict');
const http = require('node:http');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const test = require('node:test');
const express = require('express');

const authRoutes = require('./auth');

test('authentication routes fail closed without MongoDB and never issue demo sessions', {
  skip: mongoose.connection.readyState === 1,
}, async (t) => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = previousSecret || 'medqueue-test-signing-secret';

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/auth`;

  for (const loginPath of ['/login', '/doctor/login', '/admin/login']) {
    const response = await fetch(`${baseUrl}${loginPath}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'account@example.test', password: 'not-a-real-password' }),
    });
    const result = await response.json();
    assert.equal(response.status, 503);
    assert.equal(result.success, false);
    assert.equal(result.token, undefined);
    assert.notEqual(result.mode, 'demo');
  }

  const token = jwt.sign(
    { id: '507f1f77bcf86cd799439011', email: 'patient@example.test', role: 'patient' },
    process.env.JWT_SECRET
  );
  const currentUser = await fetch(`${baseUrl}/me`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(currentUser.status, 503);
  assert.equal((await currentUser.json()).success, false);
});
