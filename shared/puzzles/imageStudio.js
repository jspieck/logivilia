// Picture -> puzzle grid for the editors' "Bildstudio" (no DOM): background
// removal, cropping to the subject, colour reduction and clean-up. Fast enough
// to run on every step of a slider. Deterministic (no randomness).
//
// A source is { data, width, height } with RGBA pixels. All settings are in
// StudioOptions; STUDIO_DEFAULTS has the starting values.
//
// 1. resample: the cropped picture at a few samples per grid cell, with
//    brightness, contrast and saturation applied, also as OKLab (a colour
//    space in which distances match what people see).
// 2. findBackground: grows from the edge (or the tapped points) over similar
//    colours, following soft gradients.
// 3. Colours: weighted k-means over a coarse histogram; one colour instead
//    takes the darkest share of the subject.
// 4. Every cell gets one value by a weighted vote of its samples; specks go.

/**
 * @typedef {{ data: Uint8ClampedArray | number[], width: number, height: number }} Source
 * @typedef {{ x: number, y: number, w: number, h: number }} Crop fractions of the picture
 * @typedef {{
 *   size: number, colours: number, crop: Crop,
 *   backgroundMode: string, tolerance: number, enclosed: boolean, picks: { x: number, y: number }[], background: string,
 *   brightness: number, contrast: number, saturation: number,
 *   detail: number, specks: number, outline: boolean, darkShare: number,
 *   overrides: Record<number, string>
 * }} StudioOptions
 */

export const MIN_STUDIO_SIZE = 5;
export const MAX_STUDIO_SIZE = 100;
export const MAX_STUDIO_COLOURS = 8;

/** @type {Crop} */
export const WHOLE_PICTURE = { x: 0, y: 0, w: 1, h: 1 };

/** @type {StudioOptions} */
export const STUDIO_DEFAULTS = {
  size: 30, // cells on the longer side; the shorter one follows from the crop
  colours: 3,
  crop: WHOLE_PICTURE,
  backgroundMode: 'auto', // 'auto' | 'pick' (from `picks`) | 'none'
  tolerance: 16, // 0-100: how different a colour may be and still be background
  enclosed: true, // also background-coloured areas inside the subject
  picks: [], // tapped points, as fractions of the whole picture
  background: '#ffffff', // colour the background gets
  brightness: 0,
  contrast: 0,
  saturation: 0,
  detail: 45, // 0-100: keeps thin and dark lines
  specks: 2, // areas of up to this many cells are dropped
  outline: false, // the darkest colour around the subject
  darkShare: 60, // one colour only: percent of the subject that gets filled
  overrides: {} // colours changed by hand, by palette position
};

const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// ---------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------

const LINEAR = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

/** sRGB bytes -> OKLab. */
function toLab (red, green, blue) {
  const r = LINEAR[red];
  const g = LINEAR[green];
  const b = LINEAR[blue];
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0815 * b);
  const m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b);
  const s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
  return [
    0.2105 * l + 0.7936 * m - 0.0041 * s,
    1.978 * l - 2.4286 * m + 0.4506 * s,
    0.0259 * l + 0.7828 * m - 0.8087 * s
  ];
}

const toHex = rgb => '#' + rgb.map(c => Math.min(255, Math.max(0, Math.round(c))).toString(16).padStart(2, '0')).join('');
const labOfHex = hex => toLab(...(/** @type {[number, number, number]} */ ([1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)))));
const squared = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
/** Distance of sample i to a colour. */
const distance = (lab, i, c) => Math.sqrt((lab[i * 3] - c[0]) ** 2 + (lab[i * 3 + 1] - c[1]) ** 2 + (lab[i * 3 + 2] - c[2]) ** 2);
const labAt = (lab, i) => [lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2]];

// ---------------------------------------------------------------------------
// Samples and background
// ---------------------------------------------------------------------------

/**
 * The crop drawn at width x height by averaging, with the adjustments.
 * @param {Source} source @param {Crop} crop @param {number} width @param {number} height @param {StudioOptions} options
 */
