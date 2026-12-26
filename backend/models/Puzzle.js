// One table for every puzzle type. Columns shared by all types are real
// columns; everything type-specific (grid size, colours, clues, solution)
// lives in `data`, whose shape is defined by the type's plugin in
// shared/puzzles/<type>.js.

module.exports = (sequelize, DataTypes) => {
  const Puzzle = sequelize.define('Puzzle', {
    type: {
      type: DataTypes.STRING(20),
      allowNull: false
    },
    name: DataTypes.STRING,
    // 1-5. Follows from `score` where there is one; logicals: the author's choice.
    difficulty: DataTypes.INTEGER,
    // Open-ended difficulty score of all types but logicals, computed by the
    // server on save (shared/puzzles/difficultyScore.js): the creators' high
    // score. Null for logicals or when the solver ran out of time.
    // BIGINT, so Postgres returns it as a string: read it with Number().
    // Migration 20261220-02.
    score: DataTypes.BIGINT,
    data: {
      type: DataTypes.JSON,
      allowNull: false
    },
    date: DataTypes.DATE,
    author: DataTypes.STRING,
    // ID in the old per-type table (Nonograms, Linelogs, Logicals), so old
    // links such as /nonogramSolve/12 can be redirected. Null for new puzzles.
    legacyId: DataTypes.INTEGER,
    // Copies of data.width / data.height / data.numColor for filtering and
    // sorting the overview in SQL; set by the hook below, null for logic
    // puzzles.
    width: DataTypes.INTEGER,
    height: DataTypes.INTEGER,
    numColor: DataTypes.INTEGER,
    // A mosaic (data.tiles): cut into tiles solved one by one. Set by the
    // hook below too. Migration 20261219-01.
    tiled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    // { [locale]: name } copied from data.translations, so the overview can
    // show translated names without loading `data`. Null when untranslated.
    names: DataTypes.JSON,
    // 'published' (public), 'pending' (waits for an Admin's review),
    // 'rejected' (sent back to the author with reviewNote), 'tutorial'
    // (part of a tutorial path: open to everyone, never listed) or 'story'
    // (a board riddle of a story case, the same rules). Only the author
    // and Admins see puzzles that are not published (utils/puzzleStatus.js).
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'published'
    },
    reviewNote: DataTypes.TEXT,
    // Made by an AI and added by a migration or the seed: starts 'pending',
    // so an Admin checks (and may adjust) it before it goes public. The
    // review queue marks it. Migration 20261220-00.
    aiGenerated: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    // Last "new comment" e-mail to the author (at most one a day)
    commentMailAt: DataTypes.DATE,
    // When the puzzle became public (first time status = 'published'); the
    // weekly follow e-mail lists puzzles by this. Migration 20261128-03.
    publishedAt: DataTypes.DATE,
    // Key of a tutorial puzzle (e.g. 'nonogram-03', status 'tutorial'), from
    // backend/tutorials/<type>.json via utils/tutorials.js; for story riddles
    // 'story:<caseId>:<riddleId>' (utils/story.js). Null otherwise.
    tutorialKey: DataTypes.STRING(40)
  }, {
    hooks: {
      // Not run by bulkCreate (no individualHooks), so the copy-legacy
      // migration never writes these columns before they exist; migration
      // 20261121-02 fills them in.
      beforeSave (puzzle) {
        const { listColumns, nameTranslations } = require('../utils/puzzleView');
        Object.assign(puzzle, listColumns(puzzle));
        puzzle.names = nameTranslations(puzzle);
        if (puzzle.status === 'published' && !puzzle.publishedAt) {
          puzzle.publishedAt = new Date();
        }
      }
    },
    indexes: [
      { fields: ['type'] },
      { fields: ['status', 'type'] },
      { fields: ['type', 'score'] },
      { unique: true, fields: ['type', 'legacyId'] }
    ]
  });

  Puzzle.associate = function (models) {
    Puzzle.belongsTo(models.User, { foreignKey: 'UserId' });
    Puzzle.hasMany(models.PuzzleRating, { foreignKey: 'PuzzleId' });
    Puzzle.hasMany(models.PuzzleSolve, { foreignKey: 'PuzzleId' });
    Puzzle.hasMany(models.Comment, { foreignKey: 'PuzzleId' });
  };

  return Puzzle;
};
