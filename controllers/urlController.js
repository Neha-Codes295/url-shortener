const { nanoid } = require('nanoid');
const validUrl = require('valid-url');
const Url = require('../models/Url');
const Click = require('../models/Click');
const { successResponse, errorResponse } = require('../utils/responseFormatter');
const { urlCache } = require('../utils/cache');
const { abuseTracker, isReservedWord, isSuspiciousUrl } = require('../utils/abusePrevention');
const UAParser = require('ua-parser-js');
const geoip = require('geoip-lite');
const { generateQRCode } = require('../utils/qrGenerator');
const redisClient = require('../config/redis');
const logger = require('../config/logger');

/**
 * Create a short URL
 * POST /api/urls
 */
exports.createShortUrl = async (req, res, next) => {
  try {
    const { originalUrl, customAlias, expiresIn } = req.body;
    const clientIP = req.ip || req.connection.remoteAddress;

    const abuseCheck = abuseTracker.trackIP(clientIP);
    if (abuseCheck.blocked) {
      return errorResponse(res, 429, abuseCheck.reason);
    }

    if (!validUrl.isUri(originalUrl)) {
      return errorResponse(res, 400, 'Invalid URL format');
    }

    if (isSuspiciousUrl(originalUrl)) {
      return errorResponse(res, 400, 'URL contains suspicious patterns');
    }

    if (!customAlias) {
      const existingUrl = await Url.findOne({ 
        originalUrl,
        isActive: true,
        $or: [
          { expiresAt: null },
          { expiresAt: { $gt: new Date() } }
        ]
      });
      
      if (existingUrl) {
        return successResponse(res, 200, {
          shortUrl: existingUrl.shortUrl,
          shortId: existingUrl.shortId,
          originalUrl: existingUrl.originalUrl,
          expiresAt: existingUrl.expiresAt,
          createdAt: existingUrl.createdAt,
        }, 'URL already shortened');
      }
    }

    let shortId;
    if (customAlias) {
      if (isReservedWord(customAlias)) {
        return errorResponse(res, 400, 'Custom alias is reserved and cannot be used');
      }

      const existingAlias = await Url.findOne({ 
        $or: [
          { shortId: customAlias },
          { customAlias: customAlias }
        ],
        isActive: true
      });
      
      if (existingAlias) {
        return errorResponse(res, 409, 'Custom alias already exists');
      }
      
      shortId = customAlias;
    } else {
      let isUnique = false;
      let attempts = 0;
      const maxAttempts = 10;
      
      while (!isUnique && attempts < maxAttempts) {
        shortId = nanoid(8);
        const exists = await Url.findOne({ shortId });
        if (!exists) {
          isUnique = true;
        }
        attempts++;
      }
      
      if (!isUnique) {
        return errorResponse(res, 500, 'Failed to generate unique short ID');
      }
    }

    let expiresAt = null;
    if (expiresIn) {
      expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + parseInt(expiresIn));
    }

    const newUrl = await Url.create({
      originalUrl,
      shortId,
      customAlias: customAlias || null,
      expiresAt,
      createdBy: clientIP,
    });

    await urlCache.set(newUrl.shortId, {
      originalUrl: newUrl.originalUrl,
      isActive: newUrl.isActive,
      expiresAt: newUrl.expiresAt,
    }, 3600);

    let qrCode = null;
    try {
      qrCode = await generateQRCode(newUrl.shortUrl);
    } catch (error) {
      logger.error('QR code generation failed', { error: error.message, shortId: newUrl.shortId });
    }

    return successResponse(res, 201, {
      shortUrl: newUrl.shortUrl,
      shortId: newUrl.shortId,
      originalUrl: newUrl.originalUrl,
      expiresAt: newUrl.expiresAt,
      createdAt: newUrl.createdAt,
      qrCode: qrCode,
    }, 'URL shortened successfully');
  } catch (error) {
    next(error);
  }
};

/**
 * Redirect to original URL
 * GET /:shortId
 */
