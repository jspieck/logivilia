// Picture -> puzzle grid for the editors' "Bildstudio" (no DOM): background
// removal, cropping to the subject, colour reduction and clean-up. Fast enough
// to run on every step of a slider. Deterministic (no randomness).
//
// A source is { data, width, height } with RGBA pixels. All settings are in
// StudioOptions; STUDIO_DEFAULTS has the starting values.
//
// 1. resample: the cropped picture at a few samples per grid cell, with the
//    picture adjustments applied, as OKLab (a colour space in which distances
//    match what people see). smooth: calms photos, keeping edges.
// 2. findBackground: grows from the edge (or the tapped points) over similar
//    colours, following soft gradients. Brush strokes have the last word.
// 3. Colours: weighted k-means over a coarse histogram. Averaging a photo's
//    colours gives mud, so each group takes its clean colour and the style
//    (imageStyles.js) finishes the palette. One colour instead takes the
//    darkest share of the subject.
// 4. Every cell gets one value by a weighted vote of its samples; specks go.

import { STYLES, finishPalette, labToRgb, toHex, toLab } from './imageStyles.js';

/**
 * @typedef {{ data: Uint8ClampedArray | number[], width: number, height: number }} Source
 * @typedef {{ x: number, y: number, w: number, h: number }} Crop fractions of the picture
 * @typedef {{ keep: boolean, radius: number, points: { x: number, y: number }[] }} Stroke
 *   brush on the picture: `radius` as a fraction of its longer side
 * @typedef {{
 *   size: number, colours: number, style: string, crop: Crop,
 *   backgroundMode: string, tolerance: number, enclosed: boolean, picks: { x: number, y: number }[], strokes: Stroke[], background: string,
 *   enhance: boolean, smooth: number, shadows: number, warmth: number, brightness: number, contrast: number, saturation: number,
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
  style: 'natural', // STYLE_IDS
  crop: WHOLE_PICTURE,
  backgroundMode: 'auto', // 'auto' | 'pick' (from `picks`) | 'none'
  tolerance: 16, // 0-100: how different a colour may be and still be background
  enclosed: true, // also background-coloured areas inside the subject
  picks: [], // tapped points, as fractions of the whole picture
  strokes: [], // brushed by hand: rub out, or bring back
  background: '#ffffff', // colour the background gets
  enhance: true, // full range from dark to light, and white is white
  smooth: 40, // 0-100: calms fur, grass and noise
  shadows: 0, // brightens (or darkens) the dark parts
  warmth: 0,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  detail: 45, // 0-100: keeps thin and dark lines
  specks: 2, // areas of up to this many cells are dropped
  outline: false, // the darkest colour around the subject
  darkShare: 60, // one colour only: percent of the subject that gets filled
  overrides: {} // colours changed by hand, by palette position
};

export const STYLE_IDS = Object.keys(STYLES);

const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// ---------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------

const labOfHex = hex => toLab(...(/** @type {[number, number, number]} */ ([1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)))));
const squared = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
/** Distance of sample i to a colour. */
const distance = (lab, i, c) => Math.sqrt((lab[i * 3] - c[0]) ** 2 + (lab[i * 3 + 1] - c[1]) ** 2 + (lab[i * 3 + 2] - c[2]) ** 2);
const labAt = (lab, i) => [lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2]];

// ---------------------------------------------------------------------------
// Samples and background
// ---------------------------------------------------------------------------

/**
 * What "enhance" does to each channel: the darkest and lightest parts of the
 * picture become dark and light, and a tint in near-white areas goes.
 * @param {Source} source @returns {{ from: number, scale: number[] }}
 */
function levelsOf (source) {
  const found = levelsCache.get(source);
  if (found) return found;
  const { data } = source;
  const step = Math.max(1, Math.floor(data.length / 4 / 20000)) * 4;
  /** @type {number[][]} */
  const samples = [];
  for (let p = 0; p < data.length; p += step) {
    if (data[p + 3] > 127) samples.push([data[p], data[p + 1], data[p + 2], 0.3 * data[p] + 0.59 * data[p + 1] + 0.11 * data[p + 2]]);
  }
  let levels = { from: 0, scale: [1, 1, 1] };
  if (samples.length > 20) {
    samples.sort((a, b) => a[3] - b[3]);
    const at = share => samples[Math.floor((samples.length - 1) * share)][3];
    // At most this much, or a night scene would turn into a grey day.
    const from = Math.min(50, at(0.01));
    const gain = Math.min(1.5, 250 / Math.max(1, at(0.99) - from));
    const light = samples.slice(Math.floor(samples.length * 0.97));
    const mean = [0, 1, 2].map(c => light.reduce((sum, v) => sum + v[c], 0) / light.length);
    const top = Math.max(...mean);
    // A strong colour in the light parts is a colour, not a tint.
    const tint = top - Math.min(...mean) < 40 ? mean.map(v => top / Math.max(1, v)) : [1, 1, 1];
    levels = { from, scale: tint.map(t => t * Math.max(1, gain)) };
  }
  levelsCache.set(source, levels);
  return levels;
}
/** @type {WeakMap<Source, { from: number, scale: number[] }>} */
const levelsCache = new WeakMap();

