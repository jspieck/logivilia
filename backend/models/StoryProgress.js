// Progress of a user in one story case ("Fälle", utils/story.js; migration
// 20261207-01). `state` is the case state as utils/story.js cleanState()
// describes it: solved riddles, cards, stamps, hidden spots found (Lupen,
// Kiki), Lupen in hand, scene, dialogs seen, hints read. Riddles enter
// state.solved only through POST /story/cases/:id/riddles/:rid/solve (or the
// guest upload). solvedAt and stars ({ ohneTipp, lupen, kiki }) are set when
// the final riddle is solved; they give the case's XP (utils/story.js xpOf).

module.exports = (sequelize, DataTypes) => {
  const StoryProgress = sequelize.define('StoryProgress', {
    caseKey: {
      type: DataTypes.STRING(40),
      allowNull: false
    },
    state: {
      type: DataTypes.JSON,
      allowNull: false
    },
    solvedAt: DataTypes.DATE,
    stars: DataTypes.JSON
  }, {
    tableName: 'StoryProgresses',
    indexes: [
      { unique: true, fields: ['UserId', 'caseKey'] }
    ]
  });

  StoryProgress.associate = function (models) {
    StoryProgress.belongsTo(models.User, { foreignKey: 'UserId' });
  };

  return StoryProgress;
};
