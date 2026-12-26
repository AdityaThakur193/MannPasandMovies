const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');
const findOrCreateGoogleUser = require('./googleUser');

// Construct full callback URL for production/development
const getCallbackURL = () => {
  if (process.env.NODE_ENV === 'production') {
    // In production, use your deployed domain
    // SERVER_URL must be set in production environment variables
    const baseUrl = process.env.SERVER_URL || 'https://example.com';
    return `${baseUrl}/api/auth/google/callback`;
  }
  // In development, use localhost with current port
  const port = process.env.PORT || 5001;
  return `http://localhost:${port}/api/auth/google/callback`;
};

// Skip Google Strategy setup in test environment
if (process.env.NODE_ENV !== 'test' && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: getCallbackURL(),
        scope: ['profile', 'email'],
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          done(null, await findOrCreateGoogleUser(profile));
        } catch (error) {
          console.error('Google OAuth Error:', error);
          done(error, null);
        }
      }
    )
  );
}

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

module.exports = passport;
