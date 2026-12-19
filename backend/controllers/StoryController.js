// Story mode ("Fälle", audit B1b); see utils/story.js.
//
// Open to everyone: the case list, a case (without answers) and checking a
// riddle's answer. Logged in, a correct answer also records the riddle on
// the account (StoryProgresses), and the final riddle solves the case
// (XP, stars). Guests keep their progress in the browser and upload it once
// after logging in (importProgress), like the tutorial paths.

const { sendError } = require('../utils/apiError');
const story = require('../utils/story');
const { checkNut, explanationOf } = require('../utils/storyNuts');
const { getPlugin } = require('../puzzles');
const { puzzleData } = require('../utils/puzzleView');
const { STATUS } = require('../utils/puzzleStatus');
const optionalUser = require('../policies/optionalUser');
const achievements = require('../utils/achievements');
const { Puzzle, StoryProgress } = require('../models');

const MAX_IMPORT = 20;

const parse = value => (typeof value === 'string' ? JSON.parse(value) : value);

/** The progress row of a user in a case (created empty when missing). */
async function progressRow (userId, found) {
  const [row] = await StoryProgress.findOrCreate({
    where: { UserId: userId, caseKey: found.meta.id },
    defaults: { state: story.emptyState(found) }
  });
  return row;
}

/** What the browser gets of a progress row. */
function progressView (found, row) {
  const state = story.cleanState(found, parse(row.state));
  return {
    state,
    solvedAt: row.solvedAt ? new Date(row.solvedAt).toISOString() : null,
    stars: parse(row.stars) || null,
    xp: story.xpOf(found, { state, solvedAt: row.solvedAt, stars: parse(row.stars) })
  };
}

/** Marks the case solved on the row (stars from the state). */
function solveCase (found, row, state) {
  if (row.solvedAt) return;
  row.solvedAt = new Date();
  row.stars = story.starsOf(found, state);
}

/** Is the answer to a board riddle right? (the puzzle's plugin decides) */
async function checkBoard (caseId, riddle, answer) {
  const puzzle = await Puzzle.findOne({ where: { tutorialKey: story.storyKey(caseId, riddle.id), status: STATUS.STORY } });
  if (!puzzle) return null;
  return { solved: getPlugin(puzzle.type).validate(puzzleData(puzzle), answer) === true };
}

async function levelOf (userId) {
  try {
    const level = await achievements.levelOfUser(userId);
    return { level: level.level, xp: level.xp };
  } catch (err) {
    console.error('[story] level failed:', err);
    return null;
  }
}

