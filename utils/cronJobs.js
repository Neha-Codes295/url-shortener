const cron = require('node-cron');
const { checkAndExpireUrls, deleteExpiredUrls } = require('./expiryManager');
const logger = require('../config/logger');

/**
 * Initialize all cron jobs
 */
const initializeCronJobs = () => {
  cron.schedule('0 * * * *', async () => {
    logger.info('Running hourly expiry check');
    await checkAndExpireUrls();
  }, {
    scheduled: true,
    timezone: 'UTC'
  });

  cron.schedule('0 2 * * *', async () => {
    logger.info('Running daily cleanup of expired URLs');
    try {
      const deletedCount = await deleteExpiredUrls();
      logger.info(`Daily cleanup completed. Deleted ${deletedCount} expired URLs`);
    } catch (error) {
      logger.error('Daily cleanup failed', { error: error.message });
    }
  }, {
    scheduled: true,
    timezone: 'UTC'
  });

  logger.info('Cron jobs initialized: hourly expiry check, daily cleanup at 2 AM UTC');
};

module.exports = {
  initializeCronJobs,
};