function resample (source, crop, width, height, options) {
  const lab = new Float32Array(width * height * 3);
  const rgb = new Uint8ClampedArray(width * height * 3);
  const alpha = new Uint8Array(width * height);
  const contrast = 1 + options.contrast / 100;
  const brightness = options.brightness * 1.2;
  const saturation = 1 + options.saturation / 100;
  const left = crop.x * source.width;
  const top = crop.y * source.height;
  const stepX = crop.w * source.width / width;
  const stepY = crop.h * source.height / height;
  for (let y = 0; y < height; y++) {
    const y0 = Math.min(source.height - 1, Math.floor(top + y * stepY));
    const y1 = Math.min(source.height, Math.max(y0 + 1, Math.floor(top + (y + 1) * stepY)));
    for (let x = 0; x < width; x++) {
      const x0 = Math.min(source.width - 1, Math.floor(left + x * stepX));
      const x1 = Math.min(source.width, Math.max(x0 + 1, Math.floor(left + (x + 1) * stepX)));
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let v = y0; v < y1; v++) {
        for (let u = x0; u < x1; u++) {
          const p = (v * source.width + u) * 4;
          const opacity = source.data[p + 3];
          r += source.data[p] * opacity;
          g += source.data[p + 1] * opacity;
          b += source.data[p + 2] * opacity;
          a += opacity;
        }
      }
      const i = y * width + x;
      alpha[i] = a / ((y1 - y0) * (x1 - x0));
      const colour = a ? [r / a, g / a, b / a] : [255, 255, 255];
      const grey = 0.3 * colour[0] + 0.59 * colour[1] + 0.11 * colour[2];
      for (let c = 0; c < 3; c++) rgb[i * 3 + c] = (grey + (colour[c] - grey) * saturation - 128) * contrast + 128 + brightness;
      lab.set(toLab(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]), i * 3);
    }
  }
  return { lab, rgb, alpha };
}

/** The main colours along the picture's edge (sky above, grass below), each with its edge samples. */
function edgeColours (lab, mask, width, height) {
  const edge = [];
  for (let x = 0; x < width; x++) edge.push(x, (height - 1) * width + x);
  for (let y = 0; y < height; y++) edge.push(y * width, y * width + width - 1);
  /** @type {{ colour: number[], samples: number[] }[]} */
  const groups = [];
  for (const i of edge) {
    if (mask[i]) continue;
    let group = groups.find(g => distance(lab, i, g.colour) < 0.07);
    if (!group) groups.push(group = { colour: labAt(lab, i), samples: [] });
    group.samples.push(i);
  }
  return groups
    .sort((a, b) => b.samples.length - a.samples.length)
    .slice(0, 4)
    .filter(g => g.samples.length > edge.length * 0.12);
}

/**
 * Which samples are background (1).
 * @param {Float32Array} lab @param {Uint8Array} alpha @param {number} width @param {number} height
 * @param {StudioOptions} options picks relative to these samples
 */
function findBackground (lab, alpha, width, height, { backgroundMode, tolerance, enclosed, picks }) {
  const count = width * height;
  const mask = new Uint8Array(count);
  for (let i = 0; i < count; i++) if (alpha[i] < 128) mask[i] = 1;
  if (backgroundMode === 'none') return mask;

  const limit = 0.02 + tolerance / 100 * 0.3;
  /** @type {{ colour: number[], samples: number[] }[]} */
  const seeds = backgroundMode === 'pick'
    ? picks.map(p => Math.floor(p.y * height) * width + Math.floor(p.x * width)).map(i => ({ colour: labAt(lab, i), samples: [i] }))
    : edgeColours(lab, mask, width, height);

  // Close to the starting colour, or a small step on a gradient that is not
  // too far from it yet.
  const step = 0.012 + limit * 0.12;
  /** @type {[number, number[]][]} */
  const stack = [];
  for (const { colour, samples } of seeds) {
    for (const i of samples) if (!mask[i]) { mask[i] = 1; stack.push([i, colour]); }
  }
  while (stack.length) {
    const [i, colour] = /** @type {[number, number[]]} */ (stack.pop());
    const x = i % width;
    for (const n of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
      if (n < 0 || n >= count || mask[n]) continue;
      const d = distance(lab, n, colour);
      if (d < limit || (d < limit * 2.5 && distance(lab, n, labAt(lab, i)) < step)) {
        mask[n] = 1;
        stack.push([n, colour]);
      }
    }
  }
  if (enclosed) {
    // Automatic: only the main colour, or a ground strip would take dark paws along.
    const colours = (backgroundMode === 'pick' ? seeds : seeds.slice(0, 1)).map(s => s.colour);
    for (let i = 0; i < count; i++) {
      if (!mask[i] && colours.some(c => distance(lab, i, c) < limit * 0.8)) mask[i] = 1;
    }
  }
  return mask;
}

