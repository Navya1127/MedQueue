const assert = require('node:assert/strict');
const test = require('node:test');

const { buildHospitalFilter } = require('./hospitalController');

test('builds a case-insensitive literal hospital search filter', () => {
  const filter = buildHospitalFilter({ search: 'City (North)' });
  const nameSearch = filter.$or[0].name;

  assert.equal(nameSearch.test('City (North) Hospital'), true);
  assert.equal(nameSearch.test('City X North Hospital'), false);
});

test('combines location and department filters with hospital search', () => {
  const filter = buildHospitalFilter({ search: 'General', location: 'Vijayawada', department: 'Cardiology' });

  assert.equal(filter.isActive, true);
  assert.equal(filter.$or[0].name.test('General Hospital'), true);
  assert.equal(filter.$and[0].$or[0].city.test('Vijayawada'), true);
  assert.equal(filter.departments.test('cardiology'), true);
  assert.equal(filter.departments.test('Cardiology OP'), false);
});
