const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const test = require('node:test');

const { getHealthStatus } = require('./healthController');

test('health endpoint fails when MongoDB is disconnected', () => {
  const previousState = mongoose.connection.readyState;
  mongoose.connection.readyState = 0;
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  try {
    getHealthStatus({}, res);
    assert.equal(res.statusCode, 503);
    assert.equal(res.body.success, false);
    assert.equal(res.body.database, 'disconnected');
  } finally {
    mongoose.connection.readyState = previousState;
  }
});
