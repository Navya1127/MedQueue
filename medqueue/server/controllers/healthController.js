const mongoose = require('mongoose');

const getHealthStatus = (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;
  return res.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,
    message: databaseConnected ? 'MedQueue API is running.' : 'MedQueue API is running without a database connection.',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    database: databaseConnected ? 'connected' : 'disconnected',
  });
};

module.exports = { getHealthStatus };
