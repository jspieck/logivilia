// "Meine Rätsel" and the statistics of one own puzzle
// (docs/USER_AREA_PLAN.md, Phase 2):
//   GET /my/puzzles                 own puzzles in every status, with numbers
//   GET /my/feedback                newest comments of others on own puzzles
//   GET /my/puzzles/:puzzleId/stats one puzzle in detail (author or Admin)
// Everything counts other players only: the author's own solves, saves,
// ratings and comments are left out. Calculations: utils/creatorStats.js.

const { Op } = require('sequelize');
const { User, Puzzle, PuzzleSolve, PuzzleProgress, PuzzleRating, Comment, CommentUpvote, sequelize } = require('../models');
const { getPlugin } = require('../puzzles');
const { listPuzzle, puzzleData } = require('../utils/puzzleView');
const { sendError } = require('../utils/apiError');
const { STATUS, isOwner, isAdmin } = require('../utils/puzzleStatus');
const S = require('../utils/userStats');
const C = require('../utils/creatorStats');

const TREND_WEEKS = 8;
const DETAIL_WEEKS = 16;
const FEEDBACK_LENGTH = 4;
const DETAIL_COMMENTS = 4;
const FASTEST = 5;
const SNIPPET = 200;
// The solution picture on the detail page, nonograms up to this size.
const PREVIEW_MAX_CELLS = 40 * 40;

/** Rows by anyone but `ownerId` (rows of deleted users have no UserId). */
const notBy = ownerId => ({ [Op.or]: [{ UserId: null }, { UserId: { [Op.ne]: ownerId } }] });

const puzzleRef = p => ({
  id: p.id,
  type: p.type,
  name: p.name,
  names: p.names || null,
  width: p.width ?? null,
  height: p.height ?? null,
  difficulty: p.difficulty ?? null
});

const snippet = text => String(text || '').slice(0, SNIPPET);

/** The comments of `ids` with their author's name, newest first. */
function commentsOf (ids) {
  if (!ids.length) return [];
  return Comment.findAll({
    attributes: ['id', 'PuzzleId', 'UserId', 'replyId', 'text', 'date', 'createdAt'],
    where: { PuzzleId: ids, held: false },
    include: [{ model: User, attributes: ['id', 'username'] }],
    order: [['date', 'DESC'], ['createdAt', 'DESC'], ['id', 'DESC']]
  });
}

/** Comment as the creator pages show it. */
const commentView = (c, open) => ({
  id: c.id,
  puzzleId: c.PuzzleId,
  user: c.User ? c.User.username : null,
  date: c.date || c.createdAt,
  text: snippet(c.text),
  open
});

/** Per puzzle id: { list (comments by others), open (Set of unanswered ids) }. */
function groupComments (comments, ownerId) {
  const byPuzzle = new Map();
  for (const c of comments) {
    if (!byPuzzle.has(c.PuzzleId)) byPuzzle.set(c.PuzzleId, []);
    byPuzzle.get(c.PuzzleId).push(c);
  }
  const result = new Map();
  for (const [id, list] of byPuzzle) {
    result.set(id, { list: list.filter(c => c.UserId !== ownerId), open: C.unansweredComments(list, ownerId) });
  }
  return result;
}

/** The nonogram's solution as a small picture, or null. */
function solutionPreview (puzzle) {
  if (puzzle.type !== 'nonogram') return null;
  const data = puzzleData(puzzle);
  const width = Number(data.width);
  const height = Number(data.height);
  if (!width || !height || width * height > PREVIEW_MAX_CELLS || !Array.isArray(data.solution)) return null;
  const rows = data.solution.slice(0, height);
  if (rows.length !== height || rows.some(row => !Array.isArray(row) || row.length < width)) return null;
  return {
    width,
    height,
    cells: rows.flatMap(row => row.slice(0, width).map(v => Number(v) || 0)),
    colors: Array.isArray(data.colors) ? data.colors : []
  };
}

/** Average best time of other puzzles in the same record category, or null. */
async function categoryAverage (puzzle) {
  const category = S.recordCategory(puzzle);
  if (!category) return null;
  const rows = await PuzzleSolve.findAll({
    attributes: [
      [sequelize.col('Puzzle.type'), 'type'],
      [sequelize.col('Puzzle.width'), 'width'],
      [sequelize.col('Puzzle.height'), 'height'],
      [sequelize.col('Puzzle.difficulty'), 'difficulty'],
      [sequelize.fn('SUM', sequelize.col('PuzzleSolve.bestSeconds')), 'total'],
      [sequelize.fn('COUNT', sequelize.col('PuzzleSolve.bestSeconds')), 'count']
    ],
    where: { bestSeconds: { [Op.gt]: 0 }, PuzzleId: { [Op.ne]: puzzle.id } },
    include: [{ model: Puzzle, attributes: [], where: { type: puzzle.type, status: STATUS.PUBLISHED } }],
    group: [sequelize.col('Puzzle.type'), sequelize.col('Puzzle.width'), sequelize.col('Puzzle.height'), sequelize.col('Puzzle.difficulty')],
    raw: true
  });
  let total = 0;
  let count = 0;
  for (const row of rows) {
    if (S.recordCategory(row) !== category) continue;
    total += Number(row.total);
    count += Number(row.count);
  }
  return count ? { category, seconds: Math.round(total / count), solves: count } : { category, seconds: null, solves: 0 };
}

