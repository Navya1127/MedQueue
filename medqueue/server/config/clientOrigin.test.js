'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { getClientOrigin } = require('./clientOrigin');

test('uses the local frontend origin outside production when unset', () => {
  assert.equal(getClientOrigin({ NODE_ENV: 'development' }), 'http://localhost:5173');
});

test('requires a configured HTTPS origin in production', () => {
  assert.throws(
    () => getClientOrigin({ NODE_ENV: 'production' }),
    /CLIENT_URL must be configured/,
  );
  assert.throws(
    () => getClientOrigin({
      NODE_ENV: 'production',
      CLIENT_URL: 'http://localhost:5173',
    }),
    /must use HTTPS/,
  );
});

test('rejects paths and queries instead of treating them as CORS origins', () => {
  assert.throws(
    () => getClientOrigin({
      NODE_ENV: 'production',
      CLIENT_URL: 'https://frontend.example.invalid/path',
    }),
    /must contain only an HTTP or HTTPS origin/,
  );
  assert.throws(
    () => getClientOrigin({
      NODE_ENV: 'production',
      CLIENT_URL: 'https://frontend.example.invalid?next=1',
    }),
    /must contain only an HTTP or HTTPS origin/,
  );
});

test('accepts a canonical HTTPS origin in production', () => {
  assert.equal(
    getClientOrigin({
      NODE_ENV: 'production',
      CLIENT_URL: 'https://frontend.example.invalid',
    }),
    'https://frontend.example.invalid',
  );
});
