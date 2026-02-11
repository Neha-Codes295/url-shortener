const API_BASE = window.location.origin;
let clicksChart, deviceChart, countryChart, hourChart;

// Wait for Chart.js to load
function waitForChart() {
    return new Promise((resolve) => {
        if (typeof Chart !== 'undefined') {
            resolve();
        } else {
            const checkInterval = setInterval(() => {
                if (typeof Chart !== 'undefined') {
                    clearInterval(checkInterval);
                    resolve();
                }
            }, 100);
            
            // Timeout after 5 seconds
            setTimeout(() => {
                clearInterval(checkInterval);
                if (typeof Chart === 'undefined') {
                    throw new Error('Chart.js failed to load');
                }
            }, 5000);
        }
    });
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', async () => {
    try {
        await waitForChart();
        console.log('Chart.js loaded successfully');
        
        // Now safe to attach form listener
        const form = document.getElementById('searchForm');
        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const input = document.getElementById('shortIdInput').value.trim();
                
                if (!input) {
                    document.getElementById('errorContainer').innerHTML = 
                        '<div class="error">Please enter a short ID or URL</div>';
                    return;
                }
                
                // Extract shortId from URL or use as-is
                let shortId = input;
                if (input.includes('/')) {
                    const parts = input.split('/');
                    shortId = parts[parts.length - 1];
                }
                
                await loadAnalytics(shortId);
            });
        }
    } catch (error) {
        console.error('Failed to load Chart.js:', error);
        const errorContainer = document.getElementById('errorContainer');
        if (errorContainer) {
            errorContainer.innerHTML = 
                '<div class="error">Failed to load Chart.js library. Please refresh the page.</div>';
        }
    }
});

async function loadAnalytics(shortId) {
    const errorContainer = document.getElementById('errorContainer');
    const loadingContainer = document.getElementById('loadingContainer');
    const dashboardContent = document.getElementById('dashboardContent');
    
    errorContainer.innerHTML = '';
    loadingContainer.style.display = 'block';
    dashboardContent.style.display = 'none';
    
    try {
        // Get analytics
        const analyticsRes = await fetch(`${API_BASE}/api/urls/${shortId}/analytics`);
        if (!analyticsRes.ok) {
            throw new Error('Failed to load analytics');
        }
        const analyticsData = await analyticsRes.json();
        
        // Get URL details
        const detailsRes = await fetch(`${API_BASE}/api/urls/${shortId}`);
        if (!detailsRes.ok) {
            throw new Error('Failed to load URL details');
        }
        const detailsData = await detailsRes.json();
        
        const analytics = analyticsData.data;
        const url = detailsData.data;
        
        // Update stats
        document.getElementById('totalClicks').textContent = analytics.totalClicks || 0;
        document.getElementById('uniqueVisitors').textContent = analytics.uniqueVisitors || 0;
        document.getElementById('bounceRate').textContent = (analytics.bounceRate || 0).toFixed(1) + '%';
        document.getElementById('conversionRate').textContent = (analytics.conversionRate || 0).toFixed(1) + '%';
        
        // Update URL info
        document.getElementById('urlShortId').textContent = url.shortId;
        document.getElementById('urlOriginal').textContent = url.originalUrl;
        const shortUrlEl = document.getElementById('urlShort');
        shortUrlEl.textContent = url.shortUrl;
        document.getElementById('urlCreated').textContent = new Date(url.createdAt).toLocaleString();
        document.getElementById('urlExpires').textContent = url.expiresAt ? new Date(url.expiresAt).toLocaleString() : 'Never';
        
        // Setup copy button
        const copyBtn = document.getElementById('copyShortUrlBtn');
        if (url.shortUrl && url.shortUrl !== '-') {
            copyBtn.style.display = 'inline-block';
            copyBtn.onclick = () => {
                navigator.clipboard.writeText(url.shortUrl).then(() => {
                    copyBtn.textContent = 'Copied!';
                    setTimeout(() => {
                        copyBtn.textContent = 'Copy';
                    }, 2000);
                }).catch(err => {
                    console.error('Failed to copy:', err);
                    copyBtn.textContent = 'Error';
                    setTimeout(() => {
                        copyBtn.textContent = 'Copy';
                    }, 2000);
                });
            };
        } else {
            copyBtn.style.display = 'none';
        }
        
        const statusEl = document.getElementById('urlStatus');
        if (url.isExpired) {
            statusEl.innerHTML = '<span class="expiry-badge expired">Expired</span>';
        } else if (url.expiresAt) {
            const daysLeft = Math.ceil((new Date(url.expiresAt) - new Date()) / (1000 * 60 * 60 * 24));
            if (daysLeft <= 7) {
                statusEl.innerHTML = `<span class="expiry-badge soon">Expires in ${daysLeft} days</span>`;
            } else {
                statusEl.innerHTML = '<span class="expiry-badge active">Active</span>';
            }
        } else {
            statusEl.innerHTML = '<span class="expiry-badge active">Active</span>';
        }
        
        // Update charts
        await updateCharts(analytics);
        
        // Update tables
        updateReferrersTable(analytics.topReferrers || []);
        updateVisitsTable(analytics.recentVisits || []);
        
        loadingContainer.style.display = 'none';
        dashboardContent.style.display = 'block';
        
    } catch (error) {
        loadingContainer.style.display = 'none';
        errorContainer.innerHTML = `<div class="error">Error: ${error.message}</div>`;
    }
}

