// Draws the 3D nonograms in seed/nonogram3dDrafts.json and picks their clues.
//
//   node scripts/makeNonogram3d.mjs            (backend folder)
//
// Each model is drawn below in code; chooseClues (nonogram3dEditor.js, as in
// the editor) picks the clues, down to the share in `keep`. It stops with an error if a model cannot be solved without guessing even with every
// clue: change the model then.

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import plugin from '../../shared/puzzles/nonogram3d.js';
import { chooseClues, countShown } from '../../shared/puzzles/nonogram3dEditor.js';
import { difficultyLevel } from '../../shared/puzzles/difficultyScore.js';

const DATE = '2026-12-27';

/** A box to draw in: put(x, y, z, colour), each coordinate a number or [from, to]; colour 0 erases. */
function model (width, height, depth, colors, draw) {
  const solution = Array.from({ length: depth }, () => Array.from({ length: height }, () => Array(width).fill(0)));
  const span = v => (Array.isArray(v) ? Array.from({ length: v[1] - v[0] + 1 }, (_, i) => v[0] + i) : [v]);
  draw((xs, ys, zs, colour) => {
    for (const z of span(zs)) for (const y of span(ys)) for (const x of span(xs)) solution[z][y][x] = colour;
  });
  return { width, height, depth, numColor: colors.length, colors: [...colors, '#FFFFFF'], solution };
}

