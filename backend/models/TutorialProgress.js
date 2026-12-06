// A tutorial lesson ("Lernen") a user finished (migration 20261206-01).
// lessonKey is the puzzle's tutorialKey, e.g. 'nonogram-03'; doneAt the
// first finish. Finished paths count for the "Absolvent" badge.

module.exports = (sequelize, DataTypes) => {
  const TutorialProgress = sequelize.define('TutorialProgress', {
    lessonKey: {
      type: DataTypes.STRING(40),
      allowNull: false
    },
    doneAt: {
      type: DataTypes.DATE,
      allowNull: false
    }
  }, {
    tableName: 'TutorialProgresses',
    indexes: [
      { unique: true, fields: ['UserId', 'lessonKey'] }
    ]
  });

  TutorialProgress.associate = function (models) {
    TutorialProgress.belongsTo(models.User, { foreignKey: 'UserId' });
  };

  return TutorialProgress;
};
