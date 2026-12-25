// The looks of the "Bildstudio" (imageStudio.js): how the colours found in a
// picture become a palette. Colours are OKLab here ([lightness 0-1, a, b]).

// ---------------------------------------------------------------------------
// Colour space
// ---------------------------------------------------------------------------

const LINEAR = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

/** sRGB bytes -> OKLab. */
export function toLab (red, green, blue) {
  const r = LINEAR[red];
  const g = LINEAR[green];
  const b = LINEAR[blue];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ];
}

/** @param {number[]} lab */
function toLinearRgb ([lightness, a, b]) {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  ];
}

/** OKLab -> sRGB (0-255, not rounded). @param {number[]} lab */
export const labToRgb = lab => toLinearRgb(lab)
  .map(c => 255 * (c <= 0.0031308 ? 12.92 * Math.max(0, c) : 1.055 * Math.min(1, c) ** (1 / 2.4) - 0.055));

export const toHex = rgb => '#' + rgb.map(c => Math.min(255, Math.max(0, Math.round(c))).toString(16).padStart(2, '0')).join('');

const labOf = hex => toLab(parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16));

/** Lightness, chroma, hue in degrees. @param {number[]} lab */
const toLch = ([l, a, b]) => ({ l, c: Math.hypot(a, b), h: (Math.atan2(b, a) * 180 / Math.PI + 360) % 360 });
const fromLch = ({ l, c, h }) => [l, c * Math.cos(h * Math.PI / 180), c * Math.sin(h * Math.PI / 180)];

