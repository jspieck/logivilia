// One entry of the Admin audit log (migration 20261213-01, written by
// utils/auditLog.js): who (AdminId) did what (action) to which thing
// (targetType + targetId), with details as JSON.

module.exports = (sequelize, DataTypes) => {
  const AdminAction = sequelize.define('AdminAction', {
    action: {
      type: DataTypes.STRING(40),
      allowNull: false
    },
    // 'puzzle' | 'user' | 'comment' | 'report' | 'commentReport' | 'filterWord'
    targetType: DataTypes.STRING(20),
    targetId: DataTypes.INTEGER,
    details: DataTypes.JSON
  }, {
    indexes: [
      { fields: ['createdAt'] },
      { fields: ['targetType', 'targetId'] }
    ]
  });

  AdminAction.associate = function (models) {
    AdminAction.belongsTo(models.User, { as: 'Admin', foreignKey: 'AdminId' });
  };

  return AdminAction;
};
