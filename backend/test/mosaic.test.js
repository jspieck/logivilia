// Tests for mosaic puzzles (shared/puzzles/tiles.js): a nonogram or linelog
// cut into tiles that are solved one by one. Checks the tile layout, the
// data check, the clues players get, answer validation, the per-tile
// uniqueness check and the editors' per-tile analysis.

const { test, describe, before } = require('node:test');
const assert = require('node:assert/strict');

let tiles, nonogram, linelog, nonoEd, lineEd, review;
before(async () => {
  tiles = await import('../../shared/puzzles/tiles.js');
  nonogram = (await import('../../shared/puzzles/nonogram.js')).default;
  const linelogModule = await import('../../shared/puzzles/linelog.js');
  linelog = Object.assign(linelogModule.default, { tileData: linelogModule.tileData });
  nonoEd = await import('../../shared/puzzles/nonogramEditor.js');
  lineEd = await import('../../shared/puzzles/linelogEditor.js');
  review = await import('../../shared/puzzles/reviewReport.js');
});

// 4x4 picture, two 2x4 tiles side by side. Each tile on its own is unique:
// left tile is a full 2x2 block plus a single cell, right tile a diagonal
// line through a full column.
const picture = [
  [1, 1, 0, 1],
  [1, 1, 0, 1],
  [0, 0, 1, 1],
  [1, 0, 0, 1]
];
const nonogramData = (extra = {}) => ({
  width: 4, height: 4, numColor: 1, colors: ['#000000', '#ffffff'], solution: picture, tiles: { width: 2, height: 4 }, ...extra
});

describe('tile layout', () => {
  test('cuts row by row, edge tiles smaller', () => {
    const layout = tiles.tileLayout(5, 3, { width: 2, height: 2 });
    assert.equal(layout.length, 6);
    assert.deepEqual(layout.map(t => [t.x, t.y, t.width, t.height]), [
      [0, 0, 2, 2], [2, 0, 2, 2], [4, 0, 1, 2],
      [0, 2, 2, 1], [2, 2, 2, 1], [4, 2, 1, 1]
    ]);
    assert.equal(tiles.tileIndexAt(4, 2, 5, { width: 2, height: 2 }), 5);
  });

  test('join puts slices back together', () => {
    const layout = tiles.tileLayout(4, 4, { width: 2, height: 2 });
    const grids = layout.map(tile => tiles.sliceGrid(picture, tile));
    assert.deepEqual(tiles.joinTiles(4, 4, layout, grids), picture);
  });
});

describe('nonogram mosaic', () => {
  test('checkData accepts tiles and rejects bad ones', () => {
    assert.equal(nonogram.checkData(nonogramData()), null);
    assert.equal(nonogram.checkData(nonogramData({ tiles: null })), null);
    assert.match(nonogram.checkData(nonogramData({ tiles: { width: 1, height: 4 } })), /tiles/);
    assert.match(nonogram.checkData(nonogramData({ tiles: { width: 4, height: 4 } })), /at least two/);
    assert.match(nonogram.checkData(nonogramData({ tiles: { width: 'a', height: 4 } })), /tiles/);
  });

  test('players get the clues of every tile, none for the whole picture', () => {
    const view = nonogram.computeClues(nonogramData());
    assert.equal(view.solution, undefined);
    assert.deepEqual(view.rowClues, []);
    assert.equal(view.tileClues.length, 2);
    assert.deepEqual(view.tileClues[0].rowClues, [[[1, 2]], [[1, 2]], [], [[1, 1]]]);
    assert.deepEqual(view.tileClues[1].columnClues, [[[1, 1]], [[1, 4]]]);
    assert.deepEqual(view.tiles, { width: 2, height: 4 });
  });

  test('validate checks each tile against its own clues', () => {
    assert.equal(nonogram.validate(nonogramData(), picture), true);
    const wrong = picture.map(row => [...row]);
    wrong[3][0] = 0;
    assert.equal(nonogram.validate(nonogramData(), wrong), false);
    assert.equal(nonogram.validate(nonogramData(), [[1]]), false);
  });

  test('checkSolvable reports the tile that is not unique', () => {
    assert.equal(nonogram.checkSolvable(nonogramData()), null);
    // A 2x2 diagonal in the right tile has two solutions.
    const ambiguous = [
      [1, 1, 1, 0],
      [1, 1, 0, 1],
      [0, 0, 0, 0],
      [1, 0, 0, 0]
    ];
    const problem = nonogram.checkSolvable(nonogramData({ solution: ambiguous }));
    assert.equal(problem.code, 'PUZZLE_NOT_UNIQUE');
    assert.equal(problem.params.tile, 2);
    assert.equal(problem.params.column, 2);
  });

  test('progress of a saved mosaic counts solved and started tiles', () => {
    const state = { mosaic: true, tileCount: 4, solved: { 0: {}, 1: {} }, tiles: { 2: { cells: [1, 0, -1, -1] } } };
    assert.equal(nonogram.progressPercent(state), 63);
  });

  test('editor analysis works per tile, empty tiles are fine', () => {
    const grid = [
      [1, 1, 0, 0],
      [1, 1, 0, 0]
    ];
    const result = nonoEd.analyzeTiles(grid, { width: 2, height: 2 });
    assert.equal(result.status, 'unique');
    assert.deepEqual(result.tiles, ['unique', 'empty']);

    const diagonal = [
      [1, 1, 1, 0],
      [1, 1, 0, 1]
    ];
    const ambiguous = nonoEd.analyzeTiles(diagonal, { width: 2, height: 2 });
    assert.equal(ambiguous.status, 'ambiguous');
    assert.deepEqual(ambiguous.ambiguousTiles, [1]);
    assert.ok(ambiguous.cells.every(c => c.x >= 2));
    assert.deepEqual(ambiguous.other.map(row => row.slice(0, 2)), [[1, 1], [1, 1]]);

    const fixes = nonoEd.suggestTileFixes(diagonal, { width: 2, height: 2 }, ambiguous.cells, { colourCount: 1 });
    assert.ok(fixes.length > 0);
    assert.ok(fixes.every(f => f.x >= 2));
  });

  test('review report checks per tile', () => {
    assert.equal(review.solverReport('nonogram', nonogramData()).status, 'unique');
  });
});

