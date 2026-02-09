/**
 * Request Logging Middleware
 */

const logger = (req, res, next) => {
  const start = Date.now();
  
  console.log(`${req.method} ${req.originalUrl} - ${new Date().toISOString()}`);
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(
      `${req.method} ${req.originalUrl} ${res.statusCode} - ${duration}ms`
    );
  });
  
  next();
};

module.exports = logger;
