class AbuseTracker {
  constructor() {
    this.ipAttempts = new Map();
    this.blacklistedIPs = new Set();
    this.suspiciousPatterns = new Map();
    this.maxAttemptsPerHour = 50;
    this.suspiciousThreshold = 10;
  }

  trackIP(ip) {
    if (this.blacklistedIPs.has(ip)) {
      return { blocked: true, reason: 'IP is blacklisted' };
    }

    const now = Date.now();
    const hourAgo = now - 3600000;

    if (!this.ipAttempts.has(ip)) {
      this.ipAttempts.set(ip, []);
    }

    const attempts = this.ipAttempts.get(ip);
    const recentAttempts = attempts.filter(timestamp => timestamp > hourAgo);
    recentAttempts.push(now);
    this.ipAttempts.set(ip, recentAttempts);

    if (recentAttempts.length > this.maxAttemptsPerHour) {
      this.blacklistedIPs.add(ip);
      return { blocked: true, reason: 'Too many requests from this IP' };
    }

    if (recentAttempts.length > this.suspiciousThreshold) {
      this.suspiciousPatterns.set(ip, recentAttempts.length);
    }

    return { blocked: false };
  }

  isBlacklisted(ip) {
    return this.blacklistedIPs.has(ip);
  }

  getSuspiciousIPs() {
    return Array.from(this.suspiciousPatterns.entries())
      .filter(([ip, count]) => count > this.suspiciousThreshold)
      .map(([ip, count]) => ({ ip, count }));
  }

  removeFromBlacklist(ip) {
    this.blacklistedIPs.delete(ip);
    this.ipAttempts.delete(ip);
    this.suspiciousPatterns.delete(ip);
  }

  cleanup() {
    const now = Date.now();
    const hourAgo = now - 3600000;

    for (const [ip, attempts] of this.ipAttempts.entries()) {
      const recentAttempts = attempts.filter(timestamp => timestamp > hourAgo);
      if (recentAttempts.length === 0) {
        this.ipAttempts.delete(ip);
        this.suspiciousPatterns.delete(ip);
      } else {
        this.ipAttempts.set(ip, recentAttempts);
      }
    }
  }
}

const abuseTracker = new AbuseTracker();

setInterval(() => {
  abuseTracker.cleanup();
}, 3600000);

const RESERVED_WORDS = [
  'api', 'admin', 'analytics', 'health', 'shorten', 'urls',
  'about', 'contact', 'help', 'terms', 'privacy', 'login', 'signup',
  'dashboard', 'settings', 'profile', 'logout'
];

const isReservedWord = (word) => {
  return RESERVED_WORDS.includes(word.toLowerCase());
};

const isSuspiciousUrl = (url) => {
  const suspiciousPatterns = [
    /bit\.ly/i,
    /tinyurl\.com/i,
    /short\.link/i,
    /malware/i,
    /phishing/i,
    /spam/i
  ];

  return suspiciousPatterns.some(pattern => pattern.test(url));
};

module.exports = {
  abuseTracker,
  isReservedWord,
  isSuspiciousUrl,
  RESERVED_WORDS,
};