/**
 * Box around the subject with a small margin, or the whole picture if there
 * is no background to cut off.
 * @param {Source} source @param {StudioOptions} options
 * @returns {Crop}
 */
export function subjectBox (source, options) {
  const width = 160;
  const height = Math.min(640, Math.max(8, Math.round(width * source.height / source.width)));
  const { lab, alpha } = resample(source, WHOLE_PICTURE, width, height, options);
  const mask = findBackground(lab, alpha, width, height, options);
  const rows = new Array(height).fill(0);
  const columns = new Array(width).fill(0);
  mask.forEach((isBackground, i) => {
    if (isBackground) return;
    rows[Math.floor(i / width)]++;
    columns[i % width]++;
  });
  const y0 = rows.findIndex(n => n > 1);
  const x0 = columns.findIndex(n => n > 1);
  if (x0 < 0 || y0 < 0) return WHOLE_PICTURE;
  const y1 = height - [...rows].reverse().findIndex(n => n > 1);
  const x1 = width - [...columns].reverse().findIndex(n => n > 1);
  const margin = 0.04 * Math.max(x1 - x0, y1 - y0) + 1;
  const from = { x: Math.max(0, x0 - margin), y: Math.max(0, y0 - margin) };
  const to = { x: Math.min(width, x1 + margin), y: Math.min(height, y1 + margin) };
  return { x: from.x / width, y: from.y / height, w: (to.x - from.x) / width, h: (to.y - from.y) / height };
}

/**
 * The source at width x height for display: RGBA with the removed
 * background as a pale checkerboard.
 * @param {Source} source @param {StudioOptions} options
 * @returns {Uint8ClampedArray}
 */
export function previewPixels (source, options, width, height) {
  const { lab, rgb, alpha } = resample(source, WHOLE_PICTURE, width, height, options);
  const mask = findBackground(lab, alpha, width, height, options);
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const checker = ((x >> 3) + (y >> 3)) & 1 ? 255 : 226;
      for (let c = 0; c < 3; c++) {
        pixels[i * 4 + c] = mask[i] ? rgb[i * 3 + c] * 0.15 + checker * 0.85 : rgb[i * 3 + c];
      }
      pixels[i * 4 + 3] = 255;
    }
  }
  return pixels;
}

// ---------------------------------------------------------------------------
// Picture -> grid
// ---------------------------------------------------------------------------

/** One colour: the darkest `darkShare` percent of the subject. */
function darkLabels (lab, mask, darkShare) {
  const light = [];
  mask.forEach((isBackground, i) => { if (!isBackground) light.push(lab[i * 3]); });
  light.sort((a, b) => a - b);
  const limit = (light[Math.min(light.length - 1, Math.floor(light.length * darkShare / 100))] ?? 0) + 0.004;
  return {
    labels: Uint8Array.from(mask, (isBackground, i) => (!isBackground && lab[i * 3] < limit ? 1 : 0)),
    colors: ['#000000'],
    lightness: [0]
  };
}