/** Hex for lightness, chroma and hue; paler where a screen cannot show the full colour. */
function hexOf (lch) {
  let { c } = lch;
  while (c > 0.005 && toLinearRgb(fromLch({ ...lch, c })).some(v => v < -0.001 || v > 1.001)) c *= 0.95;
  return toHex(labToRgb(fromLch({ ...lch, c })));
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const between = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

// Below this chroma a colour is a grey.
const GREY = 0.022;

/**
 * Dark yellow looks like a dirty green. Shadows on skin, fur, sand and leaves
 * all end up there: they become a brown or a proper green instead.
 */
function withoutOlive ({ l, c, h }) {
  if (l > 0.72 || h < 72 || h > 124 || c < GREY) return { l, c, h };
  const strength = clamp((0.76 - l) / 0.16, 0, 1);
  return h < 106
    ? { l, c, h: h - (h - 62) * 0.75 * strength }
    : { l, c: c * (1 + 0.25 * strength), h: h + (140 - h) * 0.8 * strength };
}

// A box of good pencils: any few of them look well together.
const PENCILS = [
  '#20242f', '#6d7480', '#c3c9d1', '#6f4128', '#b5713a', '#eac497', '#8c1f3f', '#cc2f36', '#ef6440', '#f59b2e', '#fbd148',
  '#24693f', '#4ea24a', '#8cc850', '#c5df8c', '#1c5a5e', '#33a59b', '#25458a', '#3d8edb', '#a5d5ee', '#5d3a96', '#b48ad5', '#d84b88', '#f6b4c6'
].map(hex => ({ hex, lab: labOf(hex) }));

const SUNSET = ['#1d1b46', '#6a2b7b', '#cb3f74', '#f47b50', '#fdca62'].map(labOf);

/** Lightness of each group, stretched to run from `from` to `to`; `share` 1 takes over all of the stretch. */
function stretched (groups, from, to, share = 1) {
  const all = groups.map(g => g.lab[0]);
  const low = Math.min(...all);
  const span = Math.max(...all) - low;
  // Groups that are all about as light stay where they are.
  const amount = share * clamp(span / 0.25, 0, 1);
  return all.map(l => l + ((span ? from + (l - low) / span * (to - from) : l) - l) * amount);
}

/** Even steps from dark to light. */
const steps = n => Array.from({ length: n }, (_, i) => (n > 1 ? i / (n - 1) : 0.4));

/** @typedef {{ n: number, lab: number[] }} Group a colour of the picture and how much of it there is */

/**
 * Per style: how much light and hue count when grouping the picture's
 * colours, and the palette for the groups (dark to light) as hex colours.
 * @type {Record<string, { lightness: number, hue: number, palette: (groups: Group[]) => string[] }>}
 */
export const STYLES = {
  natural: {
    lightness: 0.75,
    hue: 1.5,
    palette (groups) {
      const light = stretched(groups, 0.25, 0.88, 0.35);
      return groups.map((g, i) => {
        const { c, h } = toLch(g.lab);
        return hexOf(withoutOlive({ l: light[i], c: c < GREY ? c * 0.5 : c * 1.15, h }));
      });
    }
  },
  vivid: {
    lightness: 0.5,
    hue: 2,
    palette (groups) {
      const light = stretched(groups, 0.32, 0.86, 0.6);
      return groups.map((g, i) => {
        const { c, h } = toLch(g.lab);
        const strong = c < GREY ? 0.01 : clamp(c * 1.9, 0.12, 0.21);
        return hexOf(withoutOlive({ l: c < GREY ? light[i] : clamp(light[i], 0.4, 0.86), c: strong, h }));
      });
    }
  },
  pencils: {
    lightness: 0.65,
    hue: 1.7,
    // Every group gets the nearest pencil that is still free, closest pairs first.
    palette (groups) {
      const pairs = groups.flatMap((g, i) => {
        const { l, c, h } = withoutOlive(toLch(g.lab));
        const wanted = fromLch({ l, c: c < GREY ? c : c * 1.5, h });
        return PENCILS.map((pencil, k) => ({
          i, k, d: Math.hypot(0.7 * (wanted[0] - pencil.lab[0]), 2 * (wanted[1] - pencil.lab[1]), 2 * (wanted[2] - pencil.lab[2]))
        }));
      }).sort((a, b) => a.d - b.d);
      const chosen = groups.map(() => -1);
      for (const { i, k } of pairs) if (chosen[i] < 0 && !chosen.includes(k)) chosen[i] = k;
      return chosen.map(k => PENCILS[k].hex);
    }
  },
  pastel: {
    lightness: 0.6,
    hue: 1.7,
    palette (groups) {
      const light = stretched(groups, 0.6, 0.88);
      return groups.map((g, i) => {
        const { c, h } = toLch(g.lab);
        return hexOf({ l: clamp(light[i], 0.6, 0.88), c: c < GREY ? 0.015 : clamp(c * 1.2, 0.07, 0.11), h });
      });
    }
  },
  // Light and shade in one hue, the picture's own.
  tones: {
    lightness: 1,
    hue: 0,
    palette (groups) {
      const sum = groups.reduce((total, g) => [total[0] + g.lab[1] * g.n, total[1] + g.lab[2] * g.n], [0, 0]);
      const area = groups.reduce((n, g) => n + g.n, 0);
      const { c, h } = withoutOlive(toLch([0.5, sum[0] / area, sum[1] / area]));
      const hue = c < GREY / 2 ? 262 : h;
      return steps(groups.length).map(t => hexOf({ l: 0.27 + 0.59 * t, c: 0.075 + 0.06 * Math.sin(Math.PI * t), h: hue }));
    }
  },
  // Light and shade as an evening sky, whatever the picture's colours.
  sunset: {
    lightness: 1,
    hue: 0,
    palette: groups => steps(groups.length).map(t => {
      const at = t * (SUNSET.length - 1);
      const i = Math.min(SUNSET.length - 2, Math.floor(at));
      return toHex(labToRgb(between(SUNSET[i], SUNSET[i + 1], at - i)));
    })
  }
};

// Two colours closer than this are hard to tell apart in small cells.
const MIN_DISTANCE = 0.1;

/**
 * The palette of a style for groups sorted dark to light, with colours that
 * came out too similar moved apart in lightness.
 * @param {Group[]} groups @param {string} style
 */
export function finishPalette (groups, style) {
  const labs = (STYLES[style] || STYLES.natural).palette(groups).map(labOf);
  for (let round = 0; round < 12; round++) {
    let moved = false;
    for (let i = 0; i < labs.length; i++) {
      for (let j = i + 1; j < labs.length; j++) {
        if (distance(labs[i], labs[j]) >= MIN_DISTANCE) continue;
        moved = true;
        labs[i][0] = Math.max(0.2, labs[i][0] - 0.02);
        labs[j][0] = Math.min(0.9, labs[j][0] + 0.02);
      }
    }
    if (!moved) break;
  }
  return labs.map(lab => hexOf(toLch(lab)));
}
