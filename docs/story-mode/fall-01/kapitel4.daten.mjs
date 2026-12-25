// Riddle data of chapter 4, shared by check-kapitel4.mjs and spielbar/build.mjs
const bild = zeilen => zeilen.map(z => [...z].map(c => +(c === '#')));

// The stitched flowers: [petals, length of the stem]. From the shortest stem to the longest: 3 4 8 5
export const blumen = [[8, 120], [3, 40], [5, 165], [4, 80]];
const pi2 = Math.PI * 2;
export const stickerei = (() => {
  const teile = blumen.map(([n, h], i) => {
    const x = 62 + i * 92, y = 232 - h, r = 17;
    const blatt = [...Array(n)].map((_, k) => `<ellipse cx="0" cy="${-r}" rx="${n > 6 ? 6 : 9}" ry="13" fill="#e58aa6" stroke="#b9587a" stroke-width="1.6" stroke-dasharray="4 2" transform="translate(${x} ${y}) rotate(${k * 360 / n})"/>`).join('');
    return `<path d="M${x} 236V${y}" stroke="#5f8a5c" stroke-width="4" stroke-dasharray="7 3"/><path d="M${x} ${236 - h * .3}q16 -4 20 -16q-16 0 -20 16" fill="#5f8a5c"/>${blatt}<circle cx="${x}" cy="${y}" r="5" fill="#e9c66b"/>`;
  }).join('');
  return `<svg class="gegenstand" style="width:min(100%,440px)" viewBox="0 0 400 290" role="img" aria-label="Vier gestickte Blumen nebeneinander: acht Blütenblätter mit ziemlich langem Stiel, drei mit ganz kurzem, fünf mit dem längsten, vier mit kurzem Stiel."><rect width="400" height="290" fill="#8d8468"/><path d="M0 0H400V290H0Z" fill="none" stroke="#6f6750" stroke-width="8" stroke-dasharray="12 6"/>${teile}<text x="200" y="266" text-anchor="middle" font-size="17" font-style="italic" font-family="Georgia, serif" fill="#f3ead2">Vom kürzesten zum längsten.</text></svg>`;
})();

// The torn photograph, 300 x 300: a young seamstress and a stag in uniform
const geweih = s => `<g transform="translate(206 92) scale(${s} 1)"><path d="M8 0C14 -18 34 -26 36 -58M20 -20C32 -22 44 -30 48 -44M33 -36C26 -44 24 -54 24 -62" fill="none" stroke="#4d3a28" stroke-width="6" stroke-linecap="round"/></g>`;
export const foto = '<rect width="300" height="300" fill="#f4ecda"/><rect x="14" y="14" width="272" height="272" fill="#cdb58c"/><path d="M14 214H286V286H14Z" fill="#a98d62"/>'
  + '<path d="M30 34H112V140H30Z" fill="#e6d6b0"/><path d="M71 34V140M30 87H112" stroke="#8a7150" stroke-width="4"/><path d="M26 30H116V144H26Z" fill="none" stroke="#8a7150" stroke-width="5"/>'
  // the seamstress behind her machine
  + '<path d="M66 262C62 206 76 180 104 178C134 180 146 210 144 262Z" fill="#7b6447"/><path d="M92 182L96 150H116L118 182Z" fill="#a5835a"/><ellipse cx="106" cy="138" rx="24" ry="22" fill="#a5835a"/><path d="M116 134C134 136 146 146 144 154C136 160 118 158 110 152Z" fill="#b99a70"/><circle cx="143" cy="150" r="4" fill="#3a2a1c"/><path d="M88 124C70 116 60 104 62 94C78 94 92 106 96 120Z" fill="#8f7049"/><path d="M106 118C104 102 112 88 122 86C126 100 120 112 114 120Z" fill="#8f7049"/><circle cx="118" cy="136" r="4" fill="#2a1d13"/><path d="M92 180Q105 194 120 180L118 192Q105 202 93 192Z" fill="#efe3c6"/>'
  + '<path d="M40 246H164V258H40Z" fill="#5c4630"/><path d="M52 258V286M152 258V286" stroke="#5c4630" stroke-width="7"/><path d="M84 246V236H134V246Z" fill="#33281c"/><path d="M92 236V206H138V216H104V236Z" fill="#33281c"/><circle cx="142" cy="213" r="10" fill="none" stroke="#33281c" stroke-width="5"/><path d="M96 206V236" stroke="#e9dcbd" stroke-width="2"/>'
  // the stag, one hand over the medal on his chest
  + geweih(1) + geweih(-1)
  + '<path d="M160 286C156 214 166 186 206 182C248 186 258 216 254 286Z" fill="#5a4b38"/><path d="M190 186L192 146H222L224 186Z" fill="#8c6a44"/><ellipse cx="206" cy="114" rx="26" ry="26" fill="#8c6a44"/><path d="M190 120C176 128 168 142 172 152C182 160 200 156 210 142Z" fill="#a98459"/><circle cx="173" cy="147" r="5" fill="#2a1d13"/><circle cx="196" cy="112" r="4" fill="#2a1d13"/><path d="M230 104C246 96 256 98 262 104C254 116 242 120 230 118Z" fill="#735433"/><path d="M182 108C168 98 160 98 154 104C160 114 170 120 182 118Z" fill="#735433"/>'
  + '<path d="M206 192V286" stroke="#d8c08a" stroke-width="3" stroke-dasharray="3 14"/><path d="M168 196L186 188M244 196L226 188" stroke="#d8c08a" stroke-width="7"/><path d="M250 214C256 250 236 258 196 244L190 226C214 232 226 226 226 210Z" fill="#4a3d2d"/><ellipse cx="190" cy="232" rx="13" ry="11" fill="#a98459"/>';
export const fotostuecke = { lage: [3, 7, 0, 8, 2, 6, 5, 1, 4], drehung: [2, 0, 1, 3, 1, 2, 0, 3, 2] };

// the king's own seal: a stag, a crown between the antlers
export const siegel = bild([
  '#..#..#.#..#..#',
  '#..#..###..#..#',
  '##.#..###..#.##',
  '.###.......###.',
  '..##.......##..',
  '...###...###...',
  '.....#####.....',
  '.###.#####.###.',
  '..###########..',
  '....#.###.#....',
  '....#######....',
  '.....#####.....',
  '.....#####.....',
  '......###......',
  '......###......'
]);
