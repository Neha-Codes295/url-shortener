# URL Shortener - Application Workflow

## 📋 Table of Contents
1. [Architecture Overview](#architecture-overview)
2. [Request Flow](#request-flow)
3. [URL Creation Workflow](#url-creation-workflow)
4. [Redirect Workflow](#redirect-workflow)
5. [Analytics Workflow](#analytics-workflow)
6. [Data Flow](#data-flow)
7. [Background Jobs](#background-jobs)

---

## 🏗️ Architecture Overview

```
┌─────────────┐
│   Client    │
└──────┬──────┘
       │
┌──────▼─────────────────────────────────┐
│         Express Server                 │
│  ┌─────────────────────────────────┐  │
│  │  Middleware Stack                │  │
│  │  - Helmet (Security)             │  │
│  │  - CORS                          │  │
│  │  - Rate Limiting                 │  │
│  │  - Body Parser                   │  │
│  │  - Morgan (HTTP Logging)         │  │
│  └─────────────────────────────────┘  │
│  ┌─────────────────────────────────┐  │
│  │  Routes                          │  │
│  │  - /api/urls                     │  │
│  │  - /api/analytics                │  │
│  │  - /:shortId (redirect)          │  │
│  │  - /dashboard                    │  │
│  └─────────────────────────────────┘  │
│  ┌─────────────────────────────────┐  │
│  │  Controllers                    │  │
│  │  - Business Logic               │  │
│  │  - Validation                   │  │
│  │  - Error Handling               │  │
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

---

## 🔄 Request Flow

### General Request Flow

```
1. Client Request
   ↓
2. Express Middleware Stack
   ├─ Helmet (Security Headers)
   ├─ CORS (Cross-Origin)
   ├─ Body Parser (JSON/URL-encoded)
   ├─ Rate Limiting (Per IP)
   └─ Morgan (HTTP Logging)
   ↓
3. Route Handler
   ↓
4. Controller Function
   ├─ Input Validation
   ├─ Business Logic
   ├─ Database Operations
   ├─ Cache Operations
   └─ Response Formatting
   ↓
5. Response to Client
```

---

## 🔗 URL Creation Workflow

### POST /api/urls

```
1. Client sends POST request with:
   {
     "originalUrl": "https://example.com/very/long/url",
     "customAlias": "my-link" (optional),
     "expiresIn": 30 (optional, days)
   }
   ↓
2. Rate Limiting Check
   - Check if IP exceeded 10 requests/minute
   - If exceeded → 429 Too Many Requests
   ↓
3. Input Validation (express-validator)
   - Validate URL format
   - Validate custom alias (if provided)
   - Validate expiration (if provided)
   ↓
4. Abuse Prevention Check
   - Check if IP is blacklisted
   - Check if URL is suspicious
   - Check if custom alias is reserved word
   ↓
5. Check for Existing URL
   - If no custom alias: Check if same originalUrl exists
   - If exists and active → Return existing short URL
   ↓
6. Generate Short ID
   - If custom alias: Use provided alias
   - If not: Generate unique 8-character NanoID
   ↓
7. Create URL Document in MongoDB
   {
     originalUrl: "...",
     shortId: "abc12345",
     customAlias: "my-link" (if provided),
     expiresAt: Date (if expiresIn provided),
     isActive: true,
     createdBy: IP address
   }
   ↓
8. Cache in Redis
   - Key: "url:abc12345"
   - Value: { originalUrl, isActive, expiresAt }
   - TTL: 3600 seconds (1 hour)
   ↓
9. Generate QR Code
   - Generate QR code image as data URL
   ↓
10. Return Response
    {
      "success": true,
      "data": {
        "shortUrl": "http://localhost:5000/abc12345",
        "shortId": "abc12345",
        "qrCode": "data:image/png;base64,..."
      }
    }
```

---

## 🔀 Redirect Workflow

### GET /:shortId

```
1. Client requests short URL
   GET http://localhost:5000/abc12345
   ↓
2. Rate Limiting Check
   - Check redirect limiter (100/minute per IP)
   ↓
3. Check Abuse Prevention
   - Check if IP is blacklisted
   ↓
4. Check Redis Cache
   - Look for "url:abc12345"
   - If found and valid → Use cached data
   - If not found → Query MongoDB
   ↓
5. Query MongoDB (if not cached)
   - Find URL by shortId
   - Check if isActive = true
   - Check if not expired
   ↓
6. Validate URL Status
   - If not found → 404 Not Found
   - If expired → 410 Gone
   - If inactive → 404 Not Found
   ↓
7. Track Analytics (Async, Non-blocking - Does NOT block redirect)
   ├─ Extract Visitor Data:
   │  ├─ IP Address (from x-forwarded-for header)
   │  ├─ User Agent
   │  ├─ Referrer
   │  └─ Timestamp
   ├─ Parse User Agent (ua-parser-js):
   │  ├─ Browser name
   │  ├─ OS name
   │  └─ Device type (desktop/mobile/tablet)
   ├─ Geo-location (geoip-lite):
   │  └─ Country (from IP)
   ├─ Save to MongoDB (Click model - async, fire-and-forget):
   │  {
   │    shortCode: "abc12345",
   │    ip: "192.168.1.1",
   │    device: "desktop",
   │    browser: "Chrome",
   │    os: "Windows",
   │    country: "US",
   │    referrer: "google.com"
   │  }
   └─ Increment Redis Counter (async, fire-and-forget):
      - Key: "clicks:abc12345"
      - Increment by 1
   ↓
8. Redirect to Original URL (IMMEDIATE - no waiting for analytics)
    - Status: 301 Moved Permanently
    - Location: Original URL
    - Cache remains valid (TTL handles expiration)
```

**Note:** Analytics tracking happens asynchronously and does not block the redirect, ensuring fast response times.

---

## 📊 Analytics Workflow

### GET /api/analytics/:shortCode

```
1. Client requests analytics
   GET /api/analytics/abc12345
   ↓
2. Rate Limiting Check
   - Analytics limiter (50 requests/15 minutes)
   ↓
3. Verify Short Code Exists
   - Query MongoDB for URL with shortId
   - If not found → 404 Not Found
   ↓
4. Get Total Clicks from Redis
   - Key: "clicks:abc12345"
   - Fast O(1) operation
   ↓
5. Get Detailed Logs from MongoDB
   - Query Click collection
   - Filter by shortCode
   - Sort by createdAt (descending)
   - Limit to last 1000 clicks
   ↓
6. Process Analytics Data
   ├─ Calculate Statistics:
   │  ├─ Total clicks (from Redis)
   │  ├─ Unique visitors (distinct IPs)
   │  ├─ Clicks by device (group by device)
   │  ├─ Clicks by browser (group by browser)
   │  ├─ Clicks by country (group by country)
   │  └─ Clicks by referrer (group by referrer)
   ├─ Recent Clicks:
   │  └─ Last 50 clicks with full details
   └─ All Clicks:
      └─ Full click history (up to 1000)
   ↓
7. Cache Analytics (Optional)
   - Key: "analytics:abc12345"
   - TTL: 300 seconds (5 minutes)
   ↓
8. Return Response
   {
     "success": true,
     "data": {
       "totalClicks": 42,
       "uniqueVisitors": 15,
       "clicksByDevice": { "desktop": 25, "mobile": 15 },
       "clicksByBrowser": { "Chrome": 30, "Firefox": 8 },
       "clicksByCountry": { "US": 30, "UK": 8 },
       "clicksByReferrer": { "google.com": 20, "direct": 12 },
       "recentClicks": [...],
       "logs": [...]
     }
   }
```

---

## 💾 Data Flow

### URL Creation Data Flow

```
Client Request
    ↓
Controller (urlController.js)
    ↓
┌─────────────────┬─────────────────┐
│                 │                 │
MongoDB           Redis Cache       QR Generator
(Url Model)       (url:shortId)     (Image)
    │                 │                 │
    └─────────────────┴─────────────────┘
                      ↓
              Response to Client
```

### Redirect Data Flow

```
Client Request
    ↓
Controller (urlController.js)
    ↓
┌─────────────────────────────────────────┐
│  Check Cache (Redis)                    │
│  If miss → Query MongoDB                │
└─────────────────────────────────────────┘
    ↓
┌─────────────────────────────────────────┐
│  Track Analytics (Async)                 │
│  ├─ MongoDB (Click Model)               │
│  └─ Redis (Counter: clicks:shortId)     │
└─────────────────────────────────────────┘
    ↓
Redirect to Original URL (301)
```

### Analytics Data Flow

```
Client Request
    ↓
Controller (analytics.js)
    ↓
┌─────────────────┬─────────────────┐
│                 │                 │
Redis             MongoDB           │
(clicks:shortId)  (Click Model)     │
(Total Count)     (Aggregation)     │
    │                 │             │
    └─────────────────┴─────────────┘
                      ↓
      MongoDB Aggregation Pipeline
      (Server-side processing)
                      ↓
              Response to Client
```

---

## ⚙️ Background Jobs

### Cron Jobs (node-cron)

#### 1. Hourly Expiry Check
```
Schedule: Every hour (0 * * * *)
Timezone: UTC

Process:
1. Query MongoDB for active URLs
2. Find URLs where expiresAt <= now
3. Set isActive = false for expired URLs
4. Delete from Redis cache
5. Log results
```

#### 2. Daily Cleanup
```
Schedule: Daily at 2 AM UTC (0 2 * * *)
Timezone: UTC

Process:
1. Find URLs expired more than 7 days ago
2. Delete from MongoDB permanently
3. Clean up Redis cache
4. Log deletion count
```

### Expiry Manager Flow

```
Cron Job Trigger
    ↓
checkAndExpireUrls()
    ↓
Query MongoDB:
- Find isActive = true
- Find expiresAt <= now
    ↓
Update MongoDB:
- Set isActive = false
    ↓
Clean Redis Cache:
- Delete url:shortId
- Delete analytics:shortId
    ↓
Log Results
```

---

## 🔐 Security Flow

### Request Security Stack

```
1. Helmet Middleware
   ├─ Content Security Policy (CSP)
   ├─ XSS Protection
   ├─ Frame Options
   └─ Other security headers
   ↓
2. CORS Middleware
   ├─ Origin validation
   └─ Credentials handling
   ↓
3. Rate Limiting
   ├─ General API: 100/15min
   ├─ URL Creation: 10/minute
   ├─ Analytics: 50/15min
   └─ Redirects: 100/minute
   ↓
4. Abuse Prevention
   ├─ IP blacklisting
   ├─ Suspicious URL detection
   └─ Reserved word checking
   ↓
5. Input Validation
   ├─ URL format validation
   ├─ Custom alias validation
   └─ Expiration validation
```

---

## 📝 Key Components

### Models

1. **Url Model** (models/Url.js)
   - Stores original URL, shortId, clicks, visitHistory
   - Tracks expiry, active status
   - Indexed for performance

2. **Click Model** (models/Click.js)
   - Stores individual click records
   - Tracks IP, device, browser, country, referrer
   - Indexed by shortCode and createdAt

### Middleware

1. **Rate Limiter** (middleware/rateLimiter.js)
   - Prevents abuse with IP-based limits
   - Different limits for different endpoints

2. **Validator** (middleware/validator.js)
   - Input validation using express-validator
   - Returns structured error messages

3. **Error Handler** (middleware/errorHandler.js)
   - Centralized error handling
   - Formats error responses
   - Logs errors with context

### Utilities

1. **Cache** (utils/cache.js)
   - Redis wrapper for URL and analytics caching
   - Automatic error handling

2. **Analytics Processor** (utils/analyticsProcessor.js)
   - Processes visitHistory into statistics
   - Groups by device, browser, country, date

3. **Device Detector** (utils/deviceDetector.js)
   - Detects device type from user agent
   - Returns: desktop, mobile, tablet, unknown

4. **QR Generator** (utils/qrGenerator.js)
   - Generates QR codes for short URLs
   - Returns data URL for embedding

---

## 🎯 Performance Optimizations

1. **Redis Caching**
   - URL lookups cached for 1 hour
   - Analytics cached for 5 minutes
   - Fast O(1) operations

2. **Async Analytics**
   - Analytics tracking doesn't block redirects
   - Non-blocking database writes
   - Fast redirect response times

3. **Database Indexes**
   - shortId indexed for fast lookups
   - createdAt indexed for time-based queries
   - Compound indexes for complex queries

4. **Rate Limiting**
   - Prevents abuse and DDoS
   - Protects database from overload
   - Maintains service availability

---

## 🔄 Error Handling Flow

```
Error Occurs
    ↓
Caught by try-catch or asyncHandler
    ↓
Error Handler Middleware
    ↓
┌─────────────────────────────────┐
│  Log Error (Winston)            │
│  - Error message                │
│  - Stack trace                  │
│  - Request context              │
└─────────────────────────────────┘
    ↓
┌─────────────────────────────────┐
│  Format Error Response          │
│  - Status code                  │
│  - Error message                │
│  - Stack (dev only)             │
└─────────────────────────────────┘
    ↓
Response to Client
```

---

## 📈 Monitoring & Logging

### Logging Levels

1. **Info**: Normal operations, server startup, cron jobs
2. **Error**: Errors, exceptions, failures
3. **Warn**: Warnings, disconnections

### Log Files

- `logs/combined-YYYY-MM-DD.log` - All logs
- `logs/error-YYYY-MM-DD.log` - Error logs only
- Daily rotation, 14-day retention

### Logged Events

- Server startup/shutdown
- Database connections
- Redis connections
- HTTP requests (via Morgan)
- Errors and exceptions
- Cron job executions
- Cache operations

---

## 🚀 Deployment Flow

### Docker Compose

```
docker-compose up
    ↓
┌─────────────────────────────────┐
│  Services Start:                │
│  ├─ MongoDB (port 27017)        │
│  ├─ Redis (port 6379)           │
│  └─ App (port 5000)              │
└─────────────────────────────────┘
    ↓
App connects to MongoDB & Redis
    ↓
Server ready on port 5000
```

---

## 📚 Summary

This URL shortener follows a **production-grade architecture** with:

- ✅ **Layered Architecture**: Middleware → Routes → Controllers → Models
- ✅ **Caching Strategy**: Redis for fast lookups, MongoDB for persistence
- ✅ **Analytics Tracking**: Hybrid approach (Redis counters + MongoDB logs)
- ✅ **Security**: Rate limiting, input validation, abuse prevention
- ✅ **Performance**: Async operations, caching, database indexes
- ✅ **Monitoring**: Comprehensive logging with Winston
- ✅ **Background Jobs**: Automated cleanup via cron jobs
- ✅ **Error Handling**: Centralized error handling with proper logging

The workflow ensures **fast redirects**, **comprehensive analytics**, and **production-ready reliability**.
