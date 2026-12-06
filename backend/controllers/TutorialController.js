// Tutorial paths ("Lernen", audit B1); see utils/tutorials.js.
//
// Finished lessons of logged-in players are stored in TutorialProgresses;
// finished paths count for the "Absolvent" badge (achievement group
// 'learn'). Guests keep their progress in the browser and upload it once
// after logging in (importDone).

const { sendError } = require('../utils/apiError');
const { isPuzzleType, getPlugin } = require('../puzzles');
const { tutorialPath, isTutorialKey } = require('../utils/tutorials');
const { puzzleData } = require('../utils/puzzleView');
const { STATUS } = require('../utils/puzzleStatus');
const { award } = require('../utils/achievements');
const optionalUser = require('../policies/optionalUser');
const { Puzzle, TutorialProgress } = require('../models');

const MAX_IMPORT = 100;

/** { [lessonKey]: ISO date } of a user. */
async function doneMap (userId) {
  const rows = await TutorialProgress.findAll({ attributes: ['lessonKey', 'doneAt'], where: { UserId: userId }, raw: true });
  return Object.fromEntries(rows.map(r => [r.lessonKey, new Date(r.doneAt).toISOString()]));
}

/** Badge tiers reached by finishing lessons; never fails the request. */
async function awardLearn (userId) {
  try {
    return await award(userId, ['learn']);
  } catch (err) {
    console.error('[achievements] learn award failed:', err);
    return [];
  }
}

module.exports = {
  // GET /tutorials/:type -> { type, lessons: [{ key, id, name, difficulty }] }
  // in path order. Open to everyone.
  async path (req, res) {
    try {
      const { type } = req.params;
      if (!isPuzzleType(type)) {
        return sendError(res, 404, 'PUZZLE_NOT_FOUND');
      }
      res.send({ type, lessons: await tutorialPath(type) });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'TUTORIALS_FETCH_FAILED');
    }
  },

  // POST /tutorials/:key/solve { answer } -> { solved, recorded, newTiers }.
  // Checks the answer; for a logged-in player a correct one finishes the
  // lesson on the account (once) and may reach a tier of "Absolvent".
  async solve (req, res) {
    try {
      const { key } = req.params;
      const puzzle = isTutorialKey(key) && await Puzzle.findOne({ where: { tutorialKey: key, status: STATUS.TUTORIAL } });
      if (!puzzle) {
        return sendError(res, 404, 'PUZZLE_NOT_FOUND');
      }
      const solved = getPlugin(puzzle.type).validate(puzzleData(puzzle), req.body && req.body.answer) === true;
      const user = solved ? await optionalUser(req) : null;
      if (!user) {
        return res.send({ solved, recorded: false, newTiers: [] });
      }
      await TutorialProgress.findOrCreate({ where: { UserId: user.id, lessonKey: key }, defaults: { doneAt: new Date() } });
      res.send({ solved, recorded: true, newTiers: await awardLearn(user.id) });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'TUTORIALS_FETCH_FAILED');
    }
  },

  // GET /users/me/tutorials -> { done: { [lessonKey]: ISO date } }
  async mine (req, res) {
    try {
      res.send({ done: await doneMap(req.user.id) });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'TUTORIALS_FETCH_FAILED');
    }
  },

  // POST /users/me/tutorials { keys: [lessonKey] } -> { done, newTiers }.
  // Lessons a guest finished in this browser, uploaded after logging in.
  // Unknown keys are ignored; already finished ones keep their date.
  async importDone (req, res) {
    try {
      const keys = Array.isArray(req.body && req.body.keys) ? req.body.keys : null;
      if (!keys || keys.length > MAX_IMPORT) {
        return sendError(res, 400, 'VALIDATION_INVALID');
      }
      const valid = [...new Set(keys.filter(isTutorialKey))];
      if (valid.length) {
        const doneAt = new Date();
        await TutorialProgress.bulkCreate(valid.map(lessonKey => ({ UserId: req.user.id, lessonKey, doneAt })), { ignoreDuplicates: true });
      }
      const newTiers = valid.length ? await awardLearn(req.user.id) : [];
      res.send({ done: await doneMap(req.user.id), newTiers });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'TUTORIALS_FETCH_FAILED');
    }
  }
};
