const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const movieController = require('../controllers/movieController');

const movieRules = [body('movieId').isInt({ min: 1 }).toInt().withMessage('Movie ID is required'), validate];

// @route   GET /api/movies/liked
router.get('/liked', auth, movieController.getLikedMovies);

// @route   POST /api/movies/like
router.post('/like', auth, movieRules, movieController.likeMovie);

// @route   DELETE /api/movies/like/:movieId
router.delete('/like/:movieId', auth, movieController.unlikeMovie);

// @route   GET /api/movies/watchlist
router.get('/watchlist', auth, movieController.getWatchlist);

// @route   POST /api/movies/watchlist
router.post('/watchlist', auth, movieRules, movieController.addToWatchlist);

// @route   DELETE /api/movies/watchlist/:movieId
router.delete('/watchlist/:movieId', auth, movieController.removeFromWatchlist);

module.exports = router;
