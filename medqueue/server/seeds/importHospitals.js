const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

const { seedHospitals } = require('./index');

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const run = async () => {
  const sourcePath = process.argv[2];
  if (!sourcePath) {
    throw new Error('Provide a JSON file containing the seven hospitals from the MedQueue requirements document.');
  }
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI must be configured before importing hospital records.');
  }

  const resolvedPath = path.resolve(process.cwd(), sourcePath);
  const parsed = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
  const hospitals = Array.isArray(parsed) ? parsed : parsed.hospitals;
  if (!Array.isArray(hospitals)) throw new Error('The JSON file must contain an array or a hospitals array.');

  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  const result = await seedHospitals(hospitals);
  console.log(`Upserted ${result.count} hospital records.`);
};

run()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
