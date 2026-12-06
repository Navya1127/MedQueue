const mongoose = require('mongoose');

const connectToDatabase = async () => {
  const mongoUri = process.env.MONGO_URI?.trim();

  if (!mongoUri) {
    console.warn('[database] MONGO_URI is missing. Add your Atlas URI to csp_project/.env. Starting the API without database-backed features.');
    return false;
  }

  try {
    await mongoose.connect(mongoUri, {
      dbName: 'medqueue',
      serverSelectionTimeoutMS: 5000,
    });

    console.info(`[database] MongoDB connected successfully to database "${mongoose.connection.name}".`);
    return true;
  } catch (error) {
    console.error('[database] MongoDB connection failed. Check the Atlas URI, database user/password, and Atlas Network Access IP allowlist.');
    console.error(`[database] Error type: ${error.name || 'ConnectionError'}. Connection details are hidden.`);
    return false;
  }
};

module.exports = { connectToDatabase };
