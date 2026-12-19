const Promise = require('bluebird');
const bcrypt = Promise.promisifyAll(require('bcryptjs'));

function hashPassword (user, options) {
  const SALT_FACTOR = 8;
  if (!user.changed('password')) {
    return;
  }

  return bcrypt.genSalt(SALT_FACTOR)
    .then(salt => bcrypt.hash(user.password, salt))
    .then(hash => {
      user.setDataValue('password', hash);
    });
}

module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define('User', {
    email: {
      type: DataTypes.STRING,
      unique: true
    },
    username: {
      type: DataTypes.STRING,
      unique: true
    },
    role: DataTypes.STRING,
    gender: DataTypes.STRING,
    bio: DataTypes.TEXT,
    birthyear: DataTypes.INTEGER,
    userImageId: DataTypes.INTEGER,
    city: DataTypes.STRING,
    joined: DataTypes.DATE,
    // The old solved*/created* JSON columns may still exist in older
    // databases; they are unused since solves moved to PuzzleSolves.
    password: DataTypes.STRING,
    resetPasswordToken: DataTypes.STRING,
    // Unix seconds
    resetPasswordExpires: DataTypes.BIGINT,
    // Set when the user opens the link from the verification e-mail.
    // Unverified users cannot comment or publish puzzles.
    emailVerified: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    // SHA-256 of the token in the verification link
    emailVerificationToken: DataTypes.STRING,
    // Settings (migration 20261128-01). Null / missing keys mean the defaults
    // in shared/userSettings.json; read them through utils/userSettings.js.
    avatar: DataTypes.STRING(20),
    headerColor: DataTypes.STRING(20),
    titleKey: DataTypes.STRING(40),
    favoriteType: DataTypes.STRING(20),
    privacy: DataTypes.JSON,
    preferences: DataTypes.JSON,
    notifications: DataTypes.JSON,
    // New address waiting for its confirmation link (emailVerificationToken)
    pendingEmail: DataTypes.STRING,
    passwordChangedAt: DataTypes.DATE,
    // "Überall abmelden": tokens issued before this are rejected
    sessionsRevokedAt: DataTypes.DATE,
    // Vitrine: up to 3 badge keys (shared/achievements.js), JSON array;
    // migration 20261128-02. Read through utils/userSettings.js.
    pinnedAchievements: DataTypes.JSON,
    // Last weekly "new puzzles of people you follow" e-mail
    // (utils/followMails.js); migration 20261128-03.
    followDigestAt: DataTypes.DATE,
    // Moderation (migration 20261213-01, utils/moderation.js), each with a
    // reason the user sees: no comments until mutedUntil, no new or
    // resubmitted puzzles while publishBlocked, no login once lockedAt.
    mutedUntil: DataTypes.DATE,
    muteReason: DataTypes.TEXT,
    publishBlocked: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    publishBlockReason: DataTypes.TEXT,
    lockedAt: DataTypes.DATE,
    lockReason: DataTypes.TEXT
  }, {
    hooks: {
      beforeSave: hashPassword,
    }
  });

  User.associate = function(models) {
    User.hasMany(models.Puzzle, { foreignKey: 'UserId' });
    User.hasMany(models.PuzzleSolve, { foreignKey: 'UserId' });
    User.hasMany(models.PuzzleRating, { foreignKey: 'UserId' });
    User.hasMany(models.UserSession, { foreignKey: 'UserId' });
    User.hasMany(models.UserAchievement, { foreignKey: 'UserId' });
  };

  User.prototype.comparePassword = function (password) {
    return bcrypt.compareAsync(password, this.password);
  };

  return User;
};