module.exports = {
  // GET /my/puzzles - the logged-in user's own puzzles in every status, most
  // recently changed first: [{ ...listPuzzle, status, reviewNote, createdAt,
  // updatedAt, stats: { solves, solvesThisWeek, trend: number[8] (oldest
  // first), averageSeconds, rating: { average, count, counts[5] }, comments,
  // unanswered } }]. Numbers count other players only.
  async mine (req, res) {
    try {
      const ownerId = req.user.id;
      const rows = await Puzzle.findAll({
        attributes: ['id', 'type', 'name', 'names', 'difficulty', 'width', 'height', 'numColor', 'date', 'author',
          'status', 'reviewNote', 'createdAt', 'updatedAt'],
        where: { UserId: ownerId },
        order: [['updatedAt', 'DESC'], ['id', 'DESC']]
      });
      const ids = rows.map(p => p.id);
      const today = S.berlinDay(new Date());
      const trendStart = S.berlinStart(S.dayKey(S.dayNumber(S.mondayOf(today)) - 7 * (TREND_WEEKS - 1)));
      const [totals, recent, ratings, comments] = ids.length
        ? await Promise.all([
          PuzzleSolve.findAll({
            attributes: ['PuzzleId', [sequelize.fn('COUNT', sequelize.col('id')), 'solves'], [sequelize.fn('AVG', sequelize.col('bestSeconds')), 'avg']],
            where: { PuzzleId: ids, ...notBy(ownerId) },
            group: ['PuzzleId'],
            raw: true
          }),
          PuzzleSolve.findAll({
            attributes: ['PuzzleId', 'createdAt'],
            where: { PuzzleId: ids, createdAt: { [Op.gte]: trendStart }, ...notBy(ownerId) },
            raw: true
          }),
          PuzzleRating.findAll({
            attributes: ['PuzzleId', 'rating', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
            where: { PuzzleId: ids, ...notBy(ownerId) },
            group: ['PuzzleId', 'rating'],
            raw: true
          }),
          commentsOf(ids)
        ])
        : [[], [], [], []];
      const totalById = new Map(totals.map(r => [r.PuzzleId, r]));
      const commentsById = groupComments(comments, ownerId);
      res.send(rows.map(p => {
        const total = totalById.get(p.id);
        const trend = C.weeklyCounts(recent.filter(r => r.PuzzleId === p.id).map(r => r.createdAt), TREND_WEEKS, today).map(w => w.count);
        const talk = commentsById.get(p.id);
        return listPuzzle(p, {
          status: p.status,
          reviewNote: p.reviewNote ?? null,
          createdAt: p.createdAt,
          updatedAt: p.updatedAt,
          stats: {
            solves: total ? Number(total.solves) : 0,
            solvesThisWeek: trend[trend.length - 1],
            trend,
            averageSeconds: total && total.avg != null ? Math.round(Number(total.avg)) : null,
            rating: C.ratingBreakdown(ratings.filter(r => r.PuzzleId === p.id)),
            comments: talk ? talk.list.length : 0,
            unanswered: talk ? talk.open.size : 0
          }
        });
      }));
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'PUZZLE_LIST_FAILED');
    }
  },

  // GET /my/feedback - newest comments of others on the user's published
  // puzzles: { items: [{ id, puzzle, user, date, text, open }], total, unanswered }
  async feedback (req, res) {
    try {
      const ownerId = req.user.id;
      const puzzles = await Puzzle.findAll({
        attributes: ['id', 'type', 'name', 'names', 'width', 'height', 'difficulty'],
        where: { UserId: ownerId, status: STATUS.PUBLISHED }
      });
      const byId = new Map(puzzles.map(p => [p.id, p]));
      const grouped = groupComments(await commentsOf(puzzles.map(p => p.id)), ownerId);
      const all = [];
      let unanswered = 0;
      for (const { list, open } of grouped.values()) {
        unanswered += open.size;
        for (const c of list) all.push({ c, open: open.has(c.id) });
      }
      const when = c => new Date(c.date || c.createdAt).getTime();
      all.sort((a, b) => when(b.c) - when(a.c) || b.c.id - a.c.id);
      res.send({
        items: all.slice(0, FEEDBACK_LENGTH).map(({ c, open }) => ({ ...commentView(c, open), puzzle: puzzleRef(byId.get(c.PuzzleId)) })),
        total: all.length,
        unanswered
      });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'USER_STATS_FAILED');
    }
  },

  // GET /my/puzzles/:puzzleId/stats - one puzzle in detail, for its author or
  // an Admin: { puzzle, preview, lastSolvedAt, kpis, weeks, funnel, giveUp,
  // times, categoryAverage, rating, comments, fastest }
  async puzzleStats (req, res) {
    try {
      const id = parseInt(req.params.puzzleId, 10);
      const puzzle = Number.isInteger(id) && id > 0 ? await Puzzle.findByPk(id) : null;
      if (!puzzle) return sendError(res, 404, 'PUZZLE_NOT_FOUND');
      if (!isOwner(puzzle, req.user) && !isAdmin(req.user)) return sendError(res, 403, 'FORBIDDEN');
      // An Admin sees the numbers as the author would (the author's own rows left out).
      const ownerId = puzzle.UserId ?? -1;
      const others = { PuzzleId: puzzle.id, ...notBy(ownerId) };
      const today = S.berlinDay(new Date());

      const [solves, saves, ratings, comments, upvotes, categoryAvg] = await Promise.all([
        PuzzleSolve.findAll({
          attributes: ['UserId', 'bestSeconds', 'createdAt'],
          where: others,
          include: [{ model: User, attributes: ['username'] }],
          order: [['createdAt', 'DESC']]
        }),
        PuzzleProgress.findAll({ attributes: ['UserId', 'state'], where: others }),
        PuzzleRating.findAll({ attributes: ['rating'], where: others, raw: true }),
        commentsOf([puzzle.id]),
        CommentUpvote.findAll({
          attributes: ['CommentId', [sequelize.fn('COUNT', sequelize.col('CommentUpvote.id')), 'count']],
          include: [{ model: Comment, attributes: [], where: { PuzzleId: puzzle.id } }],
          group: ['CommentId'],
          raw: true
        }),
        categoryAverage(puzzle)
      ]);

      // Saves of players who solved the puzzle anyway are replays, not open games.
      const solvers = new Set(solves.map(s => s.UserId).filter(u => u != null));
      const plugin = getPlugin(puzzle.type);
      const percents = saves
        .filter(s => !solvers.has(s.UserId))
        .map(s => plugin.progressPercent(typeof s.state === 'string' ? safeParse(s.state) : s.state));
      const giveUp = C.giveUpPoint(percents);

      const timed = solves.filter(s => s.bestSeconds > 0);
      const seconds = timed.map(s => s.bestSeconds);
      const average = seconds.length ? Math.round(seconds.reduce((a, b) => a + b, 0) / seconds.length) : null;
      const weeks = C.weeklyCounts(solves.map(s => s.createdAt), DETAIL_WEEKS, today);
      const started = solves.length + giveUp.open;

      const talk = groupComments(comments, ownerId).get(puzzle.id) || { list: [], open: new Set() };
      const ups = new Map(upvotes.map(u => [u.CommentId, Number(u.count)]));

      const fastest = [...timed]
        .sort((a, b) => a.bestSeconds - b.bestSeconds || new Date(a.createdAt) - new Date(b.createdAt))
        .slice(0, FASTEST)
        .map((s, i) => ({ rank: i + 1, user: s.User ? s.User.username : null, seconds: s.bestSeconds }));

      res.send({
        puzzle: {
          ...puzzleRef(puzzle),
          status: puzzle.status,
          date: puzzle.date || null,
          createdAt: puzzle.createdAt
        },
        preview: solutionPreview(puzzle),
        lastSolvedAt: solves.length ? solves[0].createdAt : null,
        kpis: {
          solves: solves.length,
          solvesThisWeek: weeks[weeks.length - 1].count,
          solveRate: started ? Math.round((solves.length / started) * 100) : null,
          averageSeconds: average,
          fastestSeconds: seconds.length ? Math.min(...seconds) : null
        },
        weeks,
        funnel: { started, solved: solves.length, open: giveUp.open },
        giveUp,
        times: C.timeHistogram(seconds),
        categoryAverage: categoryAvg,
        rating: C.ratingBreakdown(ratings),
        comments: {
          total: talk.list.length,
          unanswered: talk.open.size,
          items: talk.list.slice(0, DETAIL_COMMENTS).map(c => ({ ...commentView(c, talk.open.has(c.id)), upvotes: ups.get(c.id) || 0 }))
        },
        fastest
      });
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'USER_STATS_FAILED');
    }
  }
};

function safeParse (text) {
  try { return JSON.parse(text); } catch { return null; }
}
