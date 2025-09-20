const Redis = require('ioredis');
const { session } = require('telegraf');

// Redis client yaratish
const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: process.env.REDIS_PORT || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
  db: process.env.REDIS_DB || 0,
  retryDelayOnFailover: 100,
  maxRetriesPerRequest: 3,
  lazyConnect: true,
  keepAlive: 30000,
  connectTimeout: 10000,
  commandTimeout: 5000,
});

// Redis connection error handling
redis.on('error', (err) => {
  console.error('Redis connection error:', err);
});

redis.on('connect', () => {
  console.log('✅ Redis connected successfully');
});

redis.on('ready', () => {
  console.log('✅ Redis ready for operations');
});

// Redis session store
const redisSessionStore = {
  get: async (key) => {
    try {
      const data = await redis.get(key);
      return data ? JSON.parse(data) : undefined;
    } catch (error) {
      console.error('Redis get error:', error);
      return undefined;
    }
  },
  
  set: async (key, value) => {
    try {
      const serialized = JSON.stringify(value);
      // Session 1 soat saqlanadi
      await redis.setex(key, 3600, serialized);
    } catch (error) {
      console.error('Redis set error:', error);
    }
  },
  
  delete: async (key) => {
    try {
      await redis.del(key);
    } catch (error) {
      console.error('Redis delete error:', error);
    }
  }
};

// Session middleware
const redisSessionMiddleware = session({
  store: redisSessionStore,
  defaultSession: () => ({}),
  getSessionKey: (ctx) => {
    // Foydalanuvchi ID asosida session key yaratish
    return `session:${ctx.from.id}`;
  }
});

// Redis health check
const checkRedisHealth = async () => {
  try {
    await redis.ping();
    return true;
  } catch (error) {
    console.error('Redis health check failed:', error);
    return false;
  }
};

// Graceful shutdown
const closeRedis = async () => {
  try {
    await redis.quit();
    console.log('Redis connection closed');
  } catch (error) {
    console.error('Error closing Redis:', error);
  }
};

module.exports = {
  redisSessionMiddleware,
  redis,
  checkRedisHealth,
  closeRedis
};
