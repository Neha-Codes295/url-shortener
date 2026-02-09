/**
 * Analytics Processor Utility
 */

const processAnalytics = (url) => {
  const visitHistory = url.visitHistory || [];
  
  const totalClicks = url.clicks || 0;
  const uniqueVisitors = new Set(visitHistory.map(v => v.ipAddress).filter(Boolean)).size;
  
  const clicksByDate = {};
  visitHistory.forEach(visit => {
    const date = new Date(visit.timestamp).toISOString().split('T')[0];
    clicksByDate[date] = (clicksByDate[date] || 0) + 1;
  });
  
  const clicksByDevice = {};
  visitHistory.forEach(visit => {
    const device = visit.device || 'unknown';
    clicksByDevice[device] = (clicksByDevice[device] || 0) + 1;
  });
  
  const clicksByCountry = {};
  visitHistory.forEach(visit => {
    const country = visit.country || 'unknown';
    clicksByCountry[country] = (clicksByCountry[country] || 0) + 1;
  });
  
  const referrers = {};
  visitHistory.forEach(visit => {
    if (visit.referrer) {
      const domain = new URL(visit.referrer).hostname;
      referrers[domain] = (referrers[domain] || 0) + 1;
    }
  });
  const topReferrers = Object.entries(referrers)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([domain, count]) => ({ domain, count }));
  
  const recentVisits = visitHistory
    .slice(-10)
    .reverse()
    .map(visit => ({
      timestamp: visit.timestamp,
      ipAddress: visit.ipAddress,
      device: visit.device,
      country: visit.country,
      referrer: visit.referrer,
    }));
  
  return {
    totalClicks,
    uniqueVisitors,
    clicksByDate,
    clicksByDevice,
    clicksByCountry,
    topReferrers,
    recentVisits,
  };
};

module.exports = {
  processAnalytics,
};