/**
 * The crop drawn at width x height by averaging, with the adjustments.
 * @param {Source} source @param {Crop} crop @param {number} width @param {number} height @param {StudioOptions} options
 */
function resample (source, crop, width, height, options) {
  const lab = new Float32Array(width * height * 3);
  const alpha = new Uint8Array(width * height);
  const contrast = 1 + options.contrast / 100;
  const brightness = options.brightness * 1.2;
  const saturation = 1 + options.saturation / 100;
  const { from, scale } = options.enhance ? levelsOf(source) : { from: 0, scale: [1, 1, 1] };
  // Shadows: a curve that moves the dark parts most and leaves black and white.
  const gamma = 2 ** (-options.shadows / 60);
  const curve = Float32Array.from({ length: 256 }, (_, v) => 255 * (v / 255) ** gamma);
  const warm = [options.warmth * 0.5, options.warmth * 0.08, -options.warmth * 0.5];
  const bytes = new Uint8ClampedArray(3);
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
      for (let c = 0; c < 3; c++) {
        const level = Math.min(255, Math.max(0, (colour[c] - from) * scale[c]));
        colour[c] = curve[Math.round(level)] + warm[c];
      }
      const grey = 0.3 * colour[0] + 0.59 * colour[1] + 0.11 * colour[2];
      for (let c = 0; c < 3; c++) bytes[c] = (grey + (colour[c] - grey) * saturation - 128) * contrast + 128 + brightness;
      lab.set(toLab(bytes[0], bytes[1], bytes[2]), i * 3);
    }
  }
  return { lab: smooth(lab, width, height, options.smooth), alpha };
}

/**
 * Evens out texture but keeps edges: every sample moves towards those
 * neighbours that look like it, along rows and then columns, three times.
 */
function smooth (lab, width, height, strength) {
  if (!strength) return lab;
  const reach = Math.max(1, Math.round(Math.max(width, height) / 90));
  const near = (0.02 + strength / 100 * 0.1) ** 2;
  let from = lab;
  for (let round = 0; round < 3; round++) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const to = new Float32Array(from.length);
      const jump = dx + dy * width;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 3;
          const place = dx ? x : y;
          const first = -Math.min(reach, place);
          const last = Math.min(reach, (dx ? width : height) - 1 - place);
          let l = 0;
          let a = 0;
          let b = 0;
          let total = 0;
          for (let k = first; k <= last; k++) {
            const n = i + k * jump * 3;
            const d = (from[n] - from[i]) ** 2 + (from[n + 1] - from[i + 1]) ** 2 + (from[n + 2] - from[i + 2]) ** 2;
            const weight = 1 / (1 + (d / near) ** 2);
            l += from[n] * weight;
            a += from[n + 1] * weight;
            b += from[n + 2] * weight;
            total += weight;
          }
          to[i] = l / total;
          to[i + 1] = a / total;
          to[i + 2] = b / total;
        }
      }
      from = to;
    }
  }
  return from;
}

/** The main colours along the picture's edge (sky above, grass below), each with its edge samples. */
function edgeColours (lab, mask, width, height, most = 4) {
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
    .slice(0, most)
    .filter(g => g.samples.length > edge.length * 0.12);
}

/**
 * Which samples are background (1).
 * @param {Float32Array} lab @param {Uint8Array} alpha @param {number} width @param {number} height
 * @param {StudioOptions} options @param {Crop} [crop] the part of the picture the samples show
 */
