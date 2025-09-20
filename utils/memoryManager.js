const memoryManager = {
  // Memory monitoring
  monitor: () => {
    const memUsage = process.memoryUsage();
    const heapUsedMB = Math.round(memUsage.heapUsed / 1024 / 1024);
    const rssMB = Math.round(memUsage.rss / 1024 / 1024);
    
    console.log(`💾 Memory Usage - Heap: ${heapUsedMB}MB, RSS: ${rssMB}MB`);
    
    // Memory warning thresholds
    if (heapUsedMB > 1000) { // 1GB
      console.warn(`⚠️ High memory usage: ${heapUsedMB}MB`);
      memoryManager.cleanup();
    }
    
    if (rssMB > 2000) { // 2GB
      console.warn(`⚠️ High RSS usage: ${rssMB}MB`);
      memoryManager.cleanup();
    }
    
    return { heapUsedMB, rssMB };
  },
  
  // Memory cleanup
  cleanup: () => {
    console.log('🧹 Starting memory cleanup...');
    
    // Timer servisini tozalash
    if (global.timerService) {
      global.timerService.clearAllTimers();
    }
    
    // Session cache tozalash
    if (global.sessionCache) {
      global.sessionCache.clear();
    }
    
    // Garbage collection
    if (global.gc) {
      global.gc();
      console.log('✅ Garbage collection completed');
    }
    
    // Memory usage after cleanup
    const memUsage = process.memoryUsage();
    const heapUsedMB = Math.round(memUsage.heapUsed / 1024 / 1024);
    console.log(`✅ Memory cleanup completed. Heap usage: ${heapUsedMB}MB`);
  },
  
  // Memory leak detection
  detectLeaks: () => {
    const memUsage = process.memoryUsage();
    const heapUsedMB = Math.round(memUsage.heapUsed / 1024 / 1024);
    
    // Memory leak detection logic
    if (global.lastMemoryCheck) {
      const memoryIncrease = heapUsedMB - global.lastMemoryCheck.heapUsedMB;
      const timeIncrease = Date.now() - global.lastMemoryCheck.timestamp;
      
      // Agar 5 daqiqada 100MB dan ko'p oshsa
      if (memoryIncrease > 100 && timeIncrease < 5 * 60 * 1000) {
        console.warn(`⚠️ Potential memory leak detected: +${memoryIncrease}MB in ${Math.round(timeIncrease / 1000)}s`);
        return true;
      }
    }
    
    global.lastMemoryCheck = {
      heapUsedMB,
      timestamp: Date.now()
    };
    
    return false;
  },
  
  // Process monitoring
  monitorProcess: () => {
    const memUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();
    
    return {
      memory: {
        rss: Math.round(memUsage.rss / 1024 / 1024),
        heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024),
        heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024),
        external: Math.round(memUsage.external / 1024 / 1024)
      },
      cpu: {
        user: cpuUsage.user,
        system: cpuUsage.system
      },
      uptime: process.uptime()
    };
  }
};

// Har 30 soniyada memory monitoring
setInterval(() => {
  memoryManager.monitor();
  memoryManager.detectLeaks();
}, 30000);

// Har 5 daqiqada memory cleanup
setInterval(() => {
  memoryManager.cleanup();
}, 5 * 60 * 1000);

module.exports = memoryManager;
