// What of a user is sent to whom.
// Never include password, resetPasswordToken, resetPasswordExpires,
// emailVerificationToken or sessionsRevokedAt.

const { settingsOf } = require('./userSettings');
const { moderationOf } = require('./moderation');

// Fields the logged-in user gets about themself (plus all settings).
const PRIVATE_FIELDS = [
  'id', 'email', 'emailVerified', 'pendingEmail', 'passwordChangedAt', 'username', 'role',
  'gender', 'bio', 'birthyear', 'userImageId', 'city', 'joined'
];

// Fields anyone may see on a public profile, before the privacy flags.
const PUBLIC_FIELDS = ['id', 'username', 'role', 'gender', 'bio', 'birthyear', 'userImageId', 'city', 'joined'];

// Privacy flag → field it hides when off.
const HIDDEN_BY = { city: 'city', gender: 'gender', age: 'birthyear' };

function pick (user, fields) {
  const source = typeof user.toJSON === 'function' ? user.toJSON() : user;
  const result = {};
  for (const field of fields) {
    result[field] = source[field] === undefined ? null : source[field];
  }
  if ('emailVerified' in result) {
    // MySQL returns BOOLEAN columns as 0/1.
    result.emailVerified = Boolean(result.emailVerified);
  }
  return result;
}

function ownUser (user) {
  // moderation: sanctions in force with their reasons (utils/moderation.js)
  return { ...pick(user, PRIVATE_FIELDS), ...settingsOf(user), moderation: moderationOf(user) };
}

function publicUser (user) {
  const { avatar, headerColor, titleKey, favoriteType, privacy } = settingsOf(user);
  const result = { ...pick(user, PUBLIC_FIELDS), avatar, headerColor, titleKey, favoriteType };
  for (const [flag, field] of Object.entries(HIDDEN_BY)) {
    if (!privacy[flag]) result[field] = null;
  }
  return result;
}

module.exports = { ownUser, publicUser };
