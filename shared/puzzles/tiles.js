// Mosaic puzzles: one big picture split into tiles that are solved one by
// one. A nonogram or linelog with `data.tiles = { width, height }` is cut
// into tiles of that size, row by row from the top left; tiles on the right
// and bottom edge may be smaller. Every tile is a puzzle of its own (own
// clues, unique on its own); solved together they show the whole picture.
//
// Without `data.tiles` a puzzle is an ordinary one-grid puzzle.

export const MIN_TILE = 2;
export const MAX_TILE = 50;
export const MAX_TILES = 100;

/**
 * Tile size of a mosaic, or null for an ordinary puzzle.
 * @param {{ tiles?: unknown }} data
 * @returns {{ width: number, height: number } | null}
 */
export function tileSize (data) {
  const tiles = data && /** @type {any} */ (data).tiles;
  if (!tiles || typeof tiles !== 'object') return null;
  const width = Number(tiles.width);
  const height = Number(tiles.height);
  return Number.isInteger(width) && Number.isInteger(height) ? { width, height } : null;
}

/**
 * The tiles of a picture: [{ index, x, y, width, height, column, row }],
 * row by row. x, y: top left cell in the picture.
 * @param {number} width picture width
 * @param {number} height picture height
 * @param {{ width: number, height: number }} size tile size
 */
export function tileLayout (width, height, size) {
  const tiles = [];
  for (let y = 0, row = 0; y < height; y += size.height, row++) {
    for (let x = 0, column = 0; x < width; x += size.width, column++) {
      tiles.push({
        index: tiles.length,
        x,
        y,
        width: Math.min(size.width, width - x),
        height: Math.min(size.height, height - y),
        column,
        row
      });
    }
  }
  return tiles;
}

/** Number of tile columns and rows. */
export function tileGrid (width, height, size) {
  return { columns: Math.ceil(width / size.width), rows: Math.ceil(height / size.height) };
}

/** Tiles of a puzzle's data, or null for an ordinary puzzle. */
export function tilesOf (data) {
  const size = tileSize(data);
  return size ? tileLayout(Number(data.width), Number(data.height), size) : null;
}

/**
 * Problem with `data.tiles` as a message, or null. Absent tiles are fine.
 * @param {any} data
 */
