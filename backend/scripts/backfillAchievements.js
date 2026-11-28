// Gives every user the achievement tiers their data already reaches
// (utils/achievements.js). Safe to run again: existing tiers are kept.
//   node scripts/backfillAchievements.js
const { sequelize } = require('../models');
const { backfill } = require('../utils/achievements');

backfill({ logger: console })
  .then(added => console.log(`Added ${added} tier(s).`))
  .catch(err => { console.error(err); process.exitCode = 1; })
  .finally(() => sequelize.close());
