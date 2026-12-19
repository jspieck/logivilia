// A report of a comment (migration 20261213-01): ReporterId reported
// CommentId (by UserId, on PuzzleId) for a reason in REASONS, text optional.
// commentText is a copy, so the report still reads after the comment is
// gone. An Admin handles it with resolution 'keep' or 'delete'.

const COMMENT_REPORT_REASONS = ['rude', 'spam', 'spoiler', 'other'];

module.exports = (sequelize, DataTypes) => {
  const CommentReport = sequelize.define('CommentReport', {
    reason: {
      type: DataTypes.STRING(20),
      allowNull: false,
      validate: { isIn: [COMMENT_REPORT_REASONS] }
    },
    text: DataTypes.TEXT,
    commentText: DataTypes.TEXT,
    // 'open' | 'handled'
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'open'
    },
    // 'keep' | 'delete', once handled
    resolution: DataTypes.STRING(20),
    handledAt: DataTypes.DATE
  }, {
    indexes: [
      { fields: ['status', 'createdAt'] },
      { fields: ['CommentId'] }
    ]
  });

  CommentReport.associate = function (models) {
    CommentReport.belongsTo(models.Comment, { foreignKey: 'CommentId', constraints: false });
    CommentReport.belongsTo(models.Puzzle, { foreignKey: 'PuzzleId', constraints: false });
    CommentReport.belongsTo(models.User, { as: 'Author', foreignKey: 'UserId', constraints: false });
    CommentReport.belongsTo(models.User, { as: 'Reporter', foreignKey: 'ReporterId', constraints: false });
    CommentReport.belongsTo(models.User, { as: 'HandledBy', foreignKey: 'HandledById', constraints: false });
  };

  CommentReport.REASONS = COMMENT_REPORT_REASONS;
  return CommentReport;
};
