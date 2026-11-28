// A report of a profile (migration 20261128-03): UserId is the reported
// user, ReporterId who reported it (only Admins see that), reason one of
// REPORT_REASONS, text optional. Admins mark it handled.

const REPORT_REASONS = ['username', 'bio', 'other'];

module.exports = (sequelize, DataTypes) => {
  const UserReport = sequelize.define('UserReport', {
    reason: {
      type: DataTypes.STRING(20),
      allowNull: false,
      validate: { isIn: [REPORT_REASONS] }
    },
    text: DataTypes.TEXT,
    // 'open' | 'handled'
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'open'
    },
    handledAt: DataTypes.DATE
  }, {
    indexes: [
      { fields: ['status', 'createdAt'] },
      { fields: ['UserId'] }
    ]
  });

  UserReport.associate = function (models) {
    UserReport.belongsTo(models.User, { as: 'Reported', foreignKey: 'UserId' });
    UserReport.belongsTo(models.User, { as: 'Reporter', foreignKey: 'ReporterId' });
    UserReport.belongsTo(models.User, { as: 'HandledBy', foreignKey: 'HandledById' });
  };

  UserReport.REASONS = REPORT_REASONS;
  return UserReport;
};
