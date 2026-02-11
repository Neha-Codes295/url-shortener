const express = require('express');
const router = express.Router();
const {
  createShortUrl,
  redirectToOriginal,
  getAnalytics,
  getUrlDetails,
  deleteUrl,
  getExpiringUrls,
} = require('../controllers/urlController');
const { validateCreateUrl, validateShortId } = require('../middleware/validator');
const { createUrlLimiter, analyticsLimiter, redirectLimiter } = require('../middleware/rateLimiter');
const asyncHandler = require('../middleware/asyncHandler');

/**
 * @swagger
 * /api/urls:
 *   post:
 *     summary: Create a short URL
 *     tags: [URLs]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateUrlRequest'
 *     responses:
 *       201:
 *         description: URL shortened successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   $ref: '#/components/schemas/Url'
 *       400:
 *         description: Invalid request
 */
router.post(
  '/api/urls',
  createUrlLimiter,
  validateCreateUrl,
  asyncHandler(createShortUrl)
);

/**
 * @swagger
 * /api/urls/{shortId}:
 *   get:
 *     summary: Get URL details
 *     tags: [URLs]
 *     parameters:
 *       - in: path
 *         name: shortId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: URL details
 *       404:
 *         description: URL not found
 */
router.get(
  '/api/urls/:shortId',
  validateShortId,
  asyncHandler(getUrlDetails)
);

/**
 * @swagger
 * /api/urls/{shortId}/analytics:
 *   get:
 *     summary: Get analytics for a short URL
 *     tags: [Analytics]
 *     parameters:
 *       - in: path
 *         name: shortId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Analytics data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Analytics'
 */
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

router.get(
  '/api/urls/expiring',
  asyncHandler(getExpiringUrls)
);

// Redirect route (must be last to avoid conflicts)
router.get(
  '/:shortId',
  redirectLimiter,
  validateShortId,
  asyncHandler(redirectToOriginal)
);

module.exports = router;