async function updateCharts(analytics) {
    // Ensure Chart.js is loaded
    if (typeof Chart === 'undefined') {
        try {
            await waitForChart();
        } catch (error) {
            console.error('Chart.js is not loaded:', error);
            const errorContainer = document.getElementById('errorContainer');
            if (errorContainer) {
                errorContainer.innerHTML = 
                    '<div class="error">Chart.js library not loaded. Please refresh the page.</div>';
            }
            return;
        }
    }

    // Clicks per day chart
    const clicksByDate = analytics.clicksByDate || {};
    const dates = Object.keys(clicksByDate).sort();
    const clicks = dates.map(date => clicksByDate[date]);
    
    const clicksCtx = document.getElementById('clicksChart');
    if (!clicksCtx) {
        console.error('clicksChart canvas not found');
        return;
    }
    
    if (clicksChart) clicksChart.destroy();
    clicksChart = new Chart(clicksCtx, {
        type: 'line',
        data: {
            labels: dates,
            datasets: [{
                label: 'Clicks',
                data: clicks,
                borderColor: '#667eea',
                backgroundColor: 'rgba(102, 126, 234, 0.1)',
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { display: false }
            }
        }
    });
    
    // Device chart
    const clicksByDevice = analytics.clicksByDevice || {};
    const deviceLabels = Object.keys(clicksByDevice);
    const deviceData = Object.values(clicksByDevice);
    
    const deviceCtx = document.getElementById('deviceChart');
    if (!deviceCtx) return;
    
    if (deviceChart) deviceChart.destroy();
    deviceChart = new Chart(deviceCtx, {
        type: 'doughnut',
        data: {
            labels: deviceLabels,
            datasets: [{
                data: deviceData,
                backgroundColor: ['#667eea', '#764ba2', '#f093fb', '#4facfe']
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true
        }
    });
    
    // Country chart
    const clicksByCountry = analytics.clicksByCountry || {};
    const countryEntries = Object.entries(clicksByCountry)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);
    const countryLabels = countryEntries.map(([country]) => country || 'Unknown');
    const countryData = countryEntries.map(([, count]) => count);
    
    const countryCtx = document.getElementById('countryChart');
    if (!countryCtx) return;
    
    if (countryChart) countryChart.destroy();
    countryChart = new Chart(countryCtx, {
        type: 'bar',
        data: {
            labels: countryLabels,
            datasets: [{
                label: 'Clicks',
                data: countryData,
                backgroundColor: '#667eea'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { display: false }
            }
        }
    });
    
    // Hour chart
    const clicksByHour = analytics.clicksByHour || {};
    const hours = Array.from({ length: 24 }, (_, i) => i);
    const hourData = hours.map(hour => clicksByHour[hour] || 0);
    
    const hourCtx = document.getElementById('hourChart');
    if (!hourCtx) return;
    
    if (hourChart) hourChart.destroy();
    hourChart = new Chart(hourCtx, {
        type: 'bar',
        data: {
            labels: hours.map(h => h + ':00'),
            datasets: [{
                label: 'Clicks',
                data: hourData,
                backgroundColor: '#764ba2'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { display: false }
            }
        }
    });
}

function updateReferrersTable(referrers) {
    const tbody = document.getElementById('referrersBody');
    const total = referrers.reduce((sum, r) => sum + r.count, 0);
    
    if (referrers.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3" class="no-data">No referrer data available</td></tr>';
        return;
    }
    
    tbody.innerHTML = referrers.map(ref => {
        const percentage = total > 0 ? ((ref.count / total) * 100).toFixed(1) : 0;
        return `
            <tr>
                <td>${ref.domain}</td>
                <td>${ref.count}</td>
                <td>${percentage}%</td>
            </tr>
        `;
    }).join('');
}

function updateVisitsTable(visits) {
    const tbody = document.getElementById('visitsBody');
    
    if (visits.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="no-data">No visit data available</td></tr>';
        return;
    }
    
    tbody.innerHTML = visits.map(visit => {
        return `
            <tr>
                <td>${new Date(visit.timestamp).toLocaleString()}</td>
                <td>${visit.ipAddress || '-'}</td>
                <td>${visit.device || '-'}</td>
                <td>${visit.browser || '-'}</td>
                <td>${visit.os || '-'}</td>
                <td>${visit.country || '-'}</td>
                <td>${visit.referrer ? new URL(visit.referrer).hostname : 'Direct'}</td>
            </tr>
        `;
    }).join('');
}
