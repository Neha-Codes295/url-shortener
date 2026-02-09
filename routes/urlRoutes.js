const express = require('express');
const router = express.Router();
const {
  createShortUrl,
  redirectToOriginal,
  getAnalytics,
  getUrlDetails,
  deleteUrl,
} = require('../controllers/urlController');
const { validateCreateUrl, validateShortId } = require('../middleware/validator');
const { createUrlLimiter, analyticsLimiter } = require('../middleware/rateLimiter');
const asyncHandler = require('../middleware/asyncHandler');

// API Routes (with /api prefix)
router.post(
  '/api/urls',
  createUrlLimiter,
  validateCreateUrl,
  asyncHandler(createShortUrl)
);

router.get(
  '/api/urls/:shortId',
  validateShortId,
  asyncHandler(getUrlDetails)
);

router.get(
  '/api/urls/:shortId/analytics',
  analyticsLimiter,
  validateShortId,
  asyncHandler(getAnalytics)
);

router.delete(
  '/api/urls/:shortId',
  validateShortId,
  asyncHandler(deleteUrl)
);

// Redirect route (must be last to avoid conflicts)
router.get(
  '/:shortId',
  validateShortId,
  asyncHandler(redirectToOriginal)
);

module.exports = router;
