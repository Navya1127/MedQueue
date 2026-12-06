const assert = require('node:assert/strict');
const test = require('node:test');
const mongoose = require('mongoose');

const Notification = require('./Notification');

test('notification records require a supported account role and notification type', async () => {
  const notification = new Notification({
    userId: new mongoose.Types.ObjectId(),
    userRole: 'visitor',
    type: 'unsupported',
    title: 'Update',
    message: 'A message',
  });
  await assert.rejects(notification.validate(), (error) => {
    assert.equal(error.name, 'ValidationError');
    assert.ok(error.errors.userRole);
    assert.ok(error.errors.type);
    return true;
  });
});

test('notification schema indexes user history and enforces unique event keys', () => {
  const indexes = Notification.schema.indexes();
  assert.ok(indexes.some(([fields]) => fields.userId === 1 && fields.userRole === 1 && fields.createdAt === -1));
  assert.ok(indexes.some(([fields, options]) => fields.dedupeKey === 1 && options.unique && options.partialFilterExpression));
  assert.ok(Notification.schema.path('relatedAppointmentId'));
});
