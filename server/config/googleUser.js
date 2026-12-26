const User = require('../models/User');

// Finds, links or creates the account for a Google profile.
const findOrCreateGoogleUser = async (profile) => {
  const byGoogleId = await User.findOne({ googleId: profile.id });
  if (byGoogleId) return byGoogleId;

  const email = profile.emails[0].value;
  const byEmail = await User.findOne({ email });
  if (byEmail) {
    byEmail.googleId = profile.id;
    // Registration never proves who owns an email, but Google does. Drop the old
    // password and sessions so whoever set them cannot stay in this account.
    byEmail.password = undefined;
    byEmail.tokenVersion += 1;
    return byEmail.save();
  }

  return User.create({
    googleId: profile.id,
    name: profile.displayName,
    email,
    avatar: profile.displayName.charAt(0).toUpperCase()
  });
};

module.exports = findOrCreateGoogleUser;