// x: left to right, y: top to bottom, z: front to back.
const MODELS = [
  { name: 'Herz', keep: 0.8, data: model(7, 6, 3, ['#D92D3A', '#F7A1A8'], put => {
    put([1, 2], 0, [0, 2], 1); put([4, 5], 0, [0, 2], 1);
    put([0, 6], [1, 2], [0, 2], 1);
    put([1, 5], 3, [0, 2], 1); put([2, 4], 4, [0, 2], 1); put(3, 5, [0, 2], 1);
    put(1, 1, 0, 2);
  }) },
  { name: 'Stuhl', keep: 0.7, data: model(5, 8, 5, ['#9A5B2E', '#C93A3A'], put => {
    for (const x of [0, 4]) for (const z of [0, 4]) put(x, [5, 7], z, 1);
    put([0, 4], 4, [0, 4], 1); put([1, 3], 4, [0, 3], 2);
    put(0, [0, 3], 4, 1); put(4, [0, 3], 4, 1);
    put([1, 3], 0, 4, 1); put([1, 3], 2, 4, 1);
  }) },
  { name: 'Kaffeetasse', keep: 0.7, data: model(8, 6, 6, ['#3B7DD8', '#5A3217'], put => {
    put([0, 5], [0, 5], [0, 5], 1);
    for (const x of [0, 5]) for (const z of [0, 5]) put(x, [0, 5], z, 0);
    put([1, 4], 0, [1, 4], 0); put([1, 4], [1, 4], [1, 4], 2);
    put([6, 7], 1, [2, 3], 1); put(7, [2, 3], [2, 3], 1); put([6, 7], 4, [2, 3], 1);
  }) },
  { name: 'Häuschen', keep: 0.6, data: model(7, 8, 7, ['#F0DDB4', '#C0432F', '#7A4A28', '#7EC4E8', '#8A8F98'], put => {
    put([1, 5], [4, 7], [1, 5], 1);
    put([0, 6], 3, [0, 6], 2); put([1, 5], 2, [0, 6], 2); put([2, 4], 1, [0, 6], 2); put(3, 0, [0, 6], 2);
    put(5, [0, 1], 4, 5);
    put(3, [6, 7], 1, 3); put(5, 5, [2, 4], 4); put(1, 5, [2, 4], 4);
  }) },
  { name: 'Fliegenpilz', keep: 0.6, data: model(7, 7, 7, ['#D8262C', '#FFF6E8', '#6BA644'], put => {
    put([2, 4], 0, [2, 4], 1); put([1, 5], 1, [1, 5], 1);
    put([0, 6], [2, 3], [1, 5], 1); put([1, 5], [2, 3], [0, 6], 1);
    put([2, 4], [4, 5], [2, 4], 2); put([1, 5], 6, [1, 5], 3); put([2, 4], 6, [2, 4], 2);
    put(3, 0, 3, 2); put(2, 2, 0, 2); put(5, 3, 0, 2); put(6, 2, 3, 2); put(0, 3, 4, 2); put(4, 1, 1, 2);
  }) },
  { name: 'Weihnachtsbaum', keep: 0.6, data: model(7, 10, 7, ['#2E8B4A', '#F5C532', '#7A4A28', '#D92D3A'], put => {
    put(3, 0, 3, 2);
    put(3, 1, 3, 1); put([2, 4], 2, [2, 4], 1); put([1, 5], 3, [1, 5], 1);
    put([2, 4], 4, [2, 4], 1); put([1, 5], 5, [1, 5], 1); put([0, 6], [6, 7], [0, 6], 1);
    for (const x of [0, 6]) for (const z of [0, 6]) put(x, [6, 7], z, 0);
    put(3, [8, 9], 3, 3);
    put(1, 5, 1, 4); put(5, 3, 2, 4); put(3, 7, 0, 4); put(6, 6, 3, 4); put(2, 3, 1, 2); put(6, 7, 5, 2);
  }) },
  { name: 'Badeente', keep: 0.6, data: model(5, 8, 8, ['#F9CF2F', '#F07F22', '#22222A'], put => {
    put([0, 4], [5, 6], [1, 6], 1); put([1, 3], 7, [1, 6], 1); put([1, 3], 4, [2, 7], 1); put([1, 3], 5, 7, 1);
    put([1, 3], [0, 3], [1, 3], 1);
    put([1, 3], 2, 0, 2); put(1, 1, 1, 3); put(3, 1, 1, 3); put(2, 3, 7, 1);
  }) },
  { name: 'Segelboot', keep: 0.45, data: model(10, 10, 5, ['#9A5B2E', '#FDFBF5', '#D92D3A', '#5A3217'], put => {
    put([0, 9], 7, [0, 4], 1); put([1, 8], 8, [0, 4], 1); put([2, 7], 9, [1, 3], 1);
    put(0, 7, [0, 1], 0); put(0, 7, [3, 4], 0); put(9, 7, [0, 1], 0); put(9, 7, [3, 4], 0);
    put([2, 7], 7, [1, 3], 0);
    put(4, [0, 8], 2, 4);
    for (let i = 0; i < 5; i++) put([5, 5 + Math.min(i, 4)], 1 + i, 2, 2);
    put([2, 3], 5, 2, 2); put(3, [3, 4], 2, 2); put([5, 6], 0, 2, 3);
  }) },
  { name: 'Rakete', keep: 0.4, data: model(7, 10, 7, ['#E9ECF2', '#D92D3A', '#4AA3E0', '#F5A623'], put => {
    put(3, 0, 3, 2); put([2, 4], 1, [2, 4], 2);
    put([2, 4], [2, 8], [2, 4], 1); put(3, 4, 2, 3); put(3, 4, 4, 3);
    put([0, 1], 8, 3, 2); put(1, 7, 3, 2); put([5, 6], 8, 3, 2); put(5, 7, 3, 2);
    put(3, 8, [0, 1], 2); put(3, 7, 1, 2); put(3, 8, [5, 6], 2); put(3, 7, 5, 2);
    for (const [x, z] of [[0, 3], [6, 3], [3, 0], [3, 6]]) put(x, 9, z, 2);
    put(3, 9, 3, 4);
  }) },
  { name: 'Katze', keep: 0.36, data: model(5, 8, 9, ['#E8892E', '#FFF6E8', '#2B2B33', '#F2A0A8'], put => {
    put([0, 4], [1, 4], [0, 2], 1); put(0, 0, 1, 1); put(4, 0, 1, 1);
    put(1, 2, 0, 3); put(3, 2, 0, 3); put([1, 3], 3, 0, 2); put(2, 3, 0, 4);
    put([1, 3], [4, 5], [2, 7], 1); put([1, 3], 5, [2, 7], 2); put([1, 3], 4, 5, 2);
    for (const x of [1, 3]) for (const z of [2, 7]) { put(x, 6, z, 1); put(x, 7, z, 2); }
    put(2, [1, 4], 8, 1); put(2, 1, 8, 2);
  }) },
  { name: 'Oldtimer', keep: 0.36, data: model(10, 6, 6, ['#2F6FB5', '#22222A', '#BFE3F5', '#F5D142', '#D92D3A'], put => {
    put([0, 9], [2, 3], [1, 4], 1); put([3, 7], [0, 1], [1, 4], 1);
    put([4, 6], 1, 1, 3); put([4, 6], 1, 4, 3); put(3, 1, [2, 3], 3); put(7, 1, [2, 3], 3);
    for (const x of [1, 7]) for (const z of [0, 5]) put([x, x + 1], [4, 5], z, 2);
    put([1, 2], 4, [1, 4], 2); put([7, 8], 4, [1, 4], 2);
    put(0, 2, 1, 4); put(0, 2, 4, 4); put(9, 2, 1, 5); put(9, 2, 4, 5);
  }) },
  { name: 'Giraffe', keep: 0.33, data: model(4, 10, 9, ['#F3C04B', '#8A4F22', '#22222A'], put => {
    put([1, 2], 1, [0, 2], 1); put([1, 2], 2, [1, 2], 1); put(1, 0, 2, 2); put(2, 0, 2, 2);
    put([1, 2], [3, 4], [2, 3], 1); put([0, 3], [5, 6], [2, 7], 1);
    for (const x of [0, 3]) for (const z of [2, 7]) { put(x, [7, 8], z, 1); put(x, 9, z, 2); }
    put(1, 5, 8, 1); put(1, [6, 7], 8, 2);
    put(1, 1, 0, 2); put(2, 1, 0, 2); put(1, 3, 2, 2); put(2, 4, 3, 2); put(0, 5, 4, 2); put(0, 6, 6, 2);
    put(3, 6, 3, 2); put(3, 5, 6, 2); put(1, 5, 5, 2); put(2, 5, 3, 2);
  }) }
];

const rows = MODELS.map((entry, i) => {
  const chosen = chooseClues(entry.data.solution, { seed: i + 1, keep: entry.keep, maxMillis: 60000 });
  if (chosen.status !== 'ready') throw new Error(`${entry.name}: needs guessing even with every clue`);
  const { shown, score } = chosen;
  const { clues, lines } = countShown(shown);
  const data = { ...entry.data, shown };
  const problem = plugin.checkData(data) || plugin.checkSolvable(data);
  if (problem) throw new Error(`${entry.name}: ${JSON.stringify(problem)}`);
  const difficulty = difficultyLevel(score);
  console.log(`${entry.name.padEnd(16)} ${data.width}x${data.height}x${data.depth}  clues ${clues}/${lines}  score ${score}  difficulty ${difficulty}`);
  return { name: entry.name, difficulty, date: DATE, ...data };
});

writeFileSync(fileURLToPath(new URL('../seed/nonogram3dDrafts.json', import.meta.url)), `[\n${rows.map(row => JSON.stringify(row)).join(',\n')}\n]\n`);
