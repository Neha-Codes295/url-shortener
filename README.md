# URL Shortener - Production Grade

A production-ready URL shortener service (mini Bitly clone) built with Node.js, Express, and MongoDB.

## 🚀 Features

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

## 🧱 Tech Stack

- **Node.js** - Runtime environment
- **Express** - Web framework
- **MongoDB** - Database
- **Mongoose** - ODM
- **NanoID** - Unique ID generation
- **Express Validator** - Input validation
- **Express Rate Limit** - Rate limiting
- **Helmet** - Security headers
- **CORS** - Cross-origin resource sharing

## 📁 Project Structure

```
url-shortener/
├── config/
│   └── db.js              # Database connection
├── controllers/
│   └── urlController.js   # Business logic
├── middleware/
│   ├── errorHandler.js    # Error handling
│   ├── asyncHandler.js    # Async wrapper
│   ├── logger.js          # Request logging
│   ├── rateLimiter.js     # Rate limiting
│   └── validator.js       # Input validation
├── models/
│   └── Url.js             # URL schema
├── routes/
│   └── urlRoutes.js       # API routes
├── utils/
│   ├── analyticsProcessor.js  # Analytics processing
│   ├── deviceDetector.js       # Device detection
│   └── responseFormatter.js    # Response formatting
├── server.js              # Application entry point
├── package.json
└── README.md
```

## 🛠️ Installation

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
   ```bash
   cp .env.example .env
   ```
   Edit `.env` with your configuration:
   ```env
   NODE_ENV=development
   PORT=3000
   BASE_URL=http://localhost:3000
   MONGO_URI=mongodb://localhost:27017/url-shortener
   CORS_ORIGIN=*
   ```

4. **Start MongoDB**
   Make sure MongoDB is running on your system or use MongoDB Atlas.

5. **Run the application**
   ```bash
   # Development mode
   npm run dev

   # Production mode
   npm start
   ```

## 📡 API Endpoints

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
    "shortUrl": "http://localhost:3000/abc12345",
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
    "shortUrl": "http://localhost:3000/abc12345",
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
    "shortUrl": "http://localhost:3000/abc12345",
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

## 🔒 Security Features

- **Rate Limiting**: 
  - General API: 100 requests per 15 minutes
  - URL Creation: 10 requests per 15 minutes
  - Analytics: 50 requests per 15 minutes
- **Input Validation**: All inputs are validated using express-validator
- **Security Headers**: Helmet.js for security headers
- **CORS**: Configurable CORS support
- **Error Handling**: Centralized error handling with proper error messages

## 📊 Database Schema

The URL model includes:
- `originalUrl`: The original long URL
- `shortId`: Unique short identifier
- `customAlias`: Optional custom alias
- `clicks`: Total click count
- `visitHistory`: Array of visit records with:
  - Timestamp
  - IP address
  - User agent
  - Referrer
  - Device type
  - Country (can be enhanced with geolocation service)
- `expiresAt`: Optional expiration date (TTL index)
- `isActive`: Active status flag
- `createdAt` / `updatedAt`: Timestamps

**Indexes:**
- `shortId` (unique)
- `shortId + isActive` (compound)
- `originalUrl`
- `createdAt` (descending)
- `clicks` (descending)
- `expiresAt` (TTL)

## 🧪 Testing

```bash
# Run tests (when implemented)
npm test
```

## 🚀 Production Deployment

1. Set `NODE_ENV=production`
2. Use a production MongoDB instance (MongoDB Atlas recommended)
3. Set proper `BASE_URL` and `CORS_ORIGIN`
4. Use a process manager like PM2:
   ```bash
   npm install -g pm2
   pm2 start server.js --name url-shortener
   ```

## 📝 Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment (development/production) | `development` |
| `PORT` | Server port | `3000` |
| `BASE_URL` | Base URL for short links | `http://localhost:3000` |
| `MONGO_URI` | MongoDB connection string | Required |
| `CORS_ORIGIN` | CORS allowed origin | `*` |

## 🎯 Future Enhancements

- [ ] User authentication and authorization
- [ ] QR code generation
- [ ] Bulk URL shortening
- [ ] Custom domains
- [ ] Advanced analytics dashboard
- [ ] Geolocation service integration
- [ ] Link preview/metadata extraction
- [ ] Password-protected links
- [ ] Scheduled link activation/deactivation

## 📄 License

ISC

## 👤 Author

Built as a production-grade project demonstration.
