// One reached achievement tier of a user (migration 20261128-02). `key` is a
// badge from shared/achievements.js, `tier` 1 (Bronze) … 3 (Gold). Rows are
// only added (utils/achievements.js), never taken away, except with the
// account.

module.exports = (sequelize, DataTypes) => {
  const UserAchievement = sequelize.define('UserAchievement', {
    key: {
      type: DataTypes.STRING(20),
      allowNull: false
    },
    tier: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    reachedAt: {
      type: DataTypes.DATE,
      allowNull: false
    }
  }, {
    indexes: [
      { unique: true, fields: ['UserId', 'key', 'tier'] },
      { fields: ['key', 'tier'] }
    ]
  });

  UserAchievement.associate = function (models) {
    UserAchievement.belongsTo(models.User, { foreignKey: 'UserId' });
  };

  return UserAchievement;
};
