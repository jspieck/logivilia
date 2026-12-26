// Draws the gilded rococo ornament for the text boxes: C-scrolls with curled
// ends, acanthus leaves and a shell. Everything is worked out from curves, so
// the lines swell and thin out like carved wood. Used by build.mjs.

const f = n => +n.toFixed(1);
/** Follows a curve whose bend is given along its length (0..1). */
function curve (x, y, winkel, laenge, biegung, n = 70) {
  const pts = [];
  let a = winkel;
  for (let i = 0; i <= n; i++) {
    pts.push([x, y, a]);
    a += biegung(i / n) * laenge / n;
    x += Math.cos(a) * laenge / n; y += Math.sin(a) * laenge / n;
  }
  return pts;
}
/** A line of changing thickness along the curve, as one filled shape. */
function band (pts, dicke) {
  const n = pts.length - 1, seite = s => pts.map(([x, y, a], i) => { const d = dicke(i / n) / 2 * s; return [x - Math.sin(a) * d, y + Math.cos(a) * d]; });
  return 'M' + [...seite(1), ...seite(-1).reverse()].map(p => p.map(f).join(' ')).join('L') + 'Z';
}
const punkt = (x, y, r) => `M${f(x - r)} ${f(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const knopf = (pts, i, r) => punkt(pts.at(i)[0], pts.at(i)[1], r);
/** A leaf from (x, y) in direction a, curving to one side. */
const blatt = (x, y, a, l, bieg, breit) => band(curve(x, y, a, l, () => bieg / l, 24), t => breit * Math.sin(Math.PI * Math.min(1, t * .92 + .08)) ** .8 * (1 - t * .35));

/** A C-scroll from its flat middle: both ends curl in below it. */
function volute (x, y, neigung, links, rechts, start, ende) {
  const arm = (l, s) => curve(0, 0, 0, l, t => (t < .45 ? .004 : .004 + s * ((t - .45) / .55) ** 1.7));
  const pts = [...arm(links, start).slice(1).reverse().map(([px, py, a]) => [-px, py, -a]), ...arm(rechts, ende)];
  const c = Math.cos(neigung), n = Math.sin(neigung);
  return pts.map(([px, py, a]) => [x + px * c - py * n, y + px * n + py * c, a + neigung]);
}
function halbeEcke () { // the half along the upper edge; the other half is its mirror image
  const teile = [];
  const gross = volute(80, 25, -.05, 62, 84, .22, .3);
  teile.push(band(gross, t => 1.8 + 6 * Math.sin(Math.PI * t) ** .8), knopf(gross, 0, 3.4), knopf(gross, -1, 3.6));
  // acanthus leaves on its back, leaning towards the shell
  for (const [i, l] of [[56, 19], [64, 23], [72, 24], [80, 21], [88, 16]]) { const [x, y, a] = gross[i]; teile.push(blatt(x, y + 1, a - 1.05, l, .75, 6.5)); }
  // a tendril that runs out into the straight line, with a small curl below it
  const ranke = curve(103, 24, -.5, 54, () => .5 / 54 * 1.02);
  teile.push(band(ranke, t => 4.2 - 2.8 * t), blatt(122, 17.5, .1, 15, 1, 4.5), blatt(132, 14.5, -.7, 12, 1.1, 4));
  return teile;
}
function muschel (x, y, r, von, bis, n) { // shell: ribs in a fan, each ends in a round lobe
  const teile = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), a = von + (bis - von) * t, l = r * (.74 + .26 * Math.sin(Math.PI * t));
    const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l, w = l * Math.abs(bis - von) / (n - 1) * .47;
    teile.push(`M${f(x)} ${f(y)}L${f(ex - Math.sin(a) * w)} ${f(ey + Math.cos(a) * w)}A${f(w)} ${f(w)} 0 0 ${bis > von ? 0 : 1} ${f(ex + Math.sin(a) * w)} ${f(ey - Math.cos(a) * w)}Z`);
  }
  return teile;
}
const pfad = (teile, extra = '') => `<path d="${teile.join('')}"${extra}/>`;

/** Corner piece for the top left, 150 x 150. */
export function ecke () {
  const h = halbeEcke();
  const fan = muschel(37, 37, 38, Math.PI * .98, Math.PI * 1.52, 9);
  return `<svg class="ecke" viewBox="0 0 150 150" aria-hidden="true">${pfad(fan)}${pfad(h)}${pfad(h, ' transform="matrix(0 1 1 0 0 0)"')}${pfad([punkt(37, 37, 5.5)])}</svg>`;
}
/** Middle piece for the top edge, 220 x 70, the edge runs along y = 46. */
export function krone () {
  const rechts = [];
  const c = curve(122, 45, -1.1, 92, t => t < .4 ? .035 : .012 + .22 * ((t - .4) / .6) ** 2.4);
  rechts.push(band(c, t => 1.6 + 5 * Math.sin(Math.PI * t) ** .9), knopf(c, -1, 2.8));
  const u = curve(118, 50, .35, 78, t => t < .5 ? -.014 : -.01 - .16 * ((t - .5) / .5) ** 2);
  rechts.push(band(u, t => .8 + 4 * Math.sin(Math.PI * t)), knopf(u, -1, 2.4));
  for (const [i, l, w] of [[16, 15, -.6], [23, 17, -.5], [30, 14, -.4]]) { const [x, y, a] = c[i]; rechts.push(blatt(x, y, a + w, l, .9, 5)); }
  const fan = muschel(110, 47, 40, Math.PI * 1.14, Math.PI * 1.86, 9);
  return `<svg class="krone" viewBox="0 0 220 70" aria-hidden="true">${pfad(fan)}${pfad(rechts)}${pfad(rechts, ' transform="matrix(-1 0 0 1 220 0)"')}${pfad([punkt(110, 49, 7)])}</svg>`;
}
export const rahmen = () => `<span class="rokoko" aria-hidden="true">${ecke().repeat(4)}${krone().repeat(2)}</span>`;
