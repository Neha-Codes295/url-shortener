const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'URL Shortener API',
      version: '1.0.0',
      description: 'Production-grade URL shortener API with analytics tracking, caching, and abuse prevention',
      contact: {
        name: 'API Support',
      },
    },
    servers: [
      {
        url: process.env.BASE_URL || 'http://localhost:5000',
        description: 'Development server',
      },
    ],
    components: {
      schemas: {
        Url: {
          type: 'object',
          properties: {
            shortId: {
              type: 'string',
              description: 'Short identifier for the URL',
            },
            originalUrl: {
              type: 'string',
              description: 'Original long URL',
            },
            shortUrl: {
              type: 'string',
              description: 'Complete short URL',
            },
            clicks: {
              type: 'number',
              description: 'Total number of clicks',
            },
            createdAt: {
              type: 'string',
              format: 'date-time',
            },
            expiresAt: {
              type: 'string',
              format: 'date-time',
              nullable: true,
            },
            isActive: {
              type: 'boolean',
            },
          },
        },
        CreateUrlRequest: {
          type: 'object',
          required: ['originalUrl'],
          properties: {
            originalUrl: {
              type: 'string',
              example: 'https://example.com/very/long/url',
            },
            customAlias: {
              type: 'string',
              example: 'my-link',
              description: 'Optional custom alias (4-20 characters)',
            },
            expiresIn: {
              type: 'number',
              example: 30,
              description: 'Optional expiration in days (1-365)',
            },
          },
        },
        Analytics: {
          type: 'object',
          properties: {
            totalClicks: {
              type: 'number',
            },
            uniqueVisitors: {
              type: 'number',
            },
            clicksByDate: {
              type: 'object',
            },
            clicksByDevice: {
              type: 'object',
            },
            clicksByCountry: {
              type: 'object',
            },
            clickVelocity: {
              type: 'object',
            },
            bounceRate: {
              type: 'number',
            },
            conversionRate: {
              type: 'number',
            },
          },
        },
      },
    },
  },
  apis: ['./routes/*.js', './controllers/*.js'],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