describe('linelog mosaic', () => {
  // 4x2 picture in two 2x2 tiles; each tile has one straight path of 2.
  const linePicture = [
    [1, 1, 1, 0],
    [0, 0, 1, 0]
  ];
  const paths = [
    [[0, 0], [1, 0]],
    [[2, 0], [2, 1]]
  ];
  const data = (extra = {}) => ({
    width: 4,
    height: 2,
    numColor: 1,
    colors: ['#000000', '#ffffff'],
    information: lineEd.informationOf(linePicture, paths).information,
    solution: linePicture,
    tiles: { width: 2, height: 2 },
    ...extra
  });

  test('checkData and checkSolvable per tile', () => {
    assert.equal(linelog.checkData(data()), null);
    assert.equal(linelog.checkSolvable(data()), null);
  });

  test('a path across a tile border makes its tile invalid', () => {
    const across = [[[0, 0], [1, 0], [2, 0], [2, 1]]];
    const problem = linelog.checkSolvable(data({ information: lineEd.informationOf(linePicture, across).information }));
    assert.ok(problem);
    assert.equal(problem.params.tile, 1);
  });

  test('validate compares the whole picture', () => {
    assert.equal(linelog.validate(data(), linePicture), true);
    assert.equal(linelog.validate(data(), [[1, 1, 1, 0], [0, 0, 0, 1]]), false);
  });

  test('tileData cuts out one tile as an ordinary linelog', () => {
    const tile = linelog.tileData(data(), 1);
    assert.equal(tile.width, 2);
    assert.equal(tile.tiles, undefined);
    assert.deepEqual(tile.solution, [[1, 0], [1, 0]]);
    assert.deepEqual(tile.information, [[2, 0], [2, 0]]);
    assert.equal(linelog.tileData(data(), 2), null);
  });

  test('assist works in tile coordinates', () => {
    const check = linelog.assist(data(), 'check', { tile: 1, paths: [{ color: 1, cells: [[0, 0], [0, 1]] }] });
    assert.deepEqual(check, { kind: 'check', wrong: [] });
    const wrong = linelog.assist(data(), 'check', { tile: 1, paths: [{ color: 1, cells: [[0, 0], [1, 0]] }] });
    assert.deepEqual(wrong.wrong, [0]);
    const hint = linelog.assist(data(), 'hint', { tile: 1, paths: [] });
    assert.equal(hint.kind, 'path');
    assert.deepEqual(hint.cells.map(c => c.join()).sort(), ['0,0', '0,1']);
    assert.equal(linelog.assist(data(), 'check', { paths: [] }), null);
  });

  test('cleanPaths drops paths that cross a tile border', () => {
    const across = [[[1, 0], [2, 0]]];
    assert.equal(lineEd.cleanPaths(linePicture, across).length, 1);
    assert.equal(lineEd.cleanPaths(linePicture, across, { width: 2, height: 2 }).length, 0);
  });

  test('editor analysis and generator work per tile', () => {
    const size = { width: 2, height: 2 };
    const result = lineEd.analyzeTiles(linePicture, paths, size);
    assert.equal(result.status, 'unique');
    const generated = lineEd.generateTiles(linePicture, [], size, { maxNumber: 6 });
    assert.equal(generated.complete, true);
    assert.equal(lineEd.cleanPaths(linePicture, generated.paths, size).length, generated.paths.length);
    assert.equal(lineEd.analyzeTiles(linePicture, generated.paths, size).status, 'unique');
  });
});

