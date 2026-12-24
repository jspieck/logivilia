// Picture -> grid for the Bildstudio (shared/puzzles/imageStudio.js), on small
// pictures drawn here pixel by pixel.
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { importShared } = require('./helpers/frontend');

let studio;
before(async () => { studio = await importShared('puzzles/imageStudio.js'); });

/** A picture from a function (x, y) => [r, g, b] or [r, g, b, a]. */
function picture (width, height, colourAt) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b, a = 255] = colourAt(x, y);
      data.set([r, g, b, a], (y * width + x) * 4);
    }
  }
  return { data, width, height };
}
const RED = [210, 30, 30];
const BLUE = [30, 60, 200];
const inBox = (x, y, x0, y0, x1, y1) => x >= x0 && y >= y0 && x < x1 && y < y1;
// A square, left half red and right half blue, on a sky with a soft gradient.
const square = () => picture(100, 100, (x, y) => (inBox(x, y, 30, 30, 70, 70) ? (x < 50 ? RED : BLUE) : [170 + y / 2, 205 + y / 4, 240]));
const options = patch => ({ ...studio.STUDIO_DEFAULTS, size: 10, colours: 2, ...patch });

test('the subject is cut out of a gradient background and keeps its colours', () => {
  const { grid, colors } = studio.convertImage(square(), options());
  assert.equal(grid.length, 10);
  assert.equal(colors.length, 3);
  assert.equal(colors[2], '#ffffff');
  const [left, right] = [grid[5][3], grid[5][6]];
  assert.ok(left && right && left !== right);
  grid.forEach((row, y) => row.forEach((value, x) => {
    assert.equal(value, inBox(x, y, 3, 3, 7, 7) ? (x < 5 ? left : right) : 0, `cell ${x}, ${y}`);
  }));
});

test('the crop to the subject has a small margin, and the grid follows its shape', () => {
  const wide = picture(200, 100, (x, y) => (inBox(x, y, 40, 40, 160, 70) ? RED : [255, 255, 255]));
  const crop = studio.subjectBox(wide, options());
  assert.ok(crop.x > 0.1 && crop.x < 0.2 && crop.y > 0.25 && crop.y < 0.4);
  const { grid } = studio.convertImage(wide, options({ crop, size: 30 }));
  assert.ok(grid.length < 15, `height ${grid.length}`);
});

test('a picture that is all background keeps the whole crop and gives an empty grid', () => {
  const plain = picture(50, 50, () => [200, 200, 200]);
  assert.deepEqual(studio.subjectBox(plain, options()), studio.WHOLE_PICTURE);
  const { grid, colors } = studio.convertImage(plain, options());
  assert.ok(grid.flat().every(v => v === 0));
  assert.deepEqual(colors, ['#ffffff']);
});

test('transparent pixels are background', () => {
  const cut = picture(60, 60, (x, y) => (inBox(x, y, 12, 12, 48, 48) ? RED : [0, 0, 0, 0]));
  const { grid } = studio.convertImage(cut, options({ backgroundMode: 'none', colours: 1, darkShare: 100 }));
  assert.equal(grid[0][0], 0);
  assert.equal(grid[5][5], 1);
});

test('tapped points remove just their own area', () => {
  // Two red squares that do not touch, on white.
  const two = picture(100, 100, (x, y) => (inBox(x, y, 10, 40, 40, 70) || inBox(x, y, 60, 40, 90, 70) ? RED : [255, 255, 255]));
  const { grid } = studio.convertImage(two, options({ backgroundMode: 'pick', enclosed: false, picks: [{ x: 0.2, y: 0.5 }, { x: 0.5, y: 0.1 }] }));
  assert.equal(grid[5][2], 0);
  assert.notEqual(grid[5][7], 0);
});

test('background-coloured areas inside the subject go only if asked for', () => {
  const ring = picture(100, 100, (x, y) => (inBox(x, y, 20, 20, 80, 80) && !inBox(x, y, 40, 40, 60, 60) ? RED : [250, 220, 120]));
  assert.equal(studio.convertImage(ring, options({ enclosed: true })).grid[5][5], 0);
  assert.notEqual(studio.convertImage(ring, options({ enclosed: false })).grid[5][5], 0);
});

