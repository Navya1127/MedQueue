'use strict';

const LOCAL_CLIENT_ORIGIN = 'http://localhost:5173';

const getClientOrigin = (env = process.env) => {
  const configuredOrigin = typeof env.CLIENT_URL === 'string'
    ? env.CLIENT_URL.trim()
    : '';
  const isProduction = env.NODE_ENV === 'production';

  if (!configuredOrigin) {
    if (isProduction) {
      throw new Error('CLIENT_URL must be configured for production.');
    }

    return LOCAL_CLIENT_ORIGIN;
  }

  let parsedOrigin;
  try {
    parsedOrigin = new URL(configuredOrigin);
  } catch {
    throw new Error('CLIENT_URL must be a valid origin.');
  }

  const isOriginOnly = parsedOrigin.origin === configuredOrigin
    && parsedOrigin.pathname === '/'
    && parsedOrigin.search === ''
    && parsedOrigin.hash === '';

  if (!isOriginOnly || !['http:', 'https:'].includes(parsedOrigin.protocol)) {
    throw new Error('CLIENT_URL must contain only an HTTP or HTTPS origin.');
  }

  if (isProduction && parsedOrigin.protocol !== 'https:') {
    throw new Error('CLIENT_URL must use HTTPS in production.');
  }

  return parsedOrigin.origin;
};

module.exports = { getClientOrigin };
