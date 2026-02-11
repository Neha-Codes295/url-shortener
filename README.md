# URL Shortener API - Production Grade

A production-ready URL shortener microservice built with Node.js, Express.js, MongoDB, and Redis. Features include Redis caching, real-time analytics tracking, rate limiting, comprehensive logging, background jobs, API documentation, and Dockerized deployment.

## 📚 Documentation

- **[SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md)** - High-level system architecture, scalability considerations, and performance analysis
- **[WORKFLOW.md](./WORKFLOW.md)** - Detailed application workflow and data flow diagrams

## 🏗️ Architecture

```
┌─────────────┐
│   Client    │
└──────┬──────┘
       │
┌──────▼─────────────────────────────────┐
│         Express Server                 │
│  ┌─────────────────────────────────┐  │
│  │  Rate Limiting (10/min per IP)  │  │
│  └─────────────────────────────────┘  │
│  ┌─────────────────────────────────┐  │
│  │  Validation & Error Handling    │  │
│  └─────────────────────────────────┘  │
│  ┌─────────────────────────────────┐  │
│  │  Controllers → Services         │  │
│  └─────────────────────────────────┘  │
└──────┬─────────────────────────────────┘
       │
   ┌───┴───┐
   │       │
┌──▼──┐ ┌─▼────┐
│Redis│ │MongoDB│
│Cache│ │  DB   │
└─────┘ └──────┘
```

## 🎯 Key Features

## Features

- **REST API Design**: Clean, well-structured RESTful endpoints
- **Clean DB Schema**: Optimized MongoDB schema with proper indexes
- **Redirection Handling**: Fast 301 redirects with analytics tracking
- **Analytics Tracking**: Comprehensive analytics including:
  - Total clicks and unique visitors
  - Clicks by date, device, and country
  - Top referrers
  - Recent visit history
- **Production Features**:
  - Rate limiting
  - Input validation
  - Error handling
  - Security headers (Helmet)
  - CORS support
  - Request logging
  - URL expiration
  - Custom aliases

## Tech Stack

- **Node.js** - Runtime environment
- **Express** - Web framework
- **MongoDB** - Database
- **Mongoose** - ODM
- **NanoID** - Unique ID generation
- **Express Validator** - Input validation
- **Express Rate Limit** - Rate limiting
- **Helmet** - Security headers
- **CORS** - Cross-origin resource sharing

## Project Structure

```
url-shortener/
├── config/
│   ├── db.js              # MongoDB connection
│   ├── logger.js          # Winston logger configuration
│   ├── redis.js           # Redis client configuration
│   └── swagger.js         # API documentation setup
├── controllers/
│   └── urlController.js   # Business logic handlers
├── middleware/
│   ├── asyncHandler.js    # Async error wrapper
│   ├── errorHandler.js    # Centralized error handling
│   ├── rateLimiter.js     # Rate limiting configuration
│   └── validator.js       # Input validation rules
├── models/
│   ├── Click.js           # Click analytics model
│   └── Url.js             # URL model
├── routes/
│   ├── analytics.js       # Analytics endpoints
│   └── urlRoutes.js       # URL management endpoints
├── utils/
│   ├── abusePrevention.js # Abuse detection utilities
│   ├── cache.js           # Redis cache wrapper
│   ├── cronJobs.js        # Background job scheduler
│   ├── expiryManager.js   # URL expiration logic
│   ├── qrGenerator.js     # QR code generation
│   └── responseFormatter.js # Response formatting utilities
├── public/
│   ├── dashboard.html     # Analytics dashboard
│   ├── dashboard.js       # Dashboard JavaScript
│   ├── index.html         # Frontend interface
│   └── script.js          # Frontend JavaScript
├── server.js              # Application entry point
├── docker-compose.yml     # Docker services configuration
├── Dockerfile             # Docker image configuration
├── .env.example           # Environment variables template
├── package.json
├── README.md
├── SYSTEM_DESIGN.md       # System architecture documentation
└── WORKFLOW.md            # Application workflow documentation
```

