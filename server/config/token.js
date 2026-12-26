const jwt = require('jsonwebtoken');

// tokenVersion goes up when a password changes, which signs out older tokens.
const generateToken = (user) => jwt.sign(
  { id: user._id, v: user.tokenVersion || 0 },
  process.env.JWT_SECRET,
  { expiresIn: '30d' }
);

module.exports = generateToken;
