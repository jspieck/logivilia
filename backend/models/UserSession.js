// One login of a user on one device (migration 20261128-01). The JWT carries
// the row's id as `sid`; passport.js rejects tokens whose row is gone, so
// deleting a row signs that device out. `browser`, `os` and `device` come
// from the User-Agent (utils/sessions.js); no IP or location is stored.

module.exports = (sequelize, DataTypes) => {
  const UserSession = sequelize.define('UserSession', {
    id: {
      type: DataTypes.STRING(36),
      primaryKey: true
    },
    browser: DataTypes.STRING(40),
    os: DataTypes.STRING(40),
    // 'desktop' | 'phone' | 'tablet'
    device: DataTypes.STRING(20),
    lastSeenAt: {
      type: DataTypes.DATE,
      allowNull: false
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: false
    }
  }, {
    indexes: [{ fields: ['UserId'] }]
  });

  UserSession.associate = function (models) {
    UserSession.belongsTo(models.User, { foreignKey: 'UserId' });
  };

  return UserSession;
};