## Installation

### Prerequisites
- Node.js (v18 or higher)
- MongoDB (local or MongoDB Atlas)
- Redis (local or Redis Cloud)

### Step-by-Step Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd url-shortener
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   
   Copy the example environment file and configure it:
   ```bash
   cp .env.example .env
   ```
   
   Then edit `.env` with your configuration:
   ```env
   NODE_ENV=development
   PORT=5000
   BASE_URL=http://localhost:5000
   MONGO_URI=mongodb://localhost:27017/url-shortener
   REDIS_URL=redis://localhost:6379
   CORS_ORIGIN=*
   LOG_LEVEL=info
   ```

   **For MongoDB Atlas (Cloud):**
   ```env
   MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/url-shortener?retryWrites=true&w=majority
   ```

   **For Redis Cloud:**
   ```env
   REDIS_URL=redis://username:password@host:port
   ```

4. **Start MongoDB and Redis**

   **Option A: Using Docker (Recommended)**
   ```bash
   docker-compose up mongo redis -d
   ```

   **Option B: Local Installation**
   - **MongoDB**: Download from mongodb.com or use `brew install mongodb-community` (Mac)
   - **Redis**: Download from redis.io or use `brew install redis` (Mac)

5. **Run the application**
   ```bash
   # Development mode (with auto-reload)
   npm run dev

   # Production mode
   npm start
   ```

   You should see:
   ```
   MongoDB Connected: localhost:27017
   Redis Client Connected
   Server running in development mode on port 3000
   ```

## Quick Testing

### Method 1: Frontend Interface
1. Open browser: `http://localhost:5000`
2. Enter a URL and click "Shorten URL"
3. Test the shortened link

### Method 2: API Testing with cURL

**Create Short URL:**
```bash
curl -X POST http://localhost:5000/api/urls \
  -H "Content-Type: application/json" \
  -d '{"originalUrl": "https://google.com", "customAlias": "test-link"}'
```

**Get URL Details:**
```bash
curl http://localhost:3000/api/urls/test-link
```

**Get Analytics:**
```bash
curl http://localhost:5000/api/urls/test-link/analytics
```

**Test Redirect:**
```bash
curl -L http://localhost:5000/test-link
```

**Health Check:**
```bash
curl http://localhost:5000/health
```

### Method 3: Analytics Dashboard
Visit `http://localhost:5000/dashboard` for the interactive analytics dashboard.

### Method 4: API Documentation
Visit `http://localhost:5000/api-docs` for interactive Swagger documentation.

For detailed testing instructions, see [TESTING.md](./TESTING.md).

## API Endpoints

### Create Short URL
```http
POST /api/urls
Content-Type: application/json

{
  "originalUrl": "https://example.com/very/long/url",
  "customAlias": "my-link",  // Optional
  "expiresIn": 30            // Optional: days until expiration
}
```

**Response:**
```json
{
  "success": true,
  "message": "URL shortened successfully",
  "data": {
    "shortUrl": "http://localhost:5000/abc12345",
    "shortId": "abc12345",
    "originalUrl": "https://example.com/very/long/url",
    "expiresAt": "2024-02-15T00:00:00.000Z",
    "createdAt": "2024-01-15T00:00:00.000Z"
  }
}
```

### Get URL Details
```http
GET /api/urls/:shortId
```

**Response:**
```json
{
  "success": true,
  "message": "URL details retrieved successfully",
  "data": {
    "shortId": "abc12345",
    "originalUrl": "https://example.com/very/long/url",
    "shortUrl": "http://localhost:5000/abc12345",
    "clicks": 42,
    "createdAt": "2024-01-15T00:00:00.000Z",
    "expiresAt": null,
    "isActive": true,
    "isExpired": false
  }
}
```

### Get Analytics
```http
GET /api/urls/:shortId/analytics
```

