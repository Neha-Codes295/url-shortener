/**
 * Input Validation Middleware
 */

const { body, param, validationResult } = require('express-validator');

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      errors: errors.array().map(err => ({
        field: err.path || err.param,
        message: err.msg,
        value: err.value
      }))
    });
  }
  next();
};

const validateCreateUrl = [
  body('originalUrl')
    .trim()
    .notEmpty()
    .withMessage('Original URL is required')
    .isURL({ 
      protocols: ['http', 'https'],
      require_protocol: true 
    })
    .withMessage('Invalid URL format. Must include http:// or https://')
    .isLength({ max: 2048 })
    .withMessage('URL must be less than 2048 characters'),
  body('customAlias')
    .optional()
    .trim()
    .isLength({ min: 4, max: 20 })
    .withMessage('Custom alias must be between 4 and 20 characters')
    .matches(/^[a-z0-9_-]+$/)
    .withMessage('Custom alias can only contain lowercase letters, numbers, hyphens, and underscores'),
  body('expiresIn')
    .optional()
    .isInt({ min: 1, max: 365 })
    .withMessage('Expiration must be between 1 and 365 days'),
  handleValidationErrors
];

const validateShortId = [
  param('shortId')
    .trim()
    .notEmpty()
    .withMessage('Short ID is required')
    .isLength({ min: 4, max: 20 })
    .withMessage('Short ID must be between 4 and 20 characters')
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Short ID contains invalid characters'),
  handleValidationErrors
];

module.exports = {
  validateCreateUrl,
  validateShortId,
  handleValidationErrors,
};
