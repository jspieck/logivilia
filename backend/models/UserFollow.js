// FollowerId follows FollowedId (migration 20261128-03). The number of
// followers is public; who they are only the followed user and Admins see.

module.exports = (sequelize, DataTypes) => {
  const UserFollow = sequelize.define('UserFollow', {}, {
    indexes: [
      { unique: true, fields: ['FollowerId', 'FollowedId'] },
      { fields: ['FollowedId'] }
    ]
  });

  UserFollow.associate = function (models) {
    UserFollow.belongsTo(models.User, { as: 'Follower', foreignKey: 'FollowerId' });
    UserFollow.belongsTo(models.User, { as: 'Followed', foreignKey: 'FollowedId' });
  };

  return UserFollow;
};
