const express = require('express');
const router = express.Router();
const Click = require('../models/Click');
const Url = require('../models/Url');
const { successResponse, errorResponse } = require('../utils/responseFormatter');
const asyncHandler = require('../middleware/asyncHandler');
const redisClient = require('../config/redis');

router.get('/:shortCode', asyncHandler(async (req, res) => {
  const { shortCode } = req.params;

  // Verify short code exists
  const url = await Url.findOne({ shortId: shortCode });
  if (!url) {
    return errorResponse(res, 404, 'Short URL not found');
  }

  // Get total clicks from Redis (source of truth for count)
  const totalClicksRedis = await redisClient.get(`clicks:${shortCode}`).catch(() => null);
  const totalClicks = totalClicksRedis ? parseInt(totalClicksRedis, 10) : 0;

  // Use MongoDB aggregation for analytics (production-grade approach)
  const analytics = await Click.aggregate([
    { $match: { shortCode } },
    {
      $group: {
        _id: null,
        uniqueVisitors: { $addToSet: '$ip' },
        clicksByDevice: { $push: { $ifNull: ['$device', 'unknown'] } },
        clicksByBrowser: { $push: { $ifNull: ['$browser', 'unknown'] } },
        clicksByCountry: { $push: { $ifNull: ['$country', 'unknown'] } },
        clicksByReferrer: { $push: { $ifNull: ['$referrer', 'direct'] } },
        clicksByDate: {
          $push: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }
        },
        clicksByHour: { $push: { $hour: '$createdAt' } }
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
  const recentClicks = await Click.find({ shortCode })
    .sort({ createdAt: -1 })
    .limit(50)
    .select('createdAt ip device browser referrer country os')
    .lean();

  // Get top referrers
  const topReferrers = Object.entries(stats.clicksByReferrer || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([domain, count]) => ({ domain, count }));

  // Get all logs (limited)
  const logs = await Click.find({ shortCode })
    .sort({ createdAt: -1 })
    .limit(1000)
    .lean();

  return successResponse(res, 200, {
    shortCode,
    totalClicks,
    uniqueVisitors: stats.uniqueVisitors,
    clicksByDevice: stats.clicksByDevice,
    clicksByBrowser: stats.clicksByBrowser,
    clicksByCountry: stats.clicksByCountry,
    clicksByReferrer: stats.clicksByReferrer,
    clicksByDate: stats.clicksByDate,
    clicksByHour: stats.clicksByHour,
    topReferrers,
    recentClicks,
    logs: logs.map(click => ({
      timestamp: click.createdAt,
      ip: click.ip,
      device: click.device,
      browser: click.browser,
      referrer: click.referrer,
      country: click.country,
      os: click.os,
      userAgent: click.userAgent,
    })),
  }, 'Analytics retrieved successfully');
}));

router.get('/:shortCode/summary', asyncHandler(async (req, res) => {
  const { shortCode } = req.params;

  // Verify short code exists
  const url = await Url.findOne({ shortId: shortCode });
  if (!url) {
    return errorResponse(res, 404, 'Short URL not found');
  }

  // Get total clicks from Redis (source of truth)
  const totalClicksRedis = await redisClient.get(`clicks:${shortCode}`).catch(() => null);
  const totalClicks = totalClicksRedis ? parseInt(totalClicksRedis, 10) : 0;
  
  // Get unique IPs from MongoDB using aggregation
  const uniqueIPs = await Click.distinct('ip', { shortCode, ip: { $ne: null } });

  return successResponse(res, 200, {
    shortCode,
    totalClicks,
    uniqueVisitors: uniqueIPs.length,
  }, 'Summary retrieved successfully');
}));

module.exports = router;
