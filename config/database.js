const mongoose = require('mongoose');
require('dotenv').config();

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      // Connection pool settings for 25,000 users
      maxPoolSize: 500,        // Maksimal connection soni (25,000 foydalanuvchi uchun)
      minPoolSize: 50,         // Minimal connection soni
      maxIdleTimeMS: 60000,    // Idle connection vaqti (1 daqiqa)
      serverSelectionTimeoutMS: 10000, // Server selection timeout (10 soniya)
      socketTimeoutMS: 60000,  // Socket timeout (1 daqiqa)
      connectTimeoutMS: 10000, // Connection timeout (10 soniya)
      // bufferMaxEntries: 0,     // Buffer disabled (deprecated)
      // bufferCommands: false,   // Buffer commands disabled (deprecated)
      
      // Performance optimizations
      maxStalenessSeconds: 90, // Stale connection detection
      heartbeatFrequencyMS: 10000, // Heartbeat frequency
      
      // Retry settings
      retryWrites: true,
      retryReads: true,
      
      // Compression
      compressors: ['zlib'],
      zlibCompressionLevel: 6,
    });
    
    console.log(`MongoDB connected: ${conn.connection.host}`);
    console.log(`Connection pool size: ${conn.connection.db?.serverConfig?.s?.pool?.maxPoolSize || 'default'}`);
    
    // Connection event handlers
    mongoose.connection.on('connected', () => {
      console.log('✅ MongoDB connected');
    });
    
    mongoose.connection.on('error', (err) => {
      console.error('❌ MongoDB connection error:', err);
    });
    
    mongoose.connection.on('disconnected', () => {
      console.log('⚠️ MongoDB disconnected');
    });
    
    // Graceful shutdown
    process.on('SIGINT', async () => {
      await mongoose.connection.close();
      console.log('MongoDB connection closed');
      process.exit(0);
    });
    
  } catch (error) {
    console.error('Database connection error:', error);
    process.exit(1);
  }
};

module.exports = connectDB;
