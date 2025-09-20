const fs = require('fs');
const path = require('path');

class MonitoringService {
  constructor() {
    this.metrics = {
      requests: 0,
      errors: 0,
      activeUsers: 0,
      testCompletions: 0,
      startTime: Date.now()
    };
    
    this.logFile = path.join(__dirname, '../logs/monitoring.log');
    this.ensureLogDirectory();
  }
  
  ensureLogDirectory() {
    const logDir = path.dirname(this.logFile);
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
  }
  
  // Request monitoring
  incrementRequests() {
    this.metrics.requests++;
  }
  
  incrementErrors() {
    this.metrics.errors++;
  }
  
  incrementActiveUsers() {
    this.metrics.activeUsers++;
  }
  
  decrementActiveUsers() {
    this.metrics.activeUsers = Math.max(0, this.metrics.activeUsers - 1);
  }
  
  incrementTestCompletions() {
    this.metrics.testCompletions++;
  }
  
  // Get current metrics
  getMetrics() {
    const uptime = Date.now() - this.metrics.startTime;
    return {
      ...this.metrics,
      uptime: Math.round(uptime / 1000), // seconds
      requestsPerSecond: Math.round(this.metrics.requests / (uptime / 1000)),
      errorRate: this.metrics.requests > 0 ? Math.round((this.metrics.errors / this.metrics.requests) * 100) : 0
    };
  }
  
  // Log metrics
  logMetrics() {
    const metrics = this.getMetrics();
    const timestamp = new Date().toISOString();
    
    const logEntry = {
      timestamp,
      metrics,
      memory: process.memoryUsage(),
      cpu: process.cpuUsage()
    };
    
    // Console log
    console.log(`📊 Metrics - Requests: ${metrics.requests}, Errors: ${metrics.errors}, Active Users: ${metrics.activeUsers}, Uptime: ${metrics.uptime}s`);
    
    // File log
    fs.appendFileSync(this.logFile, JSON.stringify(logEntry) + '\n');
  }
  
  // Performance monitoring
  monitorPerformance() {
    const memUsage = process.memoryUsage();
    const heapUsedMB = Math.round(memUsage.heapUsed / 1024 / 1024);
    const rssMB = Math.round(memUsage.rss / 1024 / 1024);
    
    // Memory warnings
    if (heapUsedMB > 1000) {
      console.warn(`⚠️ High heap usage: ${heapUsedMB}MB`);
    }
    
    if (rssMB > 2000) {
      console.warn(`⚠️ High RSS usage: ${rssMB}MB`);
    }
    
    // Error rate monitoring
    const errorRate = this.metrics.errorRate;
    if (errorRate > 10) {
      console.warn(`⚠️ High error rate: ${errorRate}%`);
    }
    
    return {
      heapUsedMB,
      rssMB,
      errorRate
    };
  }
  
  // Health check
  healthCheck() {
    const metrics = this.getMetrics();
    const performance = this.monitorPerformance();
    
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      metrics,
      performance,
      issues: []
    };
    
    // Check for issues
    if (performance.heapUsedMB > 1500) {
      health.issues.push('High memory usage');
      health.status = 'warning';
    }
    
    if (performance.errorRate > 20) {
      health.issues.push('High error rate');
      health.status = 'critical';
    }
    
    if (metrics.activeUsers > 20000) {
      health.issues.push('High active user count');
      health.status = 'warning';
    }
    
    return health;
  }
  
  // Generate report
  generateReport() {
    const metrics = this.getMetrics();
    const performance = this.monitorPerformance();
    
    const report = `
📊 MONITORING REPORT
==================
Timestamp: ${new Date().toISOString()}
Uptime: ${metrics.uptime} seconds

📈 METRICS:
- Total Requests: ${metrics.requests}
- Total Errors: ${metrics.errors}
- Active Users: ${metrics.activeUsers}
- Test Completions: ${metrics.testCompletions}
- Requests/Second: ${metrics.requestsPerSecond}
- Error Rate: ${metrics.errorRate}%

💾 MEMORY:
- Heap Used: ${performance.heapUsedMB}MB
- RSS: ${performance.rssMB}MB

🏥 HEALTH STATUS: ${this.healthCheck().status}
    `.trim();
    
    return report;
  }
}

// Global monitoring instance
const monitoring = new MonitoringService();

// Har 30 soniyada metrics log
setInterval(() => {
  monitoring.logMetrics();
}, 30000);

// Har 5 daqiqada health check
setInterval(() => {
  const health = monitoring.healthCheck();
  if (health.status !== 'healthy') {
    console.warn(`🏥 Health Check: ${health.status}`, health.issues);
  }
}, 5 * 60 * 1000);

module.exports = monitoring;