exports.redirectToOriginal = async (req, res, next) => {
  try {
    const { shortId } = req.params;
    const clientIP = req.ip || req.connection.remoteAddress;

    if (abuseTracker.isBlacklisted(clientIP)) {
      return errorResponse(res, 403, 'Access denied');
    }

    let url = null;
    const cached = await urlCache.get(shortId);

    if (cached) {
      if (cached.isActive && (!cached.expiresAt || new Date(cached.expiresAt) > new Date())) {
        url = {
          originalUrl: cached.originalUrl,
          shortId,
          isActive: cached.isActive,
          expiresAt: cached.expiresAt,
          isExpired: () => cached.expiresAt ? new Date(cached.expiresAt) < new Date() : false,
        };
      } else {
        await urlCache.delete(shortId);
      }
    }

    if (!url) {
      url = await Url.findActiveByShortId(shortId);
      if (url) {
        await urlCache.set(url.shortId, {
          originalUrl: url.originalUrl,
          isActive: url.isActive,
          expiresAt: url.expiresAt,
        }, 3600);
      }
    }

    if (!url) {
      return errorResponse(res, 404, 'Short URL not found or expired');
    }

    if (url.isExpired && url.isExpired()) {
      if (url.save) {
        url.isActive = false;
        await url.save();
      }
      urlCache.delete(`url:${shortId}`);
      return errorResponse(res, 410, 'Short URL has expired');
    }

    // Track analytics: MongoDB for detailed logs, Redis for fast counters
    const ipAddress = req.headers['x-forwarded-for']?.split(',')[0] || req.ip || req.socket.remoteAddress || null;
    const userAgent = req.get('user-agent') || null;
    const referrer = req.get('referer') || req.get('referrer') || 'Direct';
    
    const parser = new UAParser(userAgent);
    const ua = parser.getResult();
    const geo = geoip.lookup(ipAddress);
    
    // Determine device type from ua-parser
    let deviceType = 'desktop';
    if (ua.device?.type) {
      deviceType = ua.device.type.toLowerCase();
    } else if (ua.device?.model || /mobile|android|iphone/i.test(userAgent || '')) {
      deviceType = 'mobile';
    } else if (/tablet|ipad/i.test(userAgent || '')) {
      deviceType = 'tablet';
    }
    
    // Save detailed log in MongoDB (async, non-blocking)
    Click.create({
      shortCode: shortId,
      ip: ipAddress,
      country: geo?.country || 'Unknown',
      device: deviceType,
      browser: ua.browser?.name || null,
      os: ua.os?.name || null,
      referrer: referrer || 'Direct',
      userAgent: userAgent || null,
    }).catch(err => {
      logger.error('Error saving click analytics', { error: err.message, shortId });
    });

    // Increment fast counter in Redis (async, non-blocking)
    redisClient.incr(`clicks:${shortId}`).catch(err => {
      logger.error('Error incrementing Redis counter', { error: err.message, shortId });
    });

    return res.redirect(301, url.originalUrl);
  } catch (error) {
    next(error);
  }
};

/**
 * Get analytics for a short URL
 * GET /api/urls/:shortId/analytics
 */
