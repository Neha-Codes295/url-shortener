const Url = require('../models/Url');
const { urlCache } = require('./cache');
const logger = require('../config/logger');

/**
 * Check and deactivate expired URLs
 */
const checkAndExpireUrls = async () => {
  try {
    const now = new Date();
    const expiredUrls = await Url.find({
      isActive: true,
      expiresAt: { $lte: now }
    });

    if (expiredUrls.length > 0) {
      await Url.updateMany(
        { _id: { $in: expiredUrls.map(u => u._id) } },
        { $set: { isActive: false } }
      );

      for (const url of expiredUrls) {
        await urlCache.delete(url.shortId);
      }

      logger.info(`Deactivated ${expiredUrls.length} expired URLs`);
    }
  } catch (error) {
    logger.error('Error in expiry check', { error: error.message });
  }
};

/**
 * Delete expired URLs permanently (runs daily via cron)
 */
const deleteExpiredUrls = async () => {
  try {
    const now = new Date();
    
    // Find URLs that expired more than 7 days ago (grace period)
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    const expiredUrls = await Url.find({
      isActive: false,
      expiresAt: { $lte: sevenDaysAgo }
    });

    if (expiredUrls.length > 0) {
      const deletedCount = await Url.deleteMany({
        _id: { $in: expiredUrls.map(u => u._id) }
      });

      // Clean up cache
      for (const url of expiredUrls) {
        await urlCache.delete(url.shortId);
      }

      logger.info(`Deleted ${deletedCount.deletedCount} expired URLs (expired more than 7 days ago)`);
      return deletedCount.deletedCount;
    }

    return 0;
  } catch (error) {
    logger.error('Error deleting expired URLs', { error: error.message });
    throw error;
  }
};

/**
 * Get URLs expiring soon
 */
const getExpiringSoon = async (days = 7) => {
  try {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + days);
    
    const expiringUrls = await Url.find({
      isActive: true,
      expiresAt: { $gte: new Date(), $lte: futureDate }
    }).select('shortId originalUrl expiresAt createdAt');

    return expiringUrls;
  } catch (error) {
    logger.error('Error fetching expiring URLs', { error: error.message });
    return [];
  }
};

module.exports = {
  checkAndExpireUrls,
  deleteExpiredUrls,
  getExpiringSoon,
};
