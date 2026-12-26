const User = require('../models/User');
const Review = require('../models/Review');
const catchAsync = require('../middleware/catchAsync');
const generateToken = require('../config/token');

// @desc    Get user profile
// @route   GET /api/users/profile
// @access  Private
exports.getProfile = catchAsync(async (req, res) => {
  const user = await User.findById(req.user.id);
  res.json({
    success: true,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      createdAt: user.createdAt,
      likedMovies: user.likedMovies,
      watchlist: user.watchlist,
      searchHistory: user.searchHistory || []
    }
  });
});

// @desc    Update user profile
// @route   PUT /api/users/profile
// @access  Private
exports.updateProfile = catchAsync(async (req, res) => {
  const { name, email, avatar, currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user.id).select('+password');

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  // Update basic fields
  if (name) user.name = name;
  const emailChanged = Boolean(email) && email !== user.email;

  // Changing the email or password needs the current password, so a stolen token is not enough
  if (user.password && (emailChanged || newPassword)) {
    if (!currentPassword) {
      return res.status(400).json({
        success: false,
        message: 'Enter your current password to change your email or password'
      });
    }
    if (!(await user.comparePassword(currentPassword))) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }
  }
  if (!user.password && emailChanged) {
    return res.status(400).json({
      success: false,
      message: 'You sign in with Google. Set a password before changing your email.'
    });
  }

  if (emailChanged) {
    const existingUser = await User.findOne({ email });
    if (existingUser && existingUser.id !== user.id) {
      return res.status(400).json({
        success: false,
        message: 'Email already in use'
      });
    }
    user.email = email;
  }
  if (avatar !== undefined) user.avatar = avatar || user.name.charAt(0).toUpperCase();

  if (newPassword) {
    user.password = newPassword;
    user.tokenVersion += 1;
  }

  await user.save();

  res.json({
    success: true,
    message: 'Profile updated successfully',
    // Older tokens stop working after a password change, so hand this session a new one
    token: newPassword ? generateToken(user) : undefined,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      createdAt: user.createdAt,
      likedMovies: user.likedMovies,
      watchlist: user.watchlist,
      searchHistory: user.searchHistory || []
    }
  });
});

// @desc    Delete the account and everything it owns
// @route   DELETE /api/users/profile
// @access  Private
exports.deleteAccount = catchAsync(async (req, res) => {
  const user = await User.findById(req.user.id).select('+password');

  if (user.password && !(await user.comparePassword(String(req.body.password || '')))) {
    return res.status(400).json({
      success: false,
      message: 'Password is incorrect'
    });
  }

  // Reviews first: if this stops half way, the account is still there to try again
  await Review.deleteMany({ user: user._id });
  await user.deleteOne();

  res.json({
    success: true,
    message: 'Account deleted'
  });
});

// @desc    Delete user avatar
// @route   DELETE /api/users/avatar
// @access  Private
exports.deleteAvatar = catchAsync(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  // Reset avatar to default (will use the avatar default function in schema)
  user.avatar = user.name ? user.name.charAt(0).toUpperCase() : '👤';
  await user.save();

  res.json({
    success: true,
    message: 'Avatar deleted successfully',
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      createdAt: user.createdAt,
      likedMovies: user.likedMovies,
      watchlist: user.watchlist,
      searchHistory: user.searchHistory || []
    }
  });
});

// @desc    Get user statistics
// @route   GET /api/users/stats
// @access  Private
exports.getUserStats = catchAsync(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  const reviews = await Review.find({ user: req.user.id });

  // Calculate average rating
  const ratings = reviews.map(r => r.rating);
  const avgRating = ratings.length > 0
    ? (ratings.reduce((a, b) => a + b, 0) / ratings.length)
    : 0;

  res.json({
    totalLikes: user.likedMovies.length,
    totalWatchlist: user.watchlist.length,
    totalReviews: reviews.length,
    averageRating: parseFloat(avgRating.toFixed(1)),
    favoriteGenres: [],
    memberSince: user.createdAt
  });
});

// @desc    Get user search history
// @route   GET /api/users/search-history
// @access  Private
exports.getSearchHistory = catchAsync(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  res.json({
    success: true,
    searchHistory: user.searchHistory || []
  });
});

// @desc    Add a search term to user search history
// @route   POST /api/users/search-history
// @access  Private
exports.addSearchHistory = catchAsync(async (req, res) => {
  const { searchTerm } = req.body;
  if (!searchTerm) {
    return res.status(400).json({
      success: false,
      message: 'Search term is required'
    });
  }

  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  // Remove duplicates and limit to last 10 searches
  user.searchHistory = user.searchHistory.filter(term => term !== searchTerm);
  user.searchHistory.unshift(searchTerm);
  if (user.searchHistory.length > 10) {
    user.searchHistory = user.searchHistory.slice(0, 10);
  }

  await user.save();

  res.json({
    success: true,
    searchHistory: user.searchHistory
  });
});

// @desc    Clear user search history
// @route   DELETE /api/users/search-history
// @access  Private
exports.clearSearchHistory = catchAsync(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  user.searchHistory = [];
  await user.save();

  res.json({
    success: true,
    message: 'Search history cleared successfully'
  });
});
