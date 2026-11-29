// Picture -> puzzle: turns images (SVG, PNG, JPG) into nonograms and
// linelogs. Each image is drawn by headless Chromium (Playwright) at 8x the
// grid size, then every grid cell gets a colour:
// - with a `palette` in the manifest: the palette colour most of the cell's
//   pixels are nearest to (crisp, for drawings made for a grid);
// - without one: the cell's average colour, clustered into `colours` colours
//   with the editor's image import (quantizeImage), for photos and clip art.
// Then the puzzle is made unique with the real solvers (nonograms: a cell
// where a second solution differs takes that value until one is left;
// linelogs: the editor's generator) and must pass the save check.
//
// Usage (from the backend folder):
//   node scripts/imageToPuzzle.mjs <manifest.json> <out.json> [--preview <file.html>]
//
// Manifest: [{ "file": "leuchtturm.svg", "name": "Leuchtturm", "type": "nonogram",
//   "width": 50, "height": 50, "palette": ["#000000", ..., "#FFFFFF"] | null,
//   "colours": 1, "coverage": 0.35, "maxNumber": 12, "license": "..." }]
// coverage (palette only): share of a cell a colour needs to win over the
// background; lower keeps thin lines, higher keeps gaps open.
// Files are relative to the manifest. The last palette colour is the
// background. Output rows have the seed shape (seed/nonograms.json or
// seed/linelogs.json); a manifest with both types writes { nonogram, linelog }.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import nonogram from '../../shared/puzzles/nonogram.js';
import linelog from '../../shared/puzzles/linelog.js';
import { solveNonogram } from '../../shared/puzzles/nonogramSolver.js';
import { solveLinelog } from '../../shared/puzzles/linelogSolver.js';
import { cluesOf, quantizeImage, suggestDifficulty as nonogramDifficulty } from '../../shared/puzzles/nonogramEditor.js';
import { generate, informationOf, suggestDifficulty as linelogDifficulty } from '../../shared/puzzles/linelogEditor.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const SCALE = 8;
const DATE = new Date().toISOString().slice(0, 10);

const rgbOf = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const mime = file => ({ '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' })[path.extname(file).toLowerCase()];

/** RGBA pixels of the image drawn at w x h (transparent -> white). */
async function render (page, file, w, h) {
  const url = `data:${mime(file)};base64,${fs.readFileSync(file).toString('base64')}`;
  const data = await page.evaluate(async ({ url, w, h }) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return Array.from(ctx.getImageData(0, 0, w, h).data);
  }, { url, w, h });
  return data;
}

/** Grid by majority vote of the nearest palette colour (stored encoding). */
function byPalette (pixels, width, height, palette, coverage = 0.35) {
  const colours = palette.map(rgbOf);
  const background = colours.length - 1;
  const W = width * SCALE;
  return Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => {
    const votes = new Array(colours.length).fill(0);
    for (let sy = 0; sy < SCALE; sy++) {
      for (let sx = 0; sx < SCALE; sx++) {
        const i = ((y * SCALE + sy) * W + x * SCALE + sx) * 4;
        const p = [pixels[i], pixels[i + 1], pixels[i + 2]];
        let best = 0;
        for (let c = 1; c < colours.length; c++) if (dist2(p, colours[c]) < dist2(p, colours[best])) best = c;
        votes[best]++;
      }
    }
    // A colour wins once it covers `coverage` of the cell, so thin lines
    // (one cell or less wide) survive instead of losing to the background.
    let winner = -1;
    votes.forEach((n, c) => { if (c !== background && (winner < 0 || n > votes[winner])) winner = c; });
    return winner >= 0 && votes[winner] >= coverage * SCALE * SCALE ? winner + 1 : 0;
  }));
}

/** Grid from cell averages, clustered like the editor's image import. */
function byClusters (pixels, width, height, colours) {
  const W = width * SCALE;
  const averaged = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < SCALE; sy++) {
        for (let sx = 0; sx < SCALE; sx++) {
          const i = ((y * SCALE + sy) * W + x * SCALE + sx) * 4;
          sum[0] += pixels[i]; sum[1] += pixels[i + 1]; sum[2] += pixels[i + 2];
        }
      }
      averaged.push(...sum.map(s => s / (SCALE * SCALE)), 255);
    }
  }
  return quantizeImage(averaged, width, height, colours);
}

/** Same as generatePuzzles.mjs: change disputed cells until one solution is left. */
function makeUniqueNonogram (picture, { rounds = 800 } = {}) {
  let changed = 0;
  let seed = 1;
  for (let round = 0; round < rounds; round++) {
    const result = solveNonogram(cluesOf(picture), { limit: 2, maxMillis: 8000, maxNodes: 400000 });
    if (!result.complete) return null;
    if (result.solutions.length === 1) return { picture, technique: result.technique, changed };
    const key = JSON.stringify(picture);
    const other = result.solutions.find(s => JSON.stringify(s) !== key);
    const cells = [];
    picture.forEach((row, y) => row.forEach((v, x) => { if (other[y][x] !== v) cells.push([x, y]); }));
    // Deterministic pick that still spreads over the disputed cells.
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const [x, y] = cells[seed % cells.length];
    picture[y][x] = other[y][x];
    changed++;
  }
  return null;
}

