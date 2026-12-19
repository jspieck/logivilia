module.exports = (sequelize, DataTypes) => {
  const Comment = sequelize.define('Comment', {
    // ID of the comment this one answers, -1 for a top-level comment.
    replyId: DataTypes.INTEGER,
    text: DataTypes.TEXT,
    date: DataTypes.DATE,
    // Held by the word filter (utils/wordFilter.js) until an Admin releases
    // it; only Admins see held comments. Migration 20261213-01.
    held: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    }
  });

  Comment.associate = function (models) {
    Comment.belongsTo(models.User);
    Comment.belongsTo(models.Puzzle, { foreignKey: 'PuzzleId' });
    Comment.hasMany(models.CommentUpvote);
  };

  return Comment;
};
