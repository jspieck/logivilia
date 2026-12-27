// Weekly e-mail "new puzzles of people you follow" (user area Phase 5,
// owner decision 2026-11-28: a weekly digest). Once a week, from Monday
// 08:00 German time, every follower whose switch notifications.follow is on
// (Settings › Benachrichtigungen) and whose address is verified gets one
// e-mail listing the puzzles the people they follow published in the week
// before (Puzzles.publishedAt). Nobody gets one for an empty week.
//
// The window of a digest ends at that Monday 08:00 and starts at the later
// of: the previous digest (Users.followDigestAt), when the follow began, a
// week before. So a puzzle is listed once, also when the server was asleep
// on Monday and the job only runs later in the week.
//
// The e-mails go through utils/mailQueue.js (a few a minute). start() runs
// the job hourly in the web process (app.js); run() is the job itself.

const { Op } = require('sequelize');
const config = require('../config/config');
const { User, Puzzle, UserFollow } = require('../models');
const { STATUS } = require('./puzzleStatus');
const { mailText } = require('./mails');
const { localeOf, settingsOf } = require('./userSettings');
const { berlinDay, berlinStart, mondayOf, dayKey, dayNumber } = require('./userStats');
const mailQueue = require('./mailQueue');

const DIGEST_HOUR = 8;
const HOUR_MS = 60 * 60 * 1000;
const WEEK_MS = 7 * 24 * HOUR_MS;
const MAX_ITEMS = 20;

const TYPE_NAMES = {
  de: { logical: 'Logikrätsel', nonogram: 'Nonogramm', linelog: 'Linelog', blocklog: 'Blocklog', nonogram3d: '3D-Nonogramm' },
  en: { logical: 'logic puzzle', nonogram: 'nonogram', linelog: 'linelog', blocklog: 'blocklog', nonogram3d: '3D nonogram' }
};

/** The last Monday 08:00 (German time) at or before `now`. */
function digestStart (now = new Date()) {
  const monday = mondayOf(berlinDay(now));
  const start = new Date(berlinStart(monday).getTime() + DIGEST_HOUR * HOUR_MS);
  if (start <= now) return start;
  return new Date(berlinStart(dayKey(dayNumber(monday) - 7)).getTime() + DIGEST_HOUR * HOUR_MS);
}

const time = d => (d ? new Date(d).getTime() : 0);

function puzzleName (puzzle, locale) {
  let names = puzzle.names;
  if (typeof names === 'string') {
    try { names = JSON.parse(names); } catch { names = null; }
  }
  return (names && names[locale]) || puzzle.name || `#${puzzle.id}`;
}

/**
 * Queues this week's digests. Returns the number of e-mails queued.
 * @param {Date} [now]
 */
async function run (now = new Date()) {
  const end = digestStart(now);
  const follows = await UserFollow.findAll({ attributes: ['FollowerId', 'FollowedId', 'createdAt'], raw: true });
  if (!follows.length) return 0;

  const recipients = (await User.findAll({
    attributes: ['id', 'email', 'emailVerified', 'preferences', 'notifications', 'followDigestAt'],
    where: {
      id: [...new Set(follows.map(f => f.FollowerId))],
      emailVerified: true,
      [Op.or]: [{ followDigestAt: null }, { followDigestAt: { [Op.lt]: end } }]
    }
  })).filter(u => u.email && settingsOf(u).notifications.follow);
  if (!recipients.length) return 0;

  const earliest = new Date(end.getTime() - WEEK_MS);
  const followedIds = [...new Set(follows.filter(f => recipients.some(r => r.id === f.FollowerId)).map(f => f.FollowedId))];
  const puzzles = await Puzzle.findAll({
    attributes: ['id', 'type', 'name', 'names', 'publishedAt', 'UserId'],
    where: { status: STATUS.PUBLISHED, UserId: followedIds, publishedAt: { [Op.gte]: earliest, [Op.lt]: end } },
    include: [{ model: User, attributes: ['id', 'username'] }],
    order: [['publishedAt', 'ASC'], ['id', 'ASC']]
  });

  const { appUrl } = config.mail;
  let queued = 0;
  for (const recipient of recipients) {
    const mine = follows.filter(f => f.FollowerId === recipient.id);
    const items = puzzles.filter(p => {
      const follow = mine.find(f => f.FollowedId === p.UserId);
      if (!follow) return false;
      const since = Math.max(time(follow.createdAt), time(recipient.followDigestAt), earliest.getTime());
      return time(p.publishedAt) >= since;
    }).slice(0, MAX_ITEMS);
    await recipient.update({ followDigestAt: end }, { hooks: false });
    if (!items.length) continue;
    const locale = localeOf(recipient);
    const types = TYPE_NAMES[locale] || TYPE_NAMES.de;
    mailQueue.enqueue({
      to: recipient.email,
      ...mailText('followDigest', locale, {
        items: items.map(p => ({
          name: puzzleName(p, locale),
          type: types[p.type] || p.type,
          author: p.User ? p.User.username : '',
          link: `${appUrl}/puzzle/${p.id}`
        })),
        settings: `${appUrl}/user/${recipient.id}/einstellungen/benachrichtigungen`
      })
    });
    queued++;
  }
  return queued;
}

let timer = null;

/** Runs the job now (after a minute) and then every hour. Never throws. */
function start () {
  if (timer || process.env.NODE_ENV === 'test') return;
  const safeRun = () => run().then(n => {
    if (n) console.log(`Follow digest: ${n} e-mail(s) queued.`);
  }).catch(err => console.error('Follow digest failed:', err.message));
  setTimeout(safeRun, 60 * 1000).unref();
  timer = setInterval(safeRun, HOUR_MS);
  timer.unref();
}

module.exports = { run, start, digestStart, MAX_ITEMS };
