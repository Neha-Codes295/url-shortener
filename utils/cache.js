const redisClient = require('../config/redis');
const logger = require('../config/logger');

const urlCache = {
  async set(key, value, ttl = 3600) {
    try {
      const serialized = JSON.stringify(value);
      await redisClient.setEx(`url:${key}`, ttl, serialized);
    } catch (error) {
      logger.error('Redis cache set error', { error: error.message, key });
    }
  },

  async get(key) {
    try {
      const cached = await redisClient.get(`url:${key}`);
      if (cached) {
        return JSON.parse(cached);
      }
      return null;
    } catch (error) {
      logger.error('Redis cache get error', { error: error.message, key });
      return null;
    }
  },

  async delete(key) {
    try {
      await redisClient.del(`url:${key}`);
    } catch (error) {
      logger.error('Redis cache delete error', { error: error.message, key });
    }
  },

  async has(key) {
    try {
      const exists = await redisClient.exists(`url:${key}`);
      return exists === 1;
    } catch (error) {
      logger.error('Redis cache has error', { error: error.message, key });
      return false;
    }
  },
};

module.exports = {
  urlCache,
};
