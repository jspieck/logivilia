// Puzzle catalog + duplicate check for nonograms, linelogs and blocklogs.
// Reads every seed source (seed/nonograms.json, seed/linelogs.json,
// seed/motifPuzzles.json, plus any extra files given on the command line,
// e.g. a fresh imageToPuzzle output) and reports:
// - exact duplicates: same picture after rotating/mirroring and renaming
//   colours (a recoloured or flipped copy counts as the same image);
// - near duplicates:
//   * same size: at most EDITED of the cells differ, with colours matched up
//     as well as they go (a copy with a few cells changed);
//   * both NEAR_MIN_SIZE and up: shapes against the background, scaled to a
//     common size, match by SIMILAR or more (a rescaled or re-drawn copy).
//     Small grids are too coarse to compare this way.
// Warnings (do not fail): the same name twice, or one name inside another
// ("Leuchtturm" / "Leuchtturm an der Küste") — often the same subject drawn
// twice; worth a look, not always wrong.
// Then writes docs/puzzle-catalog.md, one line per puzzle, so new motifs can
// be checked against what exists before drawing them.
//
// Usage (from the backend folder):
//   node scripts/puzzleCatalog.mjs [extra.json ...] [--no-write]
// Exits with code 1 if a picture is duplicated.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const backend = path.join(here, '..');
const catalogFile = path.join(backend, '..', 'docs', 'puzzle-catalog.md');
const SIMILAR = 0.82;
const SCALE = 16;
const NEAR_MIN_SIZE = 20;
const EDITED = 0.05;

function readJson (file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// Every source as [{ type, name, source, data }].
function loadPuzzles (extraFiles) {
  const list = [];
  const add = (type, rows, source) => rows.forEach(data => list.push({ type, name: String(data.name), source, data }));
  add('nonogram', readJson(path.join(backend, 'seed/nonograms.json')), 'nonograms.json');
  add('linelog', readJson(path.join(backend, 'seed/linelogs.json')), 'linelogs.json');
  add('blocklog', readJson(path.join(backend, 'seed/blocklogs.json')), 'blocklogs.json');
  add('blocklog', readJson(path.join(backend, 'seed/blocklogDrafts.json')), 'blocklogDrafts.json');
  add('blocklog', readJson(path.join(backend, 'seed/blocklogDrafts2.json')), 'blocklogDrafts2.json');
  add('linelog', readJson(path.join(backend, 'seed/linelogDrafts.json')), 'linelogDrafts.json');
  add('linelog', readJson(path.join(backend, 'seed/linelogDrafts2.json')), 'linelogDrafts2.json');
  const motif = readJson(path.join(backend, 'seed/motifPuzzles.json'));
  add('nonogram', motif.nonogram || [], 'motifPuzzles.json');
  add('linelog', motif.linelog || [], 'motifPuzzles.json');
  for (const file of extraFiles) {
    const rows = readJson(file);
    const source = path.basename(file);
    if (Array.isArray(rows)) {
      add(rows[0] && rows[0].information ? 'linelog' : 'nonogram', rows, source);
    } else {
      add('nonogram', rows.nonogram || [], source);
      add('linelog', rows.linelog || [], source);
    }
  }
  return list;
}

// The visible grid: declared size only, colour 0 = empty, out-of-palette = empty.
function gridOf (data) {
  const height = Number(data.height);
  const width = Number(data.width);
  const paletteSize = Array.isArray(data.colors) ? data.colors.length : Infinity;
  return data.solution.slice(0, height).map(row =>
    row.slice(0, width).map(cell => {
      const value = Number(cell) || 0;
      return value >= paletteSize ? 0 : value;
    })
  );
}

const rotate = grid => grid[0].map((_, x) => grid.map(row => row[x]).reverse());
const mirror = grid => grid.map(row => [...row].reverse());

function symmetries (grid) {
  const out = [];
  let current = grid;
  for (let i = 0; i < 4; i++) {
    out.push(current, mirror(current));
    current = rotate(current);
  }
  return out;
}

// Colours renumbered by first appearance, so recolouring does not matter.
function relabel (grid) {
  const map = new Map([[0, 0]]);
  return grid.map(row => row.map(cell => {
    if (!map.has(cell)) {
      map.set(cell, map.size);
    }
    return map.get(cell);
  }));
}

function fingerprint (grid) {
  const keys = symmetries(grid).map(g => `${g.length}x${g[0].length}:${JSON.stringify(relabel(g))}`);
  keys.sort();
  return crypto.createHash('sha1').update(keys[0]).digest('hex').slice(0, 10);
}

// The shape against the picture's most common colour (its background; for
// nonograms usually empty, for linelogs that fill every cell some colour).
function shape (grid) {
  const counts = new Map();
  grid.forEach(row => row.forEach(cell => counts.set(cell, (counts.get(cell) || 0) + 1)));
  const background = [...counts].sort((p, q) => q[1] - p[1])[0][0];
  return grid.map(row => row.map(cell => (cell === background ? 0 : 1)));
}

// Share of shape cells per cell of a SCALE x SCALE raster.
function scaledMask (grid) {
  const height = grid.length;
  const width = grid[0].length;
  const out = [];
  for (let y = 0; y < SCALE; y++) {
    const row = [];
    for (let x = 0; x < SCALE; x++) {
      const y0 = Math.floor(y * height / SCALE);
      const y1 = Math.max(y0 + 1, Math.floor((y + 1) * height / SCALE));
      const x0 = Math.floor(x * width / SCALE);
      const x1 = Math.max(x0 + 1, Math.floor((x + 1) * width / SCALE));
      let filled = 0;
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          filled += grid[yy][xx] ? 1 : 0;
        }
      }
      row.push(filled / ((y1 - y0) * (x1 - x0)));
    }
    out.push(row);
  }
  return out;
}

