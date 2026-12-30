// Solves of a mosaic that was put together from single nonograms (e.g.
// "Mag Karotten" from "Mag Karotten-0" to "-3"): whoever solved every part
// has solved the mosaic. Called when an Admin approves it, because nothing is
// recorded for unpublished puzzles.
//
// Parts are found by their picture (same size, same colour in every cell),
// not by name, so renaming a puzzle does not matter.

const { Puzzle, PuzzleSolve } = require('../models');
const { isTiled, puzzleData } = require('./puzzleView');

/** The grid as one string of cell colours (0 is the background, the last colour). */
function pictureKey (grid, colors) {
  const names = colors.map(c => String(c).toLowerCase());
  return grid.map(row => row.map(v => names[v === 0 ? names.length - 1 : v - 1]).join()).join(';');
}

/**
 * Records `mosaic` as solved for everyone who solved all its tiles as single
 * nonograms. The date is that of their last part; there is no best time,
 * since nobody played the mosaic itself.
 * @returns {Promise<number[]>} the users' IDs
 */
async function carryOverPartSolves (mosaic, { transaction } = {}) {
  if (mosaic.type !== 'nonogram' || !isTiled(mosaic)) return [];
  const { tilesOf, sliceGrid } = await import('../../shared/puzzles/tiles.js');
  const data = puzzleData(mosaic);
  const tiles = tilesOf(data);

  const candidates = await Puzzle.findAll({
    attributes: ['id', 'data'],
    where: {
      type: 'nonogram',
      tiled: false,
      width: [...new Set(tiles.map(t => t.width))],
      height: [...new Set(tiles.map(t => t.height))]
    },
    transaction
  });
  const idsByPicture = new Map();
  for (const puzzle of candidates) {
    const { solution, colors } = puzzleData(puzzle);
    if (!Array.isArray(solution) || !Array.isArray(colors)) continue;
    const key = pictureKey(solution, colors);
    idsByPicture.set(key, [...(idsByPicture.get(key) || []), puzzle.id]);
  }
  const partIds = tiles.map(tile => idsByPicture.get(pictureKey(sliceGrid(data.solution, tile), data.colors)) || []);
  if (partIds.some(ids => !ids.length)) return [];

  const solves = await PuzzleSolve.findAll({
    attributes: ['UserId', 'PuzzleId', 'createdAt'],
    where: { PuzzleId: [...new Set(partIds.flat())] },
    raw: true,
    transaction
  });
  const byUser = new Map();
  for (const solve of solves) {
    if (!solve.UserId) continue;
    if (!byUser.has(solve.UserId)) byUser.set(solve.UserId, new Map());
    byUser.get(solve.UserId).set(solve.PuzzleId, new Date(solve.createdAt).getTime());
  }

  const rows = [];
  for (const [UserId, solved] of byUser) {
    // When each tile was first solved; Infinity for a missing one.
    const dates = partIds.map(ids => Math.min(...ids.map(id => solved.get(id) ?? Infinity)));
    const last = Math.max(...dates);
    if (last === Infinity) continue;
    rows.push({ UserId, PuzzleId: mosaic.id, bestSeconds: null, createdAt: new Date(last), updatedAt: new Date(last) });
  }
  if (rows.length) {
    await PuzzleSolve.bulkCreate(rows, { ignoreDuplicates: true, transaction });
  }
  return rows.map(row => row.UserId);
}

module.exports = { carryOverPartSolves };
