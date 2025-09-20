class ConcurrencyError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'ConcurrencyError';
    this.code = code;
  }
}

class DatabaseError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'DatabaseError';
    this.code = code;
  }
}

class RateLimitError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'RateLimitError';
    this.code = code;
  }
}

// Error handling middleware
const handleError = (error, ctx) => {
  console.error(`Error in ${ctx.updateType}:`, error);
  
  // Database errors
  if (error.code === 11000) {
    console.log('Duplicate key error, retrying...');
    return { shouldRetry: true, message: 'Ma\'lumotlar yangilanmoqda, qaytadan urinib ko\'ring.' };
  }
  
  if (error.name === 'MongoError' || error.name === 'MongooseError') {
    console.error('Database error:', error.message);
    return { shouldRetry: true, message: 'Ma\'lumotlar bazasida muammo. Qaytadan urinib ko\'ring.' };
  }
  
  // Concurrency errors
  if (error.name === 'ConcurrencyError') {
    console.error('Concurrency error:', error.message);
    return { shouldRetry: false, message: 'Serverda vaqtincha muammo bor. Iltimos, keyinroq urinib ko\'ring.' };
  }
  
  // Rate limit errors
  if (error.name === 'RateLimitError') {
    console.error('Rate limit error:', error.message);
    return { shouldRetry: false, message: 'Juda tez-tez so\'rov yubormang. Iltimos, biroz kuting.' };
  }
  
  // Network errors
  if (error.code === 'ECONNRESET' || error.code === 'ENOTFOUND' || error.code === 'ETIMEDOUT') {
    console.error('Network error:', error.message);
    return { shouldRetry: true, message: 'Tarmoq muammosi. Qaytadan urinib ko\'ring.' };
  }
  
  // Default error
  return { shouldRetry: false, message: 'Xatolik yuz berdi. Iltimos, qaytadan urinib ko\'ring.' };
};

// Retry logic
const retryOperation = async (operation, maxRetries = 3, delay = 1000) => {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await operation();
    } catch (error) {
      if (i === maxRetries - 1) {
        throw error;
      }
      
      console.log(`Retry ${i + 1}/${maxRetries} after ${delay}ms delay`);
      await new Promise(resolve => setTimeout(resolve, delay));
      delay *= 2; // Exponential backoff
    }
  }
};

// Database operation with retry
const withRetry = (operation) => {
  return async (...args) => {
    return retryOperation(() => operation(...args), 3, 1000);
  };
};

// Error logging
const logError = (error, context = {}) => {
  const errorLog = {
    timestamp: new Date().toISOString(),
    error: {
      name: error.name,
      message: error.message,
      stack: error.stack,
      code: error.code
    },
    context,
    process: {
      pid: process.pid,
      uptime: process.uptime(),
      memory: process.memoryUsage()
    }
  };
  
  console.error('Error logged:', JSON.stringify(errorLog, null, 2));
  
  // Bu yerda external logging service ga yuborish mumkin
  // masalan: Winston, Bunyan, yoki custom logging service
};

// Global error handler
const setupGlobalErrorHandlers = () => {
  // Uncaught exceptions
  process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
    logError(error, { type: 'uncaughtException' });
    
    // Graceful shutdown
    setTimeout(() => {
      process.exit(1);
    }, 1000);
  });
  
  // Unhandled promise rejections
  process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
    logError(new Error(reason), { type: 'unhandledRejection', promise });
  });
  
  // Memory warnings
  process.on('warning', (warning) => {
    console.warn('Process warning:', warning);
    logError(new Error(warning.message), { type: 'warning', warning });
  });
};

module.exports = {
  ConcurrencyError,
  DatabaseError,
  RateLimitError,
  handleError,
  retryOperation,
  withRetry,
  logError,
  setupGlobalErrorHandlers
};