function findBackground (lab, alpha, width, height, options, crop = WHOLE_PICTURE) {
  const mask = similarToBackground(lab, alpha, width, height, {
    ...options,
    picks: options.picks
      .map(p => ({ x: (p.x - crop.x) / crop.w, y: (p.y - crop.y) / crop.h }))
      .filter(p => p.x >= 0 && p.y >= 0 && p.x < 1 && p.y < 1)
  });
  // Brush strokes, in the order they were made.
  for (const { keep, radius, points } of options.strokes) {
    // Fractions of the crop differ in x and y; the brush is round on screen.
    const reach = radius * Math.max(width / crop.w, height / crop.h);
    const at = points.map(p => [(p.x - crop.x) / crop.w * width, (p.y - crop.y) / crop.h * height]);
    at.forEach(([x1, y1], k) => {
      const [x0, y0] = at[Math.max(0, k - 1)];
      const length = (x1 - x0) ** 2 + (y1 - y0) ** 2;
      for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - reach)); y <= Math.min(height - 1, Math.max(y0, y1) + reach); y++) {
        for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - reach)); x <= Math.min(width - 1, Math.max(x0, x1) + reach); x++) {
          const t = length ? Math.min(1, Math.max(0, ((x + 0.5 - x0) * (x1 - x0) + (y + 0.5 - y0) * (y1 - y0)) / length)) : 0;
          if (Math.hypot(x + 0.5 - x0 - t * (x1 - x0), y + 0.5 - y0 - t * (y1 - y0)) <= reach) mask[y * width + x] = keep ? 0 : 1;
        }
      }
    });
  }
  return mask;
}

/** The part of findBackground that goes by colour. `picks` relative to these samples. */
function similarToBackground (lab, alpha, width, height, { backgroundMode, tolerance, enclosed, picks }, most) {
  const count = width * height;
  const mask = new Uint8Array(count);
  for (let i = 0; i < count; i++) if (alpha[i] < 128) mask[i] = 1;
  if (backgroundMode === 'none') return mask;

  const limit = 0.02 + tolerance / 100 * 0.3;
  /** @type {{ colour: number[], samples: number[] }[]} */
  const seeds = backgroundMode === 'pick'
    ? picks.map(p => Math.floor(p.y * height) * width + Math.floor(p.x * width)).map(i => ({ colour: labAt(lab, i), samples: [i] }))
    : edgeColours(lab, mask, width, height, most);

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
  const { lab, alpha } = resample(source, WHOLE_PICTURE, width, height, options);
  const mask = findBackground(lab, alpha, width, height, options);
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const checker = ((x >> 3) + (y >> 3)) & 1 ? 255 : 226;
      const rgb = labToRgb(labAt(lab, i));
      for (let c = 0; c < 3; c++) pixels[i * 4 + c] = mask[i] ? rgb[c] * 0.15 + checker * 0.85 : rgb[c];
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

/**
 * Up to `count` colours for the subject, dark to light, so palette positions
 * keep their place while sliders move.
 */
function clusterLabels (lab, mask, count, style) {
  const { lightness: lightWeight, hue: hueWeight } = STYLES[style] || STYLES.natural;
  // Where a colour lies when grouping: styles look more at hue or at light.
  /** @param {number[]} lab */
  const placeOf = ([l, a, b]) => [l * lightWeight, a * hueWeight, b * hueWeight];
  /** @type {Map<number, { n: number, lab: number[], place: number[], weight: number, cluster: number }>} */
  const bins = new Map();
  const keys = new Int32Array(mask.length);
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]) continue;
    const key = keys[i] = Math.round(lab[i * 3] * 40) << 14 | Math.round((lab[i * 3 + 1] + 0.5) * 60) << 7 | Math.round((lab[i * 3 + 2] + 0.5) * 60);
    let bin = bins.get(key);
    if (!bin) bins.set(key, bin = { n: 0, lab: [0, 0, 0], place: [], weight: 0, cluster: 0 });
    bin.n++;
    for (let c = 0; c < 3; c++) bin.lab[c] += lab[i * 3 + c];
  }
  const points = [...bins.values()];
  points.forEach(p => {
    p.lab = p.lab.map(v => v / p.n);
    p.place = placeOf(p.lab);
    // Colourful parts count more: a red apple matters more than its shadow.
    p.weight = p.n * (1 + 6 * hueWeight * Math.hypot(p.lab[1], p.lab[2]));
  });

  // Start: the most common colour, then always the one that is far from the
  // others and not rare.
  const centres = points.length ? [points.reduce((a, b) => (b.weight > a.weight ? b : a)).place] : [];
  while (centres.length && centres.length < count) {
    let best = null;
    let bestScore = 1e-3;
    for (const p of points) {
      const score = Math.sqrt(p.weight) * Math.min(...centres.map(c => squared(p.place, c)));
      if (score > bestScore) { bestScore = score; best = p; }
    }
    if (!best) break; // fewer distinct colours than asked for
    centres.push(best.place);
  }
  for (let round = 0; round < 12; round++) {
    const sums = centres.map(() => ({ weight: 0, place: [0, 0, 0] }));
    for (const p of points) {
      p.cluster = 0;
      for (let c = 1; c < centres.length; c++) if (squared(p.place, centres[c]) < squared(p.place, centres[p.cluster])) p.cluster = c;
      sums[p.cluster].weight += p.weight;
      for (let c = 0; c < 3; c++) sums[p.cluster].place[c] += p.place[c] * p.weight;
    }
    sums.forEach((sum, c) => { if (sum.weight) centres[c] = sum.place.map(v => v / sum.weight); });
  }

  // Each group's colour: its mean, leaning to its clear colours. A plain mean
  // mixes light, shadow and neighbours into a dull tone.
  const groups = centres.map((_, c) => {
    const own = points.filter(p => p.cluster === c);
    const weigh = p => p.n * (0.01 + Math.hypot(p.lab[1], p.lab[2]));
    const total = own.reduce((sum, p) => sum + weigh(p), 0);
    const n = own.reduce((sum, p) => sum + p.n, 0);
    return { cluster: c, n, lab: [0, 1, 2].map(k => own.reduce((sum, p) => sum + p.lab[k] * weigh(p), 0) / total) };
  }).filter(g => g.n).sort((a, b) => a.lab[0] - b.lab[0]);
  const position = new Map(groups.map((g, i) => [g.cluster, i + 1]));
  return {
    labels: Uint8Array.from(mask, (isBackground, i) => (isBackground ? 0 : position.get(bins.get(keys[i])?.cluster ?? 0) ?? 0)),
    colors: finishPalette(groups, style),
    plain: groups.map(g => g.lab),
    lightness: groups.map(g => g.lab[0])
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
  const { lab, alpha } = resample(source, options.crop, width, height, options);
  const mask = findBackground(lab, alpha, width, height, options, options.crop);
  let subject = 0;
  let coloured = 0;
  mask.forEach((isBackground, i) => {
    if (isBackground) return;
    subject++;
    if (Math.hypot(lab[i * 3 + 1], lab[i * 3 + 2]) > 0.05) coloured++;
  });
  if (coloured <= subject * 0.1) return 1;
  const { labels, plain } = clusterLabels(lab, mask, 3, 'natural');
  const shares = plain.map((_, c) => labels.reduce((n, label) => n + (label === c + 1 ? 1 : 0), 0) / subject);
  const distinct = plain.every((a, i) => plain.every((b, j) => i === j || Math.sqrt(squared(a, b)) > 0.12));
  return plain.length === 3 && distinct && Math.min(...shares) > 0.03 ? 3 : 2;
}

