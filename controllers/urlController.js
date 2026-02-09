const { nanoid } = require('nanoid');
const validUrl = require('valid-url');
const Url = require('../models/Url');
const { successResponse, errorResponse } = require('../utils/responseFormatter');
const { processAnalytics } = require('../utils/analyticsProcessor');
const { detectDevice } = require('../utils/deviceDetector');

/**
 * Create a short URL
 * POST /api/urls
 */
exports.createShortUrl = async (req, res, next) => {
  try {
    const { originalUrl, customAlias, expiresIn } = req.body;

    if (!validUrl.isUri(originalUrl)) {
      return errorResponse(res, 400, 'Invalid URL format');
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
      createdBy: req.ip,
    });

    return successResponse(res, 201, {
      shortUrl: newUrl.shortUrl,
      shortId: newUrl.shortId,
      originalUrl: newUrl.originalUrl,
      expiresAt: newUrl.expiresAt,
      createdAt: newUrl.createdAt,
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

    const url = await Url.findActiveByShortId(shortId);

    if (!url) {
      return errorResponse(res, 404, 'Short URL not found or expired');
    }

    // Check if expired
    if (url.isExpired()) {
      url.isActive = false;
      await url.save();
      return errorResponse(res, 410, 'Short URL has expired');
    }

    const ipAddress = req.ip || req.connection.remoteAddress || null;
    const userAgent = req.get('user-agent') || null;
    const referrer = req.get('referer') || req.get('referrer') || null;
    const device = detectDevice(userAgent);
    const country = null;

    url.clicks += 1;
    url.visitHistory.push({
      timestamp: new Date(),
      ipAddress,
      userAgent,
      referrer,
      device,
      country,
    });

    url.save().catch(err => {
      console.error('Error saving analytics:', err);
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

    const analytics = processAnalytics(url);

    return successResponse(res, 200, {
      shortId: url.shortId,
      originalUrl: url.originalUrl,
      shortUrl: url.shortUrl,
      createdAt: url.createdAt,
      expiresAt: url.expiresAt,
      isActive: url.isActive,
      ...analytics,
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

    return successResponse(res, 200, {
      shortId: url.shortId,
      originalUrl: url.originalUrl,
      shortUrl: url.shortUrl,
      clicks: url.clicks,
      createdAt: url.createdAt,
      expiresAt: url.expiresAt,
      isActive: url.isActive,
      isExpired: url.isExpired(),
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

    return successResponse(res, 200, null, 'URL deactivated successfully');
  } catch (error) {
    next(error);
  }
};
