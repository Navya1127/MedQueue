const assert = require('node:assert/strict');
const test = require('node:test');

const { validateHospitalSeed } = require('./index');

const buildHospitals = () => Array.from({ length: 7 }, (_, index) => ({
  slug: `fixture-hospital-${index + 1}`,
  name: `Fixture ${index + 1}`,
  city: 'Fixture City',
  district: 'Fixture District',
  departments: ['Fixture Department'],
}));

test('accepts seven complete hospitals with unique identifiers', () => {
  assert.doesNotThrow(() => validateHospitalSeed(buildHospitals()));
});

test('rejects a seed that does not contain exactly seven hospitals', () => {
  assert.throws(() => validateHospitalSeed([]), /exactly seven hospitals/);
});

test('rejects records without departments', () => {
  const hospitals = buildHospitals();
  hospitals[0].departments = [];
  assert.throws(() => validateHospitalSeed(hospitals), /must include its departments/);
});

test('rejects duplicate hospital slugs', () => {
  const hospitals = buildHospitals();
  hospitals[1].slug = hospitals[0].slug;
  assert.throws(() => validateHospitalSeed(hospitals), /Duplicate hospital slug/);
});
