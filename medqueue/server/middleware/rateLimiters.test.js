'use strict';

const assert = require('node:assert/strict');
const express = require('express');
const test = require('node:test');
const { authenticationRateLimiter } = require('./rateLimiters');

test('limits repeated authentication requests with a JSON 429 response', async (t) => {
  const app = express();
  app.post('/auth', authenticationRateLimiter, (req, res) => res.sendStatus(204));

  const server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));

  const url = `http://127.0.0.1:${server.address().port}/auth`;
  let response;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    response = await fetch(url, { method: 'POST' });
    assert.equal(response.status, 204);
  }

  response = await fetch(url, { method: 'POST' });
  assert.equal(response.status, 429);
  assert.deepEqual(await response.json(), {
    success: false,
    message: 'Too many authentication attempts. Please try again later.',
  });
});
