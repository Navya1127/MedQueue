const assert = require('node:assert/strict');
const test = require('node:test');

const { authorize } = require('./authorize');

const response = () => ({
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
});

test('role authorization permits only configured roles', () => {
  for (const role of ['patient', 'doctor']) {
    const res = response();
    let nextCalled = false;
    authorize('admin')({ user: { role } }, res, () => { nextCalled = true; });
    assert.equal(res.statusCode, 403);
    assert.equal(res.body.success, false);
    assert.equal(nextCalled, false);
  }

  const res = response();
  let nextCalled = false;
  authorize('admin')({ user: { role: 'admin' } }, res, () => { nextCalled = true; });
  assert.equal(res.statusCode, 200);
  assert.equal(nextCalled, true);
});
