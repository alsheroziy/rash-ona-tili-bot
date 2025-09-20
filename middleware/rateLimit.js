const rateLimit = new Map();

const rateLimitMiddleware = (ctx, next) => {
  const userId = ctx.from.id;
  const now = Date.now();
  const windowMs = 1000; // 1 soniya
  const maxRequests = 5; // Maksimal 5 ta so'rov

  if (!rateLimit.has(userId)) {
    rateLimit.set(userId, { count: 1, resetTime: now + windowMs });
    return next();
  }

  const userLimit = rateLimit.get(userId);
  
  if (now > userLimit.resetTime) {
    userLimit.count = 1;
    userLimit.resetTime = now + windowMs;
    return next();
  }

  if (userLimit.count >= maxRequests) {
    return ctx.reply('Juda tez-tez so\'rov yubormang. Iltimos, biroz kuting.');
  }

  userLimit.count++;
  return next();
};

// Har 5 daqiqada eski rate limit ma'lumotlarini tozalash
setInterval(() => {
  const now = Date.now();
  for (const [userId, limit] of rateLimit.entries()) {
    if (now > limit.resetTime) {
      rateLimit.delete(userId);
    }
  }
}, 5 * 60 * 1000);

module.exports = rateLimitMiddleware;
