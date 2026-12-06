const formatResponse = (message, data = null, success = true) => ({
  success,
  message,
  data,
});

module.exports = { formatResponse };
