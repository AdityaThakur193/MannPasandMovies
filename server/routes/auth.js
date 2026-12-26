const crypto = require('crypto');
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const createLimiter = require('../middleware/rateLimit');
const generateToken = require('../config/token');
const auth = require('../middleware/auth');
const passport = require('../config/passport');
const authController = require('../controllers/authController');

// Rate limiters for auth routes (prevent brute force) - disabled in test mode
const createAuthLimiter = (options) => (process.env.NODE_ENV === 'test'
  ? (req, res, next) => next()
  : createLimiter({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 5, // 5 attempts per window
      message: 'Too many attempts. Please try again in 15 minutes.',
      ...options
    }));
const registerLimiter = createAuthLimiter();
const loginLimiter = createAuthLimiter({ skipSuccessfulRequests: true });

// @route   POST /api/auth/register
router.post('/register', registerLimiter, [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').trim().isEmail().normalizeEmail().withMessage('Please provide a valid email'),
  body('password')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Password must contain uppercase, lowercase, and numbers')
], authController.register);

// @route   POST /api/auth/login
router.post('/login', loginLimiter, [
  body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email'),
  body('password').notEmpty().withMessage('Password is required')
], authController.login);

// @route   GET /api/auth/me
router.get('/me', auth, authController.getMe);

// Ties a Google login to the browser that started it. Without this, someone could send a
// visitor a finished login link and sign them in to the wrong account.
const NONCE_COOKIE = 'google_login';
const cookieOptions = (req) => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: req.secure,
  path: '/api/auth/google'
});

// Only paths on our own site: "/x" is fine, "//evil.com" is not
const safePath = (path) => (typeof path === 'string' && /^\/(?![/\\])/.test(path) ? path : '/');

const clientUrl = (path, params) => {
  const url = new URL(path, process.env.CLIENT_URL);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  return url.toString();
};

// @route   GET /api/auth/google
router.get('/google', (req, res, next) => {
  const nonce = crypto.randomBytes(16).toString('hex');
  res.cookie(NONCE_COOKIE, nonce, { ...cookieOptions(req), maxAge: 10 * 60 * 1000 });

  passport.authenticate('google', {
    scope: ['profile', 'email'],
    state: `${nonce}.${safePath(req.query.returnTo)}`
  })(req, res, next);
});

// @route   GET /api/auth/google/callback
router.get('/google/callback', (req, res, next) => {
  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const dot = state.indexOf('.');
  const returnTo = safePath(state.slice(dot + 1));
  const cookie = new RegExp(`(?:^|; )${NONCE_COOKIE}=([0-9a-f]{32})(?:;|$)`).exec(req.headers.cookie || '');
  res.clearCookie(NONCE_COOKIE, cookieOptions(req));

  if (!cookie || state.slice(0, dot) !== cookie[1]) {
    return res.redirect(clientUrl(returnTo, { auth: 'failed' }));
  }

  return passport.authenticate('google', { session: false }, (err, user) => {
    if (err || !user) {
      if (err) console.error('Google callback error:', err.message);
      return res.redirect(clientUrl(returnTo, { auth: 'failed' }));
    }
    return res.redirect(clientUrl(returnTo, { token: generateToken(user) }));
  })(req, res, next);
});

module.exports = router;