module.exports = {
  // GET /story/cases -> { cases: [{ id, title, teaser, ... }] }
  async index (req, res) {
    try {
      res.send({ cases: story.listCases() });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'STORY_FAILED');
    }
  },

  // GET /story/cases/:caseId -> { case, script, clues, puzzles }, no answers.
  async show (req, res) {
    try {
      const found = story.findCase(req.params.caseId);
      if (!found) return sendError(res, 404, 'STORY_NOT_FOUND');
      res.send(await story.publicCase(found));
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'STORY_FAILED');
    }
  },

  // POST /story/cases/:caseId/riddles/:riddleId/solve { answer, assisted? }
  // -> { solved, hits?, explanation?, recorded, progress?, caseSolved, level? }
  // Wrong answers are a normal answer ({ solved: false }), not an error.
  // Logged in, a correct answer records the riddle if its requirements are
  // met (recorded: false otherwise); the final riddle solves the case.
  async solve (req, res) {
    try {
      const found = story.findCase(req.params.caseId);
      const riddle = found && story.riddleOf(found, req.params.riddleId);
      if (!riddle) return sendError(res, 404, 'STORY_NOT_FOUND');
      const answer = req.body ? req.body.answer : undefined;
      const result = riddle.type === 'nut'
        ? checkNut(riddle, answer)
        : await checkBoard(found.meta.id, riddle, answer);
      if (!result) return sendError(res, 404, 'STORY_NOT_FOUND');
      const reply = { ...result, recorded: false, caseSolved: false };
      if (result.solved && riddle.type === 'nut') reply.explanation = explanationOf(riddle);
      const user = result.solved ? await optionalUser(req) : null;
      if (!user) return res.send(reply);

      const row = await progressRow(user.id, found);
      const state = story.cleanState(found, parse(row.state));
      if (!state.solved.includes(riddle.id)) {
        if (!story.canRecord(found, riddle, state)) {
          return res.send({ ...reply, progress: progressView(found, row) });
        }
        state.solved.push(riddle.id);
      }
      if (riddle.final && req.body.assisted === true && !row.solvedAt) state.finalAssisted = true;
      if (riddle.final) solveCase(found, row, state);
      row.state = state;
      row.changed('state', true);
      await row.save();
      res.send({
        ...reply,
        recorded: true,
        caseSolved: Boolean(riddle.final),
        progress: progressView(found, row),
        level: await levelOf(user.id)
      });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'STORY_FAILED');
    }
  },

  // GET /users/me/story -> { progress: { [caseId]: { state, solvedAt, stars, xp } } }
  async mine (req, res) {
    try {
      const rows = await StoryProgress.findAll({ where: { UserId: req.user.id } });
      const progress = {};
      for (const row of rows) {
        const found = story.loadCase(row.caseKey);
        if (found) progress[row.caseKey] = progressView(found, row);
      }
      res.send({ progress });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'STORY_FAILED');
    }
  },

  // PUT /users/me/story/:caseId { state } -> { progress }. Saves the
  // browser's state of a case. Solved riddles, the solved date and stars
  // only come from the solve endpoint: `solved` in the body is ignored.
  async save (req, res) {
    try {
      const found = story.findCase(req.params.caseId);
      if (!found) return sendError(res, 404, 'STORY_NOT_FOUND');
      const body = req.body && req.body.state;
      if (!body || typeof body !== 'object') return sendError(res, 400, 'VALIDATION_INVALID');
      const row = await progressRow(req.user.id, found);
      const stored = story.cleanState(found, parse(row.state));
      const next = story.cleanState(found, body);
      next.solved = stored.solved;
      // Once solved, the case keeps its stars; the final's help flag stays.
      next.finalAssisted = stored.finalAssisted || next.finalAssisted;
      row.state = next;
      row.changed('state', true);
      await row.save();
      res.send({ progress: progressView(found, row) });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'STORY_FAILED');
    }
  },

  // POST /users/me/story { cases: { [caseId]: state } } -> { progress, level }.
  // What a guest played in this browser, uploaded after logging in. Merged
  // with the account's: solved riddles, cards, stamps and found spots are
  // joined; Lupen, scene and the rest come from whichever has more riddles
  // solved. A guest state with the final riddle solved solves the case.
  async importProgress (req, res) {
    try {
      const cases = req.body && req.body.cases;
      if (!cases || typeof cases !== 'object' || Array.isArray(cases) || Object.keys(cases).length > MAX_IMPORT) {
        return sendError(res, 400, 'VALIDATION_INVALID');
      }
      for (const [caseId, raw] of Object.entries(cases)) {
        const found = story.findCase(caseId);
        if (!found) continue;
        const row = await progressRow(req.user.id, found);
        const mine = story.cleanState(found, parse(row.state));
        const guest = story.cleanState(found, raw);
        const base = guest.solved.length > mine.solved.length ? guest : mine;
        const join = key => [...new Set([...mine[key], ...guest[key]])];
        const merged = {
          ...base,
          solved: join('solved'),
          cards: join('cards'),
          stamps: join('stamps'),
          found: join('found'),
          seen: join('seen'),
          kiki: mine.kiki || guest.kiki,
          finalAssisted: guest.solved.includes(found.puzzles.find(p => p.final)?.id) && !mine.solved.length
            ? guest.finalAssisted
            : mine.finalAssisted || guest.finalAssisted,
          hints: { ...guest.hints, ...mine.hints }
        };
        const final = found.puzzles.find(p => p.final);
        if (final && merged.solved.includes(final.id)) solveCase(found, row, merged);
        row.state = merged;
        row.changed('state', true);
        await row.save();
      }
      const rows = await StoryProgress.findAll({ where: { UserId: req.user.id } });
      const progress = {};
      for (const row of rows) {
        const found = story.loadCase(row.caseKey);
        if (found) progress[row.caseKey] = progressView(found, row);
      }
      res.send({ progress, level: await levelOf(req.user.id) });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'STORY_FAILED');
    }
  }
};