/** Up to `count` colours for the subject, dark to light, so palette positions keep their place while sliders move. */
function clusterLabels (lab, rgb, mask, count) {
  /** @type {Map<number, { n: number, lab: number[], rgb: number[], cluster: number }>} */
  const bins = new Map();
  const keys = new Int32Array(mask.length);
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]) continue;
    const key = keys[i] = (rgb[i * 3] >> 3) << 10 | (rgb[i * 3 + 1] >> 3) << 5 | rgb[i * 3 + 2] >> 3;
    let bin = bins.get(key);
    if (!bin) bins.set(key, bin = { n: 0, lab: [0, 0, 0], rgb: [0, 0, 0], cluster: 0 });
    bin.n++;
    for (let c = 0; c < 3; c++) { bin.lab[c] += lab[i * 3 + c]; bin.rgb[c] += rgb[i * 3 + c]; }
  }
  const points = [...bins.values()];
  points.forEach(p => { p.lab = p.lab.map(v => v / p.n); });

  // Start: the most common colour, then always the one that is far from the
  // others and not rare.
  const centres = points.length ? [points.reduce((a, b) => (b.n > a.n ? b : a)).lab] : [];
  while (centres.length && centres.length < count) {
    let best = null;
    let bestScore = 1e-3;
    for (const p of points) {
      const score = Math.sqrt(p.n) * Math.min(...centres.map(c => squared(p.lab, c)));
      if (score > bestScore) { bestScore = score; best = p; }
    }
    if (!best) break; // fewer distinct colours than asked for
    centres.push(best.lab);
  }

  let sums = centres.map(() => ({ n: 0, lab: [0, 0, 0], rgb: [0, 0, 0] }));
  for (let round = 0; round < 10; round++) {
    sums = centres.map(() => ({ n: 0, lab: [0, 0, 0], rgb: [0, 0, 0] }));
    for (const p of points) {
      p.cluster = 0;
      for (let c = 1; c < centres.length; c++) if (squared(p.lab, centres[c]) < squared(p.lab, centres[p.cluster])) p.cluster = c;
      const sum = sums[p.cluster];
      sum.n += p.n;
      for (let c = 0; c < 3; c++) { sum.lab[c] += p.lab[c] * p.n; sum.rgb[c] += p.rgb[c]; }
    }
    sums.forEach((sum, c) => { if (sum.n) centres[c] = sum.lab.map(v => v / sum.n); });
  }
  const order = centres.map((_, c) => c).filter(c => sums[c].n).sort((a, b) => centres[a][0] - centres[b][0]);
  const position = new Map(order.map((c, i) => [c, i + 1]));
  return {
    labels: Uint8Array.from(mask, (isBackground, i) => (isBackground ? 0 : position.get(bins.get(keys[i])?.cluster ?? 0) ?? 0)),
    colors: order.map(c => toHex(sums[c].rgb.map(v => v / sums[c].n))),
    lightness: order.map(c => centres[c][0])
  };
}

/**
 * A good number of colours to start with: 1 for black-and-white and grey
 * pictures, else 2, or 3 if the subject has a third clearly different colour.
 * @param {Source} source @param {StudioOptions} options
 */
export function suggestColours (source, options) {
  const width = 96;
  const height = Math.max(8, Math.min(384, Math.round(width * (options.crop.h * source.height) / (options.crop.w * source.width))));
  const { lab, rgb, alpha } = resample(source, options.crop, width, height, options);
  const mask = findBackground(lab, alpha, width, height, { ...options, backgroundMode: 'auto' });
  let subject = 0;
  let coloured = 0;
  mask.forEach((isBackground, i) => {
    if (isBackground) return;
    subject++;
    if (Math.hypot(lab[i * 3 + 1], lab[i * 3 + 2]) > 0.05) coloured++;
  });
  if (coloured <= subject * 0.1) return 1;
  const { labels, colors } = clusterLabels(lab, rgb, mask, 3);
  const shares = colors.map((_, c) => labels.reduce((n, label) => n + (label === c + 1 ? 1 : 0), 0) / subject);
  const labs = colors.map(labOfHex);
  const distinct = labs.every((a, i) => labs.every((b, j) => i === j || Math.sqrt(squared(a, b)) > 0.12));
  return colors.length === 3 && distinct && Math.min(...shares) > 0.03 ? 3 : 2;
}

/** Areas of up to `size` cells take the colour around them. */
export function removeSpecks (grid, size) {
  const next = grid.map(row => [...row]);
  if (!size) return next;
  const seen = grid.map(row => row.map(() => false));
  next.forEach((row, y) => row.forEach((_, x) => {
    if (seen[y][x]) return;
    const value = next[y][x];
    const area = [[x, y]];
    const around = new Map();
    seen[y][x] = true;
    for (let i = 0; i < area.length; i++) {
      for (const [dx, dy] of NEIGHBOURS) {
        const nx = area[i][0] + dx;
        const ny = area[i][1] + dy;
        const other = next[ny]?.[nx];
        if (other === undefined) continue;
        if (other !== value) around.set(other, (around.get(other) || 0) + 1);
        else if (!seen[ny][nx]) { seen[ny][nx] = true; area.push([nx, ny]); }
      }
    }
    if (area.length > size || !around.size) return;
    const [to] = [...around].sort((a, b) => b[1] - a[1])[0];
    for (const [ax, ay] of area) next[ay][ax] = to;
  }));
  return next;
}