/**
 * Does the picture have a background to remove? True if the automatic
 * removal clears nearly all of the picture's edge; otherwise it would only punch
 * holes into a photo that fills its frame.
 * @param {Source} source @param {StudioOptions} options
 */
export function hasClearBackground (source, options) {
  const width = 120;
  const height = Math.max(8, Math.min(480, Math.round(width * source.height / source.width)));
  const { lab, alpha } = resample(source, WHOLE_PICTURE, width, height, options);
  // A sky and a ground at most; more colours than that are the picture itself.
  const mask = similarToBackground(lab, alpha, width, height, { ...options, backgroundMode: 'auto' }, 2);
  let edge = 0;
  let cleared = 0;
  mask.forEach((isBackground, i) => {
    const x = i % width;
    if (x && x < width - 1 && i >= width && i < width * (height - 1)) return;
    edge++;
    cleared += isBackground;
  });
  return cleared / edge > 0.9;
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
  const { lab, alpha } = resample(source, crop, w, h, options);
  const mask = findBackground(lab, alpha, w, h, options, crop);
  // Without background removal the colour along the edge becomes the
  // background, so one more colour is needed.
  const fromEdge = options.backgroundMode === 'none' && options.colours > 1;
  const { labels, colors, lightness } = options.colours === 1
    ? darkLabels(lab, mask, options.darkShare)
    : clusterLabels(lab, mask, options.colours + (fromEdge ? 1 : 0), options.style);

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

// ---------------------------------------------------------------------------
// Turning and mirroring
// ---------------------------------------------------------------------------

/** @param {Source} source @param {number} width @param {number} height @param {(x: number, y: number) => number} from pixel to take */
function rearrange (source, width, height, from) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = from(x, y) * 4;
      for (let c = 0; c < 4; c++) data[(y * width + x) * 4 + c] = source.data[p + c];
    }
  }
  return { data, width, height };
}
/** A quarter turn clockwise. @param {Source} source */
export const turnPicture = source => rearrange(source, source.height, source.width, (x, y) => (source.height - 1 - x) * source.width + y);
/** Left and right swapped. @param {Source} source */
export const mirrorPicture = source => rearrange(source, source.width, source.height, (x, y) => y * source.width + source.width - 1 - x);
