const { createClient } = require('redis');
const logger = require('./logger');

const client = createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379',
});

client.on('error', (err) => {
  logger.error('Redis client error', { error: err.message });
});

client.on('connect', () => {
  logger.info('Redis client connected');
});

if (process.env.NODE_ENV !== 'test') {
  client.connect().catch((err) => {
    logger.error('Redis connection failed', { error: err.message });
  });
}

module.exports = client;
