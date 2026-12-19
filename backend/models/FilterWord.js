// A word that holds a new comment for an Admin's review (migration
// 20261213-01, used by utils/wordFilter.js). Stored lower-case; a trailing
// "*" matches every word that starts with it.

module.exports = (sequelize, DataTypes) => {
  const FilterWord = sequelize.define('FilterWord', {
    word: {
      type: DataTypes.STRING(60),
      allowNull: false,
      unique: true
    }
  });
  return FilterWord;
};
