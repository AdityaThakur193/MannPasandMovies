const User = require('../models/User');
const catchAsync = require('../middleware/catchAsync');

// Adds the movie only if its movieId is not in the list yet, in one atomic update.
// $addToSet cannot do this: every entry gets its own _id and addedAt, so none are equal.
const addMovie = async (userId, field, movie) => {
  await User.updateOne(
    { _id: userId, [`${field}.movieId`]: { $ne: movie.movieId } },
    { $push: { [field]: movie } },
    { runValidators: true }
  );
  return User.findById(userId);
};

// @desc    Get user's liked movies
// @route   GET /api/movies/liked
// @access  Private
exports.getLikedMovies = catchAsync(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  res.json({
    success: true,
    likedMovies: user.likedMovies
  });
});

// @desc    Like a movie
// @route   POST /api/movies/like
// @access  Private
exports.likeMovie = catchAsync(async (req, res) => {
  const { movieId, title, poster } = req.body;

  const user = await addMovie(req.user.id, 'likedMovies', { movieId, title, poster });

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  res.json({
    success: true,
    message: 'Movie liked successfully',
    likedMovies: user.likedMovies
  });
});

// @desc    Unlike a movie
// @route   DELETE /api/movies/like/:movieId
// @access  Private
exports.unlikeMovie = catchAsync(async (req, res) => {
  const { movieId } = req.params;

  const user = await User.findByIdAndUpdate(
    req.user.id,
    { 
      $pull: { 
        likedMovies: { movieId: parseInt(movieId) } 
      } 
    },
    { new: true }
  );

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  res.json({
    success: true,
    message: 'Movie unliked successfully',
    likedMovies: user.likedMovies
  });
});

// @desc    Get user's watchlist
// @route   GET /api/movies/watchlist
// @access  Private
exports.getWatchlist = catchAsync(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  res.json({
    success: true,
    watchlist: user.watchlist
  });
});

// @desc    Add movie to watchlist
// @route   POST /api/movies/watchlist
// @access  Private
exports.addToWatchlist = catchAsync(async (req, res) => {
  const { movieId, title, poster } = req.body;

  const user = await addMovie(req.user.id, 'watchlist', { movieId, title, poster });

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  res.json({
    success: true,
    message: 'Movie added to watchlist',
    watchlist: user.watchlist
  });
});

// @desc    Remove movie from watchlist
// @route   DELETE /api/movies/watchlist/:movieId
// @access  Private
exports.removeFromWatchlist = catchAsync(async (req, res) => {
  const { movieId } = req.params;

  const user = await User.findByIdAndUpdate(
    req.user.id,
    { 
      $pull: { 
        watchlist: { movieId: parseInt(movieId) } 
      } 
    },
    { new: true }
  );

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  res.json({
    success: true,
    message: 'Movie removed from watchlist',
    watchlist: user.watchlist
  });
});
