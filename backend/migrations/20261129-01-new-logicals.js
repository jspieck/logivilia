// Adds the ten Logikrätsel of November 2026 (seed/logicals.json, with their
// formal rules from seed/logicalRules.js and their English texts from
// seed/logicalTranslations.en.json) to an existing database. Every one has
// all its clues formalised and exactly one solution
// (node scripts/checkLogicals.js).
//
// Same rules as addSeedNonograms.js: a fresh database (no puzzles yet) is
// left alone, because the seed imports the whole file right after the
// migrations; a logical that already exists with the same name is skipped,
// so running it again changes nothing; new puzzles belong to the first Admin.
// down removes them again, but only ones nobody has solved, rated or
// commented on yet.

const seedLogicals = require('../seed/logicals.json');
const TRANSLATIONS = require('../seed/logicalTranslations.en.json');
const { formalize } = require('../seed/logicalRules');
const { toPuzzleRow } = require('../utils/legacyPuzzles');

const NAMES = [
  'Flohmarkt am Sonntag', 'Eis für alle', 'Drachenfest', 'Frühschicht in der Backstube', 'Urlaubsgrüße',
  'Kürbisfest', 'Musikschule', 'Überfällige Bücher', 'Abfahrt am Hauptbahnhof', 'Schachturnier'
];

/** The seed rows as stored: formal rules and the English translation added. */
function seedRows () {
  return NAMES.map(name => {
    const matches = seedLogicals.filter(p => p.name === name);
    if (matches.length !== 1) {
      throw new Error(`seed/logicals.json has ${matches.length} logicals named "${name}", expected 1`);
    }
    const result = formalize(name, matches[0]);
    if (!result || result.gaps.length || result.conflicts.length) {
      throw new Error(`seed/logicalRules.js has no complete rules for "${name}"`);
    }
    const en = TRANSLATIONS[name];
    return en ? { ...result.data, translations: { en } } : result.data;
  });
}

async function up (qi) {
  const rows = seedRows();
  const { sequelize } = qi;
  const q = name => qi.quoteIdentifier(name);
  const select = (sql, replacements = []) =>
    sequelize.query(sql, { replacements, type: sequelize.QueryTypes.SELECT });

  const [{ count }] = await select(`SELECT COUNT(*) AS ${q('count')} FROM ${q('Puzzles')}`);
  if (Number(count) === 0) return 0;
  const existing = new Set((await select(
    `SELECT ${q('name')} FROM ${q('Puzzles')} WHERE ${q('type')} = 'logical' AND ${q('name')} IN (?)`, [NAMES]
  )).map(row => row.name));
  // Very old databases have no role column; then the puzzles get no owner.
  const userColumns = await qi.describeTable('Users');
  const [admin] = userColumns.role
    ? await select(`SELECT ${q('id')} FROM ${q('Users')} WHERE ${q('role')} = 'Admin' ORDER BY ${q('id')} LIMIT 1`)
    : [];

  const now = new Date();
  const inserts = rows.filter(row => !existing.has(row.name)).map(row => {
    const puzzle = toPuzzleRow('logical', row, null);
    const names = row.translations ? { en: row.translations.en.name } : null;
    return {
      ...puzzle,
      data: JSON.stringify(puzzle.data),
      names: names ? JSON.stringify(names) : null,
      date: row.date ? new Date(row.date) : now,
      UserId: admin ? admin.id : null,
      status: 'published',
      publishedAt: now,
      createdAt: now,
      updatedAt: now
    };
  });
  if (inserts.length) await qi.bulkInsert('Puzzles', inserts);
  return inserts.length;
}

async function down (qi) {
  const { sequelize } = qi;
  const q = name => qi.quoteIdentifier(name);
  const unused = table => `${q('id')} NOT IN (SELECT ${q('PuzzleId')} FROM ${q(table)} WHERE ${q('PuzzleId')} IS NOT NULL)`;
  await sequelize.query(
    `DELETE FROM ${q('Puzzles')} WHERE ${q('type')} = 'logical' AND ${q('legacyId')} IS NULL AND ${q('name')} IN (?)` +
    ` AND ${unused('PuzzleSolves')} AND ${unused('PuzzleRatings')} AND ${unused('Comments')}`,
    { replacements: [NAMES] }
  );
}

module.exports = { NAMES, seedRows, up, down };
