const rateLimit = require('express-rate-limit');

// Render always sits behind Cloudflare, which sets this header itself, so visitors
// cannot fake it there. Anywhere else, fall back to the address Express resolved.
const clientIp = (req) => (process.env.RENDER && req.get('cf-connecting-ip')) || req.ip;

const createLimiter = ({ message, ...options }) => rateLimit({
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientIp,
  message: { success: false, message },
  ...options
});

module.exports = createLimiter;
