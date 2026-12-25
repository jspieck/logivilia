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
  const first = studio.convertImage(square(), options());
  const red = first.colors[first.grid[5][3] - 1];
  const { colors, grid } = studio.convertImage(square(), options({ background: red }));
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

/** Hue in degrees and saturation (0-1) of a hex colour. */
function hueOf (hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  if (!range) return { hue: 0, saturation: 0 };
  const hue = max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return { hue: hue * 60, saturation: range / max };
}

test('shadows on fur and sand turn brown, not into a dirty green', () => {
  // Light to dark tan, as on a cat or an elephant's meadow; averaged it is olive.
  const fur = picture(100, 100, (x, y) => (inBox(x, y, 10, 10, 90, 90)
    ? [60 + y * 1.4, 50 + y * 1.2, 20 + ((x * 7 + y * 3) % 40)]
    : [255, 255, 255]));
  for (const style of ['natural', 'vivid']) {
    const { colors } = studio.convertImage(fur, options({ size: 20, colours: 3, style }));
    const dark = colors.slice(0, -1).filter(c => Math.max(...[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))) < 170);
    assert.ok(dark.length, style);
    for (const colour of dark) assert.ok(hueOf(colour).hue < 52, `${style}: ${colour}`);
  }
});

test('every style gives distinct colours and the same number of cells', () => {
  const three = picture(120, 120, (x, y) => (inBox(x, y, 20, 20, 100, 100) ? (x < 45 ? RED : x < 75 ? BLUE : [40, 160, 60]) : [255, 255, 255]));
  for (const style of studio.STYLE_IDS) {
    const { grid, colors } = studio.convertImage(three, options({ size: 24, colours: 3, style }));
    assert.equal(new Set(colors).size, 4, `${style}: ${colors}`);
    assert.deepEqual([grid[0].length, grid.length], [24, 24], style);
  }
  const pale = studio.convertImage(three, options({ colours: 3, style: 'pastel' })).colors;
  const strong = studio.convertImage(three, options({ colours: 3, style: 'vivid' })).colors;
  const saturation = list => list.slice(0, -1).reduce((sum, c) => sum + hueOf(c).saturation, 0);
  assert.ok(saturation(strong) > saturation(pale) + 0.5);
});

test('the brush rubs out and brings back, also inside a crop', () => {
  const crop = { x: 0.2, y: 0.2, w: 0.6, h: 0.6 };
  const stroke = (keep, from, to) => ({ keep, radius: 0.06, points: [from, to] });
  const convert = strokes => studio.convertImage(square(), options({ size: 12, specks: 0, crop, strokes })).grid;
  const whole = convert([]);
  assert.ok(whole[4][3] && whole[0][0] === 0);
  // Along the left half of the square, top to bottom.
  const rubbed = convert([stroke(false, { x: 0.35, y: 0.3 }, { x: 0.35, y: 0.7 })]);
  assert.equal(rubbed[4][3], 0);
  assert.equal(rubbed[8][3], 0);
  assert.ok(rubbed[4][8]);
  assert.deepEqual(convert([stroke(false, { x: 0.35, y: 0.3 }, { x: 0.35, y: 0.7 }), stroke(true, { x: 0.35, y: 0.3 }, { x: 0.35, y: 0.7 })])[4][3] > 0, true);
  // Sky comes back too.
  assert.ok(convert([stroke(true, { x: 0.25, y: 0.25 }, { x: 0.25, y: 0.25 })])[0][0]);
});

test('only pictures with a clear background get it removed at the start', () => {
  assert.equal(studio.hasClearBackground(square(), options()), true);
  const patches = picture(120, 120, (x, y) => [[210, 40, 40], [40, 60, 200], [40, 160, 60], [240, 220, 60], [20, 20, 30]][(Math.floor(x / 24) * 2 + Math.floor(y / 24)) % 5]);
  assert.equal(studio.hasClearBackground(patches, options()), false);
});

test('turning four times and mirroring twice give the same picture', () => {
  const start = picture(7, 4, (x, y) => [x * 30, y * 60, 90]);
  const turned = studio.turnPicture(start);
  assert.deepEqual([turned.width, turned.height], [4, 7]);
  // The bottom left corner goes to the top left.
  assert.deepEqual([...turned.data.slice(0, 3)], [0, 180, 90]);
  assert.deepEqual(studio.turnPicture(studio.turnPicture(studio.turnPicture(turned))), start);
  assert.deepEqual(studio.mirrorPicture(studio.mirrorPicture(start)), start);
});
