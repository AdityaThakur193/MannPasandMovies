const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const createLimiter = require('../middleware/rateLimit');
const userController = require('../controllers/userController');

// Same rules as registration, so a changed email or password still works at login
const profileRules = [
  body('name').optional().trim().notEmpty().withMessage('Name is required'),
  body('email').optional().trim().isEmail().normalizeEmail().withMessage('Please provide a valid email'),
  body('avatar').optional().isString().withMessage('Invalid profile picture'),
  body('currentPassword').optional().isString().withMessage('Invalid password'),
  body('newPassword').optional()
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Password must contain uppercase, lowercase, and numbers'),
  validate
];

// These routes check a password, so limit guesses
const passwordLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  message: 'Too many attempts. Please try again in 15 minutes.'
});

// @route   GET /api/users/profile
router.get('/profile', auth, userController.getProfile);

// @route   PUT /api/users/profile
router.put('/profile', auth, passwordLimiter, profileRules, userController.updateProfile);

// @route   DELETE /api/users/profile
router.delete('/profile', auth, passwordLimiter, userController.deleteAccount);

// @route   DELETE /api/users/avatar
router.delete('/avatar', auth, userController.deleteAvatar);

// @route   GET /api/users/stats
router.get('/stats', auth, userController.getUserStats);

// @route   GET /api/users/search-history
router.get('/search-history', auth, userController.getSearchHistory);

// @route   POST /api/users/search-history
router.post('/search-history', auth, userController.addSearchHistory);

// @route   DELETE /api/users/search-history
router.delete('/search-history', auth, userController.clearSearchHistory);

module.exports = router;