**Response:**
```json
{
  "success": true,
  "message": "Analytics retrieved successfully",
  "data": {
    "shortId": "abc12345",
    "originalUrl": "https://example.com/very/long/url",
    "shortUrl": "http://localhost:5000/abc12345",
    "totalClicks": 42,
    "uniqueVisitors": 15,
    "clicksByDate": {
      "2024-01-15": 10,
      "2024-01-16": 20,
      "2024-01-17": 12
    },
    "clicksByDevice": {
      "desktop": 25,
      "mobile": 15,
      "tablet": 2
    },
    "clicksByCountry": {
      "US": 30,
      "UK": 8,
      "CA": 4
    },
    "topReferrers": [
      { "domain": "google.com", "count": 20 },
      { "domain": "twitter.com", "count": 10 }
    ],
    "recentVisits": [...]
  }
}
```

### Delete/Deactivate URL
```http
DELETE /api/urls/:shortId
```

**Response:**
```json
{
  "success": true,
  "message": "URL deactivated successfully"
}
```

### Redirect to Original URL
```http
GET /:shortId
```
Returns a 301 redirect to the original URL.

### Health Check
```http
GET /health
```

## Security Features

- **Rate Limiting**: 
  - General API: 100 requests per 15 minutes per IP
  - URL Creation: **10 requests per minute per IP** (prevents abuse)
  - Analytics: 50 requests per 15 minutes per IP
  - Redirects: 100 requests per minute per IP
  - Failed requests don't count toward limits (better UX)
  - Rate limit headers included in responses
- **Input Validation**: All inputs are validated using express-validator
- **Security Headers**: Helmet.js for security headers
- **CORS**: Configurable CORS support
- **Error Handling**: Centralized error handling with proper error messages
- **Automated Cleanup**: 
  - Hourly: Deactivate expired URLs
  - Daily (2 AM UTC): Permanently delete expired URLs (7+ days old)
  - Automatic cache cleanup

## Database Schema

### URL Model
- `originalUrl`: The original long URL
- `shortId`: Unique short identifier
- `customAlias`: Optional custom alias
- `expiresAt`: Optional expiration date (TTL index)
- `isActive`: Active status flag
- `createdAt` / `updatedAt`: Timestamps

### Click Model (Analytics)
- `shortCode`: Reference to the short URL
- `ip`: Visitor IP address
- `device`: Device type (desktop, mobile, tablet)
- `browser`: Browser name
- `os`: Operating system
- `country`: Country code (from IP geolocation)
- `referrer`: Referrer URL
- `userAgent`: Full user agent string
- `createdAt`: Click timestamp

**Note:** Click counts are stored in Redis for fast reads. Detailed analytics are stored in MongoDB using a normalized Click collection to avoid document bloat.

**Indexes:**
- `shortId` (unique)
- `shortId + isActive` (compound)
- `originalUrl`
- `createdAt` (descending)
- `clicks` (descending)
- `expiresAt` (TTL)

## Testing

```bash
# Run tests (when implemented)
npm test
```

## Production Deployment

1. Set `NODE_ENV=production`
2. Use a production MongoDB instance (MongoDB Atlas recommended)
3. Set proper `BASE_URL` and `CORS_ORIGIN`
4. Use a process manager like PM2:
   ```bash
   npm install -g pm2
   pm2 start server.js --name url-shortener
   ```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment (development/production) | `development` |
| `PORT` | Server port | `3000` |
| `BASE_URL` | Base URL for short links | `http://localhost:5000` |
| `MONGO_URI` | MongoDB connection string | Required |
| `CORS_ORIGIN` | CORS allowed origin | `*` |

## Future Enhancements

- [ ] User authentication and authorization
- [ ] QR code generation
- [ ] Bulk URL shortening
- [ ] Custom domains
- [ ] Advanced analytics dashboard
- [ ] Geolocation service integration
- [ ] Link preview/metadata extraction
- [ ] Password-protected links
- [ ] Scheduled link activation/deactivation

## License

ISC

## Author

Built as a production-grade project demonstration.