export function checkTiles (data) {
  if (data.tiles === undefined || data.tiles === null) return null;
  const size = tileSize(data);
  if (!size || size.width < MIN_TILE || size.height < MIN_TILE || size.width > MAX_TILE || size.height > MAX_TILE) {
    return `tiles must be { width, height } with integers from ${MIN_TILE} to ${MAX_TILE}`;
  }
  const { columns, rows } = tileGrid(Number(data.width), Number(data.height), size);
  if (columns * rows < 2) {
    return 'tiles must split the picture into at least two tiles';
  }
  if (columns * rows > MAX_TILES) {
    return `tiles must split the picture into at most ${MAX_TILES} tiles`;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Nonogram mosaics: a background colour per tile
// ---------------------------------------------------------------------------
// `data.tileBackgrounds` (optional, nonograms only): one stored colour value
// per tile (0 = the puzzle's background, k = colors[k - 1]). In that tile
// this colour counts as empty and the puzzle's background colour becomes a
// fill colour instead, so a tile of mostly meadow is not one solid block.
// The picture (`solution`) keeps the puzzle's encoding; each tile is played
// in its own encoding, where the two values swap places (swapValue).

/** A stored value in a tile with background `b`, or back (the swap is its own inverse). */
export const swapValue = (value, b) => (!b ? value : value === b ? 0 : value === 0 ? b : value);

/** A grid (rows of stored values) in the encoding of a tile with background `b`, or back. */
export const swapBackground = (grid, b) => (b ? grid.map(row => row.map(value => swapValue(value, b))) : grid);

/** The palette of a tile with background `b`: its fill colours, then its background. */
export function tileColors (colors, b) {
  if (!b) return colors;
  const last = colors.length - 1;
  const colourOf = value => (value === 0 ? colors[last] : colors[value - 1]);
  return [...Array.from({ length: last }, (_, i) => colourOf(swapValue(i + 1, b))), colourOf(b)];
}

/** Background value of every tile (0 where `data.tileBackgrounds` says nothing). */
export function backgroundsOf (data, count) {
  const list = Array.isArray(data && data.tileBackgrounds) ? data.tileBackgrounds : [];
  return Array.from({ length: count }, (_, i) => {
    const value = Number(list[i]);
    return Number.isInteger(value) && value > 0 ? value : 0;
  });
}

/**
 * Problem with `data.tileBackgrounds` as a message, or null. Absent is fine.
 * @param {any} data
 */
export function checkTileBackgrounds (data) {
  const list = data.tileBackgrounds;
  if (list === undefined || list === null) return null;
  const tiles = tilesOf(data);
  if (!tiles) return 'tileBackgrounds needs tiles';
  const top = Array.isArray(data.colors) ? data.colors.length - 1 : 0;
  if (!Array.isArray(list) || list.length !== tiles.length ||
      !list.every(value => Number.isInteger(value) && value >= 0 && value <= top)) {
    return `tileBackgrounds must list one colour value (0 to ${top}) per tile`;
  }
  return null;
}

/**
 * The most common value of every tile: a good background, as it leaves the
 * fewest cells to fill. Ties go to the lower value (0, the puzzle's background, first).
 * @param {number[][]} grid
 * @param {{ width: number, height: number }} size
 */
export function commonBackgrounds (grid, size) {
  const width = grid.length ? grid[0].length : 0;
  return tileLayout(width, grid.length, size).map(tile => {
    const counts = new Map();
    for (const row of sliceGrid(grid, tile)) for (const value of row) counts.set(value, (counts.get(value) || 0) + 1);
    let best = 0;
    for (const [value, count] of counts) {
      const bestCount = counts.get(best) || 0;
      if (count > bestCount || (count === bestCount && value < best)) best = value;
    }
    return best;
  });
}

/** The part of a grid (rows of cells) that a tile covers. */
export function sliceGrid (grid, tile) {
  return grid.slice(tile.y, tile.y + tile.height).map(row => row.slice(tile.x, tile.x + tile.width));
}

/** Puts tile grids (index -> rows) together into one picture; missing tiles stay `fill`. */
export function joinTiles (width, height, tiles, grids, fill = 0) {
  const picture = Array.from({ length: height }, () => new Array(width).fill(fill));
  for (const tile of tiles) {
    const grid = grids[tile.index];
    if (!grid) continue;
    for (let y = 0; y < tile.height; y++) {
      for (let x = 0; x < tile.width; x++) {
        picture[tile.y + y][tile.x + x] = grid[y]?.[x] ?? fill;
      }
    }
  }
  return picture;
}

/**
 * The tile whose clues failed a check, as error params (1-based, like the
 * page shows it): { tile, column, row }.
 */
export function tileParams (tile) {
  return { tile: tile.index + 1, column: tile.column + 1, row: tile.row + 1 };
}

/**
 * Runs `check(tile, maxMillis)` for every tile within a shared time budget.
 * Returns the first problem ({ code, params } with the tile added) or null.
 * A tile gets at most `perTile` ms and never more than what is left.
 * @param {ReturnType<typeof tileLayout>} tiles
 * @param {(tile: any, maxMillis: number) => import('../index').ApiError | null} check
 * @returns {import('../index').ApiError | null}
 */
export function checkEachTile (tiles, check, { total = 8000, perTile = 3000 } = {}) {
  const started = Date.now();
  for (const tile of tiles) {
    const left = total - (Date.now() - started);
    if (left <= 0) return { code: 'PUZZLE_TOO_COMPLEX', params: tileParams(tile) };
    const problem = check(tile, Math.min(perTile, left));
    if (problem) return { code: problem.code, params: { ...(problem.params || {}), ...tileParams(tile) } };
  }
  return null;
}

/** Saved-game progress of a mosaic (see MosaicBoard.vue), 0-100. */
export function mosaicProgress (state, tilePercent) {
  const count = Number(state.tileCount);
  if (!Number.isInteger(count) || count <= 0) return 0;
  const solved = state.solved && typeof state.solved === 'object' ? Object.keys(state.solved).length : 0;
  let partial = 0;
  const open = state.tiles && typeof state.tiles === 'object' ? state.tiles : {};
  for (const [index, tile] of Object.entries(open)) {
    if (!(state.solved && index in state.solved)) partial += tilePercent(tile) / 100;
  }
  return Math.min(100, Math.round(((solved + partial) / count) * 100));
}

/** Index of the tile that holds cell (x, y). */
export function tileIndexAt (x, y, width, size) {
  const columns = Math.ceil(width / size.width);
  return Math.floor(y / size.height) * columns + Math.floor(x / size.width);
}

/**
 * The editors' analysis of a mosaic, from one analysis per tile (in tile
 * order; null for a tile that was not checked because time ran out).
 * Tile results have the shape of the type's analyze(); empty tiles are fine
 * (they need no solving). Ambiguous cells and the other solution come back
 * in picture coordinates; `tiles` holds each tile's status.
 * @param {ReturnType<typeof tileLayout>} tiles
 * @param {any[]} results
 * @param {number[][]} picture
 */
export function combineTileAnalyses (tiles, results, picture) {
  const statuses = results.map(r => (r ? r.status : 'too-complex'));
  if (statuses.every(s => s === 'empty')) return { status: 'empty', tiles: statuses };
  const ambiguous = tiles.filter(tile => statuses[tile.index] === 'ambiguous');
  if (ambiguous.length) {
    const other = picture.map(row => [...row]);
    const cells = [];
    for (const tile of ambiguous) {
      const result = results[tile.index];
      for (const { x, y } of result.cells) cells.push({ x: x + tile.x, y: y + tile.y });
      result.other.forEach((row, y) => row.forEach((value, x) => { other[tile.y + y][tile.x + x] = value; }));
    }
    return { status: 'ambiguous', cells, other, tiles: statuses, ambiguousTiles: ambiguous.map(t => t.index) };
  }
  if (statuses.some(s => s !== 'unique' && s !== 'empty')) return { status: 'too-complex', tiles: statuses };
  const unique = results.filter(r => r && r.status === 'unique');
  return {
    status: 'unique',
    tiles: statuses,
    difficulty: Math.max(1, ...unique.map(r => r.difficulty || 1)),
    technique: unique.find(r => r.technique && r.technique !== 'line')?.technique || 'line',
    guesses: unique.reduce((sum, r) => sum + (r.guesses || 0), 0),
    // Open-ended difficulty score (difficultyScore.js): a mosaic adds up its tiles.
    score: unique.reduce((sum, r) => sum + (r.score || 0), 0)
  };
}

/** Runs `analyzeTile(tile, maxMillis)` per tile within a time budget; null where time ran out. */
export function analyzeEachTile (tiles, analyzeTile, { total = 8000, perTile = 3000 } = {}) {
  const started = Date.now();
  return tiles.map(tile => {
    const left = total - (Date.now() - started);
    return left > 0 ? analyzeTile(tile, Math.min(perTile, left)) : null;
  });
}