exports.getAnalytics = async (req, res, next) => {
  try {
    const { shortId } = req.params;

    const url = await Url.findOne({ shortId });
    if (!url) {
      return errorResponse(res, 404, 'Short URL not found');
    }

    // Get total clicks from Redis (source of truth for count)
    const totalClicksRedis = await redisClient.get(`clicks:${shortId}`).catch(() => null);
    const totalClicks = totalClicksRedis ? parseInt(totalClicksRedis, 10) : 0;

    // Use MongoDB aggregation for analytics (production-grade approach)
    const analytics = await Click.aggregate([
      { $match: { shortCode: shortId } },
      {
        $group: {
          _id: null,
          uniqueVisitors: { $addToSet: '$ip' },
          clicksByDevice: {
            $push: {
              $cond: [{ $ifNull: ['$device', false] }, '$device', 'unknown']
            }
          },
          clicksByBrowser: {
            $push: {
              $cond: [{ $ifNull: ['$browser', false] }, '$browser', 'unknown']
            }
          },
          clicksByCountry: {
            $push: {
              $cond: [{ $ifNull: ['$country', false] }, '$country', 'unknown']
            }
          },
          clicksByReferrer: {
            $push: {
              $cond: [{ $ifNull: ['$referrer', false] }, '$referrer', 'direct']
            }
          },
          clicksByDate: {
            $push: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt' }
            }
          },
          clicksByHour: {
            $push: { $hour: '$createdAt' }
          }
        }
      },
      {
        $project: {
          _id: 0,
          uniqueVisitors: { $size: '$uniqueVisitors' },
          clicksByDevice: {
            $arrayToObject: {
              $map: {
                input: { $setUnion: '$clicksByDevice' },
                as: 'device',
                in: {
                  k: '$$device',
                  v: {
                    $size: {
                      $filter: {
                        input: '$clicksByDevice',
                        cond: { $eq: ['$$this', '$$device'] }
                      }
                    }
                  }
                }
              }
            }
          },
          clicksByBrowser: {
            $arrayToObject: {
              $map: {
                input: { $setUnion: '$clicksByBrowser' },
                as: 'browser',
                in: {
                  k: '$$browser',
                  v: {
                    $size: {
                      $filter: {
                        input: '$clicksByBrowser',
                        cond: { $eq: ['$$this', '$$browser'] }
                      }
                    }
                  }
                }
              }
            }
          },
          clicksByCountry: {
            $arrayToObject: {
              $map: {
                input: { $setUnion: '$clicksByCountry' },
                as: 'country',
                in: {
                  k: '$$country',
                  v: {
                    $size: {
                      $filter: {
                        input: '$clicksByCountry',
                        cond: { $eq: ['$$this', '$$country'] }
                      }
                    }
                  }
                }
              }
            }
          },
          clicksByReferrer: {
            $arrayToObject: {
              $map: {
                input: { $setUnion: '$clicksByReferrer' },
                as: 'referrer',
                in: {
                  k: '$$referrer',
                  v: {
                    $size: {
                      $filter: {
                        input: '$clicksByReferrer',
                        cond: { $eq: ['$$this', '$$referrer'] }
                      }
                    }
                  }
                }
              }
            }
          },
          clicksByDate: {
            $arrayToObject: {
              $map: {
                input: { $setUnion: '$clicksByDate' },
                as: 'date',
                in: {
                  k: '$$date',
                  v: {
                    $size: {
                      $filter: {
                        input: '$clicksByDate',
                        cond: { $eq: ['$$this', '$$date'] }
                      }
                    }
                  }
                }
              }
            }
          },
          clicksByHour: {
            $arrayToObject: {
              $map: {
                input: { $setUnion: '$clicksByHour' },
                as: 'hour',
                in: {
                  k: { $toString: '$$hour' },
                  v: {
                    $size: {
                      $filter: {
                        input: '$clicksByHour',
                        cond: { $eq: ['$$this', '$$hour'] }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    ]);

    const stats = analytics[0] || {
      uniqueVisitors: 0,
      clicksByDevice: {},
      clicksByBrowser: {},
      clicksByCountry: {},
      clicksByReferrer: {},
      clicksByDate: {},
      clicksByHour: {}
    };

    // Get recent clicks
    const recentClicks = await Click.find({ shortCode: shortId })
      .sort({ createdAt: -1 })
      .limit(50)
      .select('createdAt ip device browser referrer country os')
      .lean();

    // Get top referrers
    const topReferrers = Object.entries(stats.clicksByReferrer || {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([domain, count]) => ({ domain, count }));

    return successResponse(res, 200, {
      shortId: url.shortId,
      originalUrl: url.originalUrl,
      shortUrl: url.shortUrl,
      createdAt: url.createdAt,
      expiresAt: url.expiresAt,
      isActive: url.isActive,
      totalClicks,
      uniqueVisitors: stats.uniqueVisitors,
      clicksByDevice: stats.clicksByDevice,
      clicksByBrowser: stats.clicksByBrowser,
      clicksByCountry: stats.clicksByCountry,
      clicksByDate: stats.clicksByDate,
      clicksByHour: stats.clicksByHour,
      topReferrers,
      recentClicks,
    }, 'Analytics retrieved successfully');
  } catch (error) {
    next(error);
  }
};

/**
 * Get URL details
 * GET /api/urls/:shortId
 */
exports.getUrlDetails = async (req, res, next) => {
  try {
    const { shortId } = req.params;

    const url = await Url.findOne({ shortId });

    if (!url) {
      return errorResponse(res, 404, 'Short URL not found');
    }

    let qrCode = null;
    try {
      qrCode = await generateQRCode(url.shortUrl);
    } catch (error) {
      logger.error('QR code generation failed', { error: error.message, shortId: url.shortId });
    }

    // Get click count from Redis (source of truth)
    const totalClicksRedis = await redisClient.get(`clicks:${url.shortId}`).catch(() => null);
    const totalClicks = totalClicksRedis ? parseInt(totalClicksRedis, 10) : 0;

    return successResponse(res, 200, {
      shortId: url.shortId,
      originalUrl: url.originalUrl,
      shortUrl: url.shortUrl,
      clicks: totalClicks,
      createdAt: url.createdAt,
      expiresAt: url.expiresAt,
      isActive: url.isActive,
      isExpired: url.isExpired(),
      qrCode: qrCode,
    }, 'URL details retrieved successfully');
  } catch (error) {
    next(error);
  }
};

/**
 * Delete/Deactivate a short URL
 * DELETE /api/urls/:shortId
 */
exports.deleteUrl = async (req, res, next) => {
  try {
    const { shortId } = req.params;

    const url = await Url.findOne({ shortId });

    if (!url) {
      return errorResponse(res, 404, 'Short URL not found');
    }

    url.isActive = false;
    await url.save();

    await urlCache.delete(shortId);

    return successResponse(res, 200, null, 'URL deactivated successfully');
  } catch (error) {
    next(error);
  }
};

exports.getExpiringUrls = async (req, res, next) => {
  try {
    const { getExpiringSoon } = require('../utils/expiryManager');
    const days = parseInt(req.query.days) || 7;
    
    const expiringUrls = await getExpiringSoon(days);

    return successResponse(res, 200, {
      count: expiringUrls.length,
      days,
      urls: expiringUrls.map(url => ({
        shortId: url.shortId,
        shortUrl: `${process.env.BASE_URL || 'http://localhost:5000'}/${url.shortId}`,
        originalUrl: url.originalUrl,
        expiresAt: url.expiresAt,
        createdAt: url.createdAt,
        daysUntilExpiry: Math.ceil((new Date(url.expiresAt) - new Date()) / 86400000),
      })),
    }, 'Expiring URLs retrieved successfully');
  } catch (error) {
    next(error);
  }
};