test('without background removal the colour along the edge becomes the background', () => {
  const { grid, colors } = studio.convertImage(square(), options({ backgroundMode: 'none' }));
  assert.equal(grid[0][0], 0);
  assert.equal(colors.length, 3);
  assert.notEqual(colors[2], '#ffffff');
});

test('one colour is never blank, and the dark share grows the filled area', () => {
  const shades = picture(100, 100, (x, y) => (inBox(x, y, 20, 20, 80, 80) ? [x * 2, 60, 60] : [255, 255, 255]));
  const filled = darkShare => studio.convertImage(shades, options({ colours: 1, darkShare })).grid.flat().filter(Boolean).length;
  assert.ok(filled(20) > 0);
  assert.ok(filled(60) > filled(20));
  assert.ok(filled(100) > filled(60));
});

test('colours set by hand: recolouring, merging equal ones, and finding their place again', () => {
  const first = studio.convertImage(square(), options());
  const [a, b] = first.origins;
  const recoloured = studio.convertImage(square(), options({ overrides: { [b]: '#00aa00' } }));
  assert.equal(recoloured.colors[1], '#00aa00');
  const merged = studio.convertImage(square(), options({ overrides: { [a]: '#00aa00', [b]: '#00aa00' } }));
  assert.deepEqual(merged.colors, ['#00aa00', '#ffffff']);
  assert.equal(merged.grid[5][3], merged.grid[5][6]);
  assert.equal(merged.origins.length, 1);
});

test('a fill that looks like the background becomes background', () => {
  const { colors, grid } = studio.convertImage(square(), options({ background: '#d21e1e' }));
  assert.equal(colors.length, 2);
  assert.equal(grid[5][3], 0);
  assert.equal(grid[5][6], 1);
});

test('the longer side has the chosen size, whatever the shape', () => {
  const plain = (w, h) => studio.convertImage(picture(w, h, () => RED), options({ size: 20, backgroundMode: 'none' })).grid;
  const size = grid => [grid[0].length, grid.length];
  assert.deepEqual(size(plain(200, 100)), [20, 10]);
  assert.deepEqual(size(plain(100, 200)), [10, 20]);
  assert.deepEqual(size(plain(100, 100)), [20, 20]);
});

test('colours to start with: 1 for grey pictures, 2 or 3 for colourful ones', () => {
  const on = (inside) => picture(100, 100, (x, y) => (inBox(x, y, 20, 20, 80, 80) ? inside(x, y) : [255, 255, 255]));
  const suggest = source => studio.suggestColours(source, options());
  assert.equal(suggest(on(x => [x, x, x])), 1);
  assert.equal(suggest(on(() => RED)), 2);
  assert.equal(suggest(square()), 2);
  assert.equal(suggest(on(x => (x < 40 ? RED : x < 60 ? BLUE : [40, 160, 60]))), 3);
  assert.equal(suggest(picture(50, 50, () => [200, 200, 200])), 1);
});

test('specks up to the given size take the colour around them', () => {
  const grid = [[0, 0, 0, 0], [0, 1, 0, 0], [0, 0, 2, 2], [0, 0, 2, 2]];
  assert.deepEqual(studio.removeSpecks(grid, 1), [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 2, 2], [0, 0, 2, 2]]);
  assert.deepEqual(studio.removeSpecks(grid, 0), grid);
});

test('every size and colour count gives a grid the editors can store', () => {
  const extreme = picture(300, 20, (x) => [x % 256, (x * 7) % 256, (x * 13) % 256]);
  for (const size of [5, 100]) {
    for (const colours of [1, 8]) {
      for (const backgroundMode of ['auto', 'none']) {
        const { grid, colors } = studio.convertImage(extreme, options({ size, colours, backgroundMode, outline: true }));
        assert.ok(grid.length >= 5 && grid.length <= 100 && grid.every(row => row.length === size));
        assert.ok(colors.length <= 9 && colors.every(c => /^#[0-9a-f]{6}$/.test(c)));
        assert.ok(Math.max(...grid.flat()) <= colors.length - 1);
      }
    }
  }
});