// Correlation of two scaled shapes (1 = same picture). Correlation, not
// overlap, so thin lines that got thicker or fainter when rescaled still match;
// absolute, because a copy that is mostly filled may pick the other colour as
// its background (and a negative is the same motif anyway).
function similarity (a, b) {
  const xs = a.flat();
  const ys = b.flat();
  const mean = v => v.reduce((sum, n) => sum + n, 0) / v.length;
  const mx = mean(xs);
  const my = mean(ys);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  xs.forEach((x, i) => {
    sxy += (x - mx) * (ys[i] - my);
    sxx += (x - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  });
  return sxx && syy ? Math.abs(sxy) / Math.sqrt(sxx * syy) : 0;
}

// Share of cells that differ, after pairing the colours of a and b greedily
// by how often they coincide.
function cellDifference (a, b) {
  const counts = new Map();
  a.forEach((row, y) => row.forEach((cell, x) => {
    const key = `${cell},${b[y][x]}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }));
  const usedA = new Set();
  const usedB = new Set();
  let same = 0;
  for (const [key, count] of [...counts].sort((p, q) => q[1] - p[1])) {
    const [ca, cb] = key.split(',');
    if (!usedA.has(ca) && !usedB.has(cb)) {
      usedA.add(ca);
      usedB.add(cb);
      same += count;
    }
  }
  return 1 - same / (a.length * a[0].length);
}

function aspectClose (a, b) {
  const ra = a.length / a[0].length;
  const rb = b.length / b[0].length;
  return Math.max(ra, rb) / Math.min(ra, rb) < 1.25;
}

const normalName = name => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');

function check (puzzles) {
  const problems = [];
  for (const puzzle of puzzles) {
    puzzle.grid = gridOf(puzzle.data);
    puzzle.fingerprint = fingerprint(puzzle.grid);
  }

  const groups = (keyOf) => {
    const map = new Map();
    for (const puzzle of puzzles) {
      const key = keyOf(puzzle);
      map.set(key, [...(map.get(key) || []), puzzle]);
    }
    return [...map.values()].filter(group => group.length > 1);
  };
  const label = p => `${p.type} "${p.name}" (${p.grid[0].length}x${p.grid.length}, ${p.source})`;

  for (const group of groups(p => p.fingerprint)) {
    problems.push(`Same picture: ${group.map(label).join(' = ')}`);
  }
  const warnings = [];
  for (const group of groups(p => normalName(p.name))) {
    warnings.push(`Same name: ${group.map(label).join(' / ')}`);
  }
  for (const a of puzzles) {
    for (const b of puzzles) {
      const na = normalName(a.name);
      const nb = normalName(b.name);
      if (na.length >= 4 && nb !== na && nb.includes(na)) {
        warnings.push(`Same subject? ${label(a)} / ${label(b)}`);
      }
    }
  }

  for (const puzzle of puzzles) {
    puzzle.variants = symmetries(puzzle.grid);
    puzzle.big = Math.min(puzzle.grid.length, puzzle.grid[0].length) >= NEAR_MIN_SIZE;
    if (puzzle.big) {
      puzzle.masks = puzzle.variants.map(g => ({ grid: g, mask: scaledMask(shape(g)) }));
    }
  }
  for (let i = 0; i < puzzles.length; i++) {
    for (let j = i + 1; j < puzzles.length; j++) {
      const a = puzzles[i];
      const b = puzzles[j];
      if (a.fingerprint === b.fingerprint) {
        continue;
      }
      const base = a.grid;
      let edited = 1;
      for (const other of b.variants) {
        if (other.length === base.length && other[0].length === base[0].length) {
          edited = Math.min(edited, cellDifference(base, other));
        }
      }
      if (edited <= EDITED) {
        problems.push(`Nearly the same picture (${Math.round(edited * 100)}% of cells differ): ${label(a)} ~ ${label(b)}`);
        continue;
      }
      if (!a.big || !b.big) {
        continue;
      }
      let best = 0;
      for (const other of b.masks) {
        if (aspectClose(a.masks[0].grid, other.grid)) {
          best = Math.max(best, similarity(a.masks[0].mask, other.mask));
        }
      }
      if (best >= SIMILAR) {
        problems.push(`Similar picture, rescaled (${Math.round(best * 100)}% alike): ${label(a)} ~ ${label(b)}`);
      }
    }
  }
  return { problems, warnings };
}

function catalog (puzzles) {
  const lines = [
    '# Puzzle catalog',
    '',
    'Every seed nonogram, linelog and blocklog, generated by `node scripts/puzzleCatalog.mjs`',
    '(backend folder) — do not edit by hand. Before drawing a new motif, search this',
    'list for its subject; the script also fails on flipped, recoloured or rescaled copies.',
    '',
    `${puzzles.filter(p => p.type === 'nonogram').length} nonograms, ${puzzles.filter(p => p.type === 'linelog').length} linelogs, ${puzzles.filter(p => p.type === 'blocklog').length} blocklogs.`,
    ''
  ];
  const headings = { nonogram: 'Nonograms', linelog: 'Linelogs', blocklog: 'Blocklogs' };
  for (const type of ['nonogram', 'linelog', 'blocklog']) {
    lines.push(`## ${headings[type]}`, '', '| Name | Size | Colours | Source | Fingerprint |', '|---|---|---|---|---|');
    const rows = puzzles.filter(p => p.type === type)
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
    for (const p of rows) {
      const colours = Array.isArray(p.data.colors) ? p.data.colors.length - 1 : '?';
      lines.push(`| ${p.name.replace(/\|/g, '\\|')} | ${p.grid[0].length}x${p.grid.length} | ${colours} | ${p.source} | ${p.fingerprint} |`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

const args = process.argv.slice(2);
const puzzles = loadPuzzles(args.filter(a => !a.startsWith('--')).map(a => path.resolve(a)));
const { problems, warnings } = check(puzzles);
if (!args.includes('--no-write')) {
  fs.writeFileSync(catalogFile, catalog(puzzles));
  console.log(`Wrote ${path.relative(process.cwd(), catalogFile)}`);
}
console.log(`${puzzles.length} puzzles checked.`);
if (warnings.length) {
  console.log(`\nWarnings (${warnings.length}):\n${warnings.join('\n')}\n`);
}
console.log(problems.length ? `Duplicates (${problems.length}):\n${problems.join('\n')}` : 'No duplicate pictures.');
process.exitCode = problems.length ? 1 : 0;