describe('tiled list column', () => {
  test('listColumns marks mosaics, Rätselhefte skip them', () => {
    const { listColumns } = require('../utils/puzzleView');
    const data = nonogramData();
    assert.equal(listColumns({ type: 'nonogram', data }).tiled, true);
    assert.equal(listColumns({ type: 'nonogram', data: { ...data, tiles: null } }).tiled, false);
    assert.equal(listColumns({ type: 'logical', data: {} }).tiled, false);
    const { fits } = require('../utils/booklets');
    const section = { type: 'nonogram', difficulty: [1, 5], maxSize: [30, 30] };
    const row = { type: 'nonogram', difficulty: 2, width: 4, height: 4, numColor: 1 };
    assert.equal(fits(section, row), true);
    assert.equal(fits(section, { ...row, tiled: true }), false);
  });
});

describe('nonogram mosaic with a background colour per tile', () => {
  // Left tile is almost all colour 1: with background 1 only the single
  // colour-2 cell is left to fill. Right tile keeps the puzzle's background.
  const picture = [
    [1, 1, 0, 0],
    [1, 1, 0, 1],
    [1, 2, 0, 0],
    [1, 1, 0, 0]
  ];
  const data = (extra = {}) => ({
    width: 4, height: 4, numColor: 2, colors: ['#aa0000', '#00bb00', '#ffffff'], solution: picture,
    tiles: { width: 2, height: 4 }, tileBackgrounds: [1, 0], ...extra
  });

  test('the most common colour of each tile is suggested', () => {
    assert.deepEqual(tiles.commonBackgrounds(picture, { width: 2, height: 4 }), [1, 0]);
  });

  test('a tile is played in its own encoding and palette', () => {
    assert.equal(tiles.swapValue(1, 1), 0);
    assert.equal(tiles.swapValue(0, 1), 1);
    assert.equal(tiles.swapValue(2, 1), 2);
    const view = nonogram.computeClues(data());
    assert.deepEqual(view.tileClues[0].rowClues, [[], [], [[2, 1]], []]);
    assert.equal(view.tileClues[0].background, 1);
    assert.deepEqual(view.tileClues[0].colors, ['#ffffff', '#00bb00', '#aa0000']);
    assert.equal(view.tileClues[1].background, undefined);
    assert.deepEqual(view.tileClues[1].rowClues, [[], [[1, 1]], [], []]);
  });

  test('answers are checked in the picture encoding', () => {
    assert.equal(nonogram.validate(data(), picture), true);
    const wrong = picture.map(row => [...row]);
    wrong[0][0] = 0;
    assert.equal(nonogram.validate(data(), wrong), false);
  });

  test('checkData and checkSolvable', () => {
    assert.equal(nonogram.checkData(data()), null);
    assert.equal(nonogram.checkSolvable(data()), null);
    assert.equal(nonogram.checkData(data({ tileBackgrounds: null })), null);
    assert.match(nonogram.checkData(data({ tileBackgrounds: [1] })), /tileBackgrounds/);
    assert.match(nonogram.checkData(data({ tileBackgrounds: [3, 0] })), /tileBackgrounds/);
    assert.match(nonogram.checkData(data({ tiles: null })), /tileBackgrounds/);
    assert.ok(nonogram.dataFields.includes('tileBackgrounds'));
  });

  test('editor analysis and fixes use each tile\'s background, answer in picture encoding', () => {
    const result = nonoEd.analyzeTiles(picture, { width: 2, height: 4 }, { colourCount: 2, backgrounds: [1, 0] });
    assert.equal(result.status, 'unique');
    // Two colour-2 cells on a diagonal in a background-1 tile: ambiguous.
    const diagonal = [
      [2, 1, 0, 0],
      [1, 2, 0, 1],
      [1, 1, 0, 0],
      [1, 1, 0, 0]
    ];
    const ambiguous = nonoEd.analyzeTiles(diagonal, { width: 2, height: 4 }, { colourCount: 2, backgrounds: [1, 0] });
    assert.equal(ambiguous.status, 'ambiguous');
    // The other solution comes back in the picture's encoding (1 = colour 1, not empty).
    assert.deepEqual(ambiguous.other.map(row => row.slice(0, 2)), [[1, 2], [2, 1], [1, 1], [1, 1]]);
    const fixes = nonoEd.suggestTileFixes(diagonal, { width: 2, height: 4 }, ambiguous.cells, { colourCount: 2, backgrounds: [1, 0] });
    assert.ok(fixes.length > 0);
    for (const fix of fixes) {
      const next = diagonal.map(row => [...row]);
      next[fix.y][fix.x] = fix.value;
      assert.equal(nonoEd.analyzeTiles(next, { width: 2, height: 4 }, { colourCount: 2, backgrounds: [1, 0] }).status, 'unique');
    }
  });
});
