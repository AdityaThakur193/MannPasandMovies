const express = require('express');
const router = express.Router();
const createLimiter = require('../middleware/rateLimit');
const tmdbController = require('../controllers/tmdbController');

const TMDB_API_KEY = process.env.TMDB_API_KEY;

if (!TMDB_API_KEY) {
  // eslint-disable-next-line no-console
  console.warn('⚠️ TMDB_API_KEY is not set. /api/tmdb routes will fail until configured.');
}

// Rate limiters
const generalLimiter = createLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 300, // 300 requests per 5 min per IP for general TMDB proxy
  message: 'Too many requests. Please try again in a few minutes.'
});

const searchLimiter = createLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 100, // each search also fetches suggestions, so about 50 searches
  message: 'Too many searches. Please try again in a few minutes.'
});

// Apply general limiter to all TMDB routes
router.use(generalLimiter);

// Apply stricter limiter to search endpoints only
router.use('/search/movie', searchLimiter);

// Proxy routes matching any path
router.get('/*', tmdbController.proxyTMDB);

module.exports = router;
