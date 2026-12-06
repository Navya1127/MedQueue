const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');

const adminRoutes = require('./admin');
const JWT_TEST_SECRET = process.env.JWT_SECRET || 'medqueue-test-signing-secret';

const makeToken = (role) => jwt.sign(
  { id: '507f1f77bcf86cd799439011', email: `${role}@medqueue.test`, role },
  JWT_TEST_SECRET,
  { expiresIn: '5m' }
);

test('admin APIs reject anonymous requests and fail closed when MongoDB is unavailable', async (t) => {
  const app = express();
  app.use('/api/admin', adminRoutes);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/admin/overview`;

  const missingToken = await fetch(baseUrl);
  assert.equal(missingToken.status, 401);

  for (const role of ['patient', 'doctor']) {
    const response = await fetch(baseUrl, { headers: { Authorization: `Bearer ${makeToken(role)}` } });
    assert.equal(response.status, 503, `${role} must not access protected APIs without database verification`);
    assert.equal((await response.json()).success, false);
  }

  const adminResponse = await fetch(baseUrl, { headers: { Authorization: `Bearer ${makeToken('admin')}` } });
  assert.equal(adminResponse.status, 503);
  assert.equal((await adminResponse.json()).success, false);
});