/** Applies colours set by hand, then drops unused, equal and background-like ones. */
function tidyPalette (grid, colors, background, overrides) {
  const shown = colors.map((colour, i) => overrides[i] || colour);
  const used = new Set(grid.flat());
  const paper = labOfHex(background);
  // A fill that looks like the background is background: nobody could tell them apart.
  const visible = shown.map((colour, i) => used.has(i + 1) && Math.sqrt(squared(labOfHex(colour), paper)) >= 0.05);
  const final = [...new Set(shown.filter((_, i) => visible[i]))];
  // Where each palette entry came from, so a hand-set colour finds its place again.
  const origins = final.map(colour => shown.findIndex((c, i) => visible[i] && c === colour));
  return {
    grid: grid.map(row => row.map(v => (v && visible[v - 1] ? final.indexOf(shown[v - 1]) + 1 : 0))),
    colors: [...final, background],
    origins
  };
}

/**
 * The puzzle grid for a picture.
 * @param {Source} source
 * @param {StudioOptions} options
 * @returns {{ grid: number[][], colors: string[], origins: number[] }}
 *   colors: fill colours, then the background; origins[i]: the key of fill
 *   colour i in `options.overrides`
 */
export function convertImage (source, options) {
  const { crop, detail } = options;
  const ratio = (crop.w * source.width) / (crop.h * source.height);
  const width = Math.max(MIN_STUDIO_SIZE, Math.round(options.size * Math.min(1, ratio)));
  const height = Math.max(MIN_STUDIO_SIZE, Math.round(options.size / Math.max(1, ratio)));
  const samples = Math.max(3, Math.min(14, Math.round(220 / Math.max(width, height))));
  const w = width * samples;
  const h = height * samples;
  const { lab, rgb, alpha } = resample(source, crop, w, h, options);
  const picks = options.picks
    .map(p => ({ x: (p.x - crop.x) / crop.w, y: (p.y - crop.y) / crop.h }))
    .filter(p => p.x >= 0 && p.y >= 0 && p.x < 1 && p.y < 1);
  const mask = findBackground(lab, alpha, w, h, { ...options, picks });
  // Without background removal the colour along the edge becomes the
  // background, so one more colour is needed.
  const fromEdge = options.backgroundMode === 'none' && options.colours > 1;
  const { labels, colors, lightness } = options.colours === 1
    ? darkLabels(lab, mask, options.darkShare)
    : clusterLabels(lab, rgb, mask, options.colours + (fromEdge ? 1 : 0));

  // A cell is filled once enough of it is, and goes to the colour with the
  // most samples; `detail` lowers the bar and favours dark colours (lines).
  const share = detail / 100;
  const needed = (0.62 - 0.45 * share) * samples * samples;
  const weights = lightness.map(l => 1 + share * 1.4 * (1 - l));
  let grid = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => {
    const votes = new Array(colors.length + 1).fill(0);
    for (let sy = 0; sy < samples; sy++) {
      for (let sx = 0; sx < samples; sx++) votes[labels[(y * samples + sy) * w + x * samples + sx]]++;
    }
    if (samples * samples - votes[0] < needed) return 0;
    let best = 1;
    for (let c = 2; c <= colors.length; c++) if (votes[c] * weights[c - 1] > votes[best] * weights[best - 1]) best = c;
    return votes[best] ? best : 0;
  }));

  let background = options.background;
  if (fromEdge && colors.length > 1) {
    const votes = new Array(colors.length + 1).fill(0);
    grid.forEach((row, y) => row.forEach((v, x) => { if (!x || !y || x === width - 1 || y === height - 1) votes[v]++; }));
    const edge = Math.max(1, votes.indexOf(Math.max(...votes.slice(1)), 1));
    background = colors[edge - 1];
    grid = grid.map(row => row.map(v => (v === edge ? 0 : v)));
  }
  grid = removeSpecks(grid, options.specks);
  if (options.outline && colors.length > 1) {
    const filled = grid;
    grid = filled.map((row, y) => row.map((v, x) => (v && NEIGHBOURS.some(([dx, dy]) => !filled[y + dy]?.[x + dx]) ? 1 : v)));
  }
  return tidyPalette(grid, colors, background, options.overrides);
}