async function convert (page, dir, spec) {
  const { type, width, height } = spec;
  const pixels = await render(page, path.join(dir, spec.file), width * SCALE, height * SCALE);
  let picture;
  let colors;
  if (spec.palette) {
    picture = byPalette(pixels, width, height, spec.palette, spec.coverage ?? 0.35);
    colors = spec.palette;
  } else {
    ({ grid: picture, colors } = byClusters(pixels, width, height, spec.colours || 1));
  }
  const fills = colors.length - 1;
  const original = picture.map(row => [...row]);

  if (type === 'nonogram') {
    const made = makeUniqueNonogram(picture);
    if (!made) return { problem: 'no unique version found' };
    const data = { width, height, numColor: fills, colors, solution: made.picture };
    const problem = nonogram.checkSolvable(data);
    if (problem) return { problem: problem.code };
    const difficulty = nonogramDifficulty({ width, height, colourCount: fills, technique: made.technique });
    return {
      row: { name: spec.name, difficulty, ...data, date: DATE, userId: 1 },
      note: `★${difficulty} ${made.technique}, ${made.changed} cells changed`,
      original
    };
  }

  const { paths, complete } = generate(picture, [], { maxNumber: spec.maxNumber || 12, maxMillis: 90000, seed: spec.seed || 1 });
  const { information } = informationOf(picture, paths);
  const data = { width, height, numColor: fills, colors, information, solution: picture };
  const problem = linelog.checkSolvable(data);
  if (problem) return { problem: problem.code };
  const result = solveLinelog(linelog.computeClues(data), { target: picture, maxMillis: 10000 });
  const longest = Math.max(1, ...paths.map(p => p.length));
  const difficulty = linelogDifficulty({ width, height, maxNumber: longest, guesses: result.guesses });
  return {
    row: { id: spec.id, name: spec.name, difficulty, ...data, date: DATE, Multi: fills > 1 },
    note: `★${difficulty} ${paths.length} paths (max ${longest}), ${result.guesses} guesses${complete ? '' : ', generator stopped early'}`,
    original
  };
}

/** Side-by-side preview: the image, the drawn grid, the final puzzle solution. */
function previewHtml (items, dir) {
  const cell = 6;
  const svgOf = (grid, colors) => {
    const h = grid.length;
    const w = grid[0].length;
    let s = `<svg width="${w * cell}" height="${h * cell}" style="background:${colors[colors.length - 1]};outline:1px solid #ccc">`;
    grid.forEach((row, y) => row.forEach((v, x) => {
      if (v) s += `<rect x="${x * cell}" y="${y * cell}" width="${cell}" height="${cell}" fill="${colors[v - 1]}"/>`;
    }));
    return s + '</svg>';
  };
  const rows = items.map(({ spec, result }) => {
    const src = `data:${mime(spec.file)};base64,${fs.readFileSync(path.join(dir, spec.file)).toString('base64')}`;
    const img = `<img src="${src}" width="${spec.width * cell}" height="${spec.height * cell}" style="outline:1px solid #ccc;object-fit:contain">`;
    if (!result.row) return `<h3>${spec.name}: ${result.problem}</h3>${img}`;
    return `<h3>${spec.name} (${spec.type} ${spec.width}x${spec.height}, ${result.note})</h3>
      <div style="display:flex;gap:12px">${img}${svgOf(result.original, result.row.colors)}${svgOf(result.row.solution, result.row.colors)}</div>`;
  });
  return `<!doctype html><meta charset="utf-8"><body style="font-family:sans-serif">${rows.join('\n')}</body>`;
}

const [manifestFile, outFile] = process.argv.slice(2);
if (!manifestFile || !outFile) {
  console.error('Usage: node scripts/imageToPuzzle.mjs <manifest.json> <out.json> [--preview <file.html>]');
  process.exit(2);
}
const previewFile = process.argv.includes('--preview') ? process.argv[process.argv.indexOf('--preview') + 1] : null;
const dir = path.dirname(path.resolve(manifestFile));
const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<!doctype html><body></body>');
const items = [];
const out = { nonogram: [], linelog: [] };
try {
  for (const spec of manifest) {
    const started = Date.now();
    const result = await convert(page, dir, spec);
    items.push({ spec, result });
    if (result.row) {
      out[spec.type].push(result.row);
      console.log(`${spec.type.padEnd(8)} ${spec.width}x${spec.height} ${result.note}, ${Date.now() - started} ms  ${spec.name}`);
    } else {
      console.warn(`${spec.type.padEnd(8)} ${spec.name}: ${result.problem}, skipped`);
    }
  }
} finally {
  await browser.close();
}
const types = Object.keys(out).filter(t => out[t].length);
fs.writeFileSync(outFile, JSON.stringify(types.length === 1 ? out[types[0]] : out) + '\n');
console.log(`wrote ${items.filter(i => i.result.row).length} puzzles to ${outFile}`);
if (previewFile) {
  fs.writeFileSync(previewFile, previewHtml(items, dir));
  console.log(`preview: ${previewFile}`);
}
