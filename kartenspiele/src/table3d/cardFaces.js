// Draws the card pictures (own artwork, drawn in code). Every function works
// in card units: 630 x 880, i.e. tenths of a millimetre.
export const CW = 630
export const CH = 880
export const SUITS = ['clubs', 'diamonds', 'spades', 'hearts']
export const INDEX_STYLES = {
  de: { 11: 'B', 12: 'D', 13: 'K', 14: 'A' },
  en: { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }
}

const INK = '#1b2130'
const RED = '#b8252d'
const GOLD = '#c9963b'
const PAPER = '#fcf8ee'
const SKIN = '#f1cfa9'
const SKIN_SHADE = '#dcaa7e'
const CREAM = '#fbf1da'

export const suitColor = suit => (suit === 'hearts' || suit === 'diamonds' ? RED : INK)

/** Suit symbol centred on (x, y), `size` tall. */
export function pip (g, suit, x, y, size, flip = false) {
  g.save()
  g.translate(x, y)
  g.scale(size, flip ? -size : size)
  g.beginPath()
  if (suit === 'hearts') {
    g.moveTo(0, 0.5)
    g.bezierCurveTo(-0.09, 0.27, -0.47, 0.07, -0.47, -0.2)
    g.bezierCurveTo(-0.47, -0.46, -0.13, -0.56, 0, -0.27)
    g.bezierCurveTo(0.13, -0.56, 0.47, -0.46, 0.47, -0.2)
    g.bezierCurveTo(0.47, 0.07, 0.09, 0.27, 0, 0.5)
  } else if (suit === 'diamonds') {
    g.moveTo(0, -0.52)
    g.quadraticCurveTo(0.14, -0.2, 0.38, 0)
    g.quadraticCurveTo(0.14, 0.2, 0, 0.52)
    g.quadraticCurveTo(-0.14, 0.2, -0.38, 0)
    g.quadraticCurveTo(-0.14, -0.2, 0, -0.52)
  } else if (suit === 'spades') {
    g.moveTo(0, -0.52)
    g.bezierCurveTo(0.07, -0.3, 0.46, -0.13, 0.46, 0.13)
    g.bezierCurveTo(0.46, 0.38, 0.16, 0.42, 0.045, 0.25)
    g.bezierCurveTo(0.06, 0.38, 0.1, 0.44, 0.17, 0.5)
    g.lineTo(-0.17, 0.5)
    g.bezierCurveTo(-0.1, 0.44, -0.06, 0.38, -0.045, 0.25)
    g.bezierCurveTo(-0.16, 0.42, -0.46, 0.38, -0.46, 0.13)
    g.bezierCurveTo(-0.46, -0.13, -0.07, -0.3, 0, -0.52)
  } else {
    for (const [cx, cy] of [[0, -0.27], [-0.24, 0.1], [0.24, 0.1]]) {
      g.moveTo(cx + 0.225, cy)
      g.arc(cx, cy, 0.225, 0, Math.PI * 2)
    }
    g.moveTo(0.1, -0.08)
    g.lineTo(0.045, 0.1)
    g.bezierCurveTo(0.05, 0.34, 0.1, 0.44, 0.17, 0.5)
    g.lineTo(-0.17, 0.5)
    g.bezierCurveTo(-0.1, 0.44, -0.05, 0.34, -0.045, 0.1)
    g.lineTo(-0.1, -0.08)
    g.closePath()
  }
  g.fill()
  g.restore()
}

const L = 200, M = 315, R = 430
const PIPS = {
  2: [[M, 0], [M, 1]],
  3: [[M, 0], [M, 0.5], [M, 1]],
  4: [[L, 0], [R, 0], [L, 1], [R, 1]],
  5: [[L, 0], [R, 0], [M, 0.5], [L, 1], [R, 1]],
  6: [[L, 0], [R, 0], [L, 0.5], [R, 0.5], [L, 1], [R, 1]],
  7: [[L, 0], [R, 0], [M, 0.25], [L, 0.5], [R, 0.5], [L, 1], [R, 1]],
  8: [[L, 0], [R, 0], [M, 0.25], [L, 0.5], [R, 0.5], [M, 0.75], [L, 1], [R, 1]],
  9: [[L, 0], [R, 0], [L, 1 / 3], [R, 1 / 3], [M, 0.5], [L, 2 / 3], [R, 2 / 3], [L, 1], [R, 1]],
  10: [[L, 0], [R, 0], [M, 1 / 6], [L, 1 / 3], [R, 1 / 3], [L, 2 / 3], [R, 2 / 3], [M, 5 / 6], [L, 1], [R, 1]]
}

export function drawFace (g, suit, rank, style = 'de') {
  g.fillStyle = PAPER
  g.fillRect(0, 0, CW, CH)
  // A soft edge, so cards lying on each other stay apart in a fan.
  g.strokeStyle = 'rgba(70,52,30,.34)'
  g.lineWidth = 7
  g.beginPath()
  g.roundRect(2, 2, CW - 4, CH - 4, 34)
  g.stroke()

  const color = suitColor(suit)
  if (rank === 14) ace(g, suit, color)
  else if (rank > 10) court(g, suit, rank)
  else {
    g.fillStyle = color
    for (const [x, t] of PIPS[rank]) pip(g, suit, x, 165 + t * 550, 128, t > 0.5)
  }

  const label = INDEX_STYLES[style][rank] || String(rank)
  for (const turn of [0, 1]) {
    g.save()
    if (turn) { g.translate(CW, CH); g.rotate(Math.PI) }
    g.fillStyle = color
    g.font = `700 ${rank === 10 ? 134 : 146}px "Zilla Slab", Georgia, serif`
    g.textAlign = 'center'
    g.textBaseline = 'alphabetic'
    if (rank === 10) g.letterSpacing = '-14px'
    g.fillText(label, rank === 10 ? 61 : 66, 122, 112)
    g.letterSpacing = '0px'
    pip(g, suit, 66, 182, 86)
    g.restore()
  }
}

function ace (g, suit, color) {
  const big = suit === 'spades'
  const size = big ? 430 : 280
  g.fillStyle = color
  pip(g, suit, M, 440, size)
  g.fillStyle = PAPER
  pip(g, suit, M, big ? 446 : 440, size * 0.86)
  g.fillStyle = color
  pip(g, suit, M, big ? 450 : 440, size * 0.78)
  if (!big) return
  // Ornament of the highest trump: rays and the other three suits.
  g.save()
  g.translate(M, 458)
  g.strokeStyle = GOLD
  g.lineWidth = 4
  for (let i = 0; i < 24; i++) {
    g.rotate(Math.PI / 12)
    g.beginPath()
    g.moveTo(0, -44)
    g.lineTo(0, i % 2 ? -66 : -82)
    g.stroke()
  }
  g.beginPath()
  g.arc(0, 0, 38, 0, 7)
  g.stroke()
  g.fillStyle = GOLD
  pip(g, 'spades', 0, 0, 44)
  g.restore()
}

const DRESS = {
  spades: { a: '#22405f', b: '#b8252d', hair: '#3b2a22', side: 1 },
  hearts: { a: '#b8252d', b: '#22405f', hair: '#c4833a', side: -1 },
  diamonds: { a: '#a5412a', b: '#1f5a52', hair: '#8b4a26', side: 1 },
  clubs: { a: '#1f5a52', b: '#8c2230', hair: '#2a2423', side: -1 }
}

function shape (g, fill, draw, line = 4) {
  g.beginPath()
  draw()
  if (fill) { g.fillStyle = fill; g.fill() }
  if (line) { g.lineWidth = line; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke() }
}

function court (g, suit, rank) {
  const d = DRESS[suit]
  const x = 118, y = 84, w = CW - 236, h = CH - 168
  g.save()
  g.beginPath()
  g.rect(x, y, w, h)
  g.fillStyle = CREAM
  g.fill()
  g.clip()
  g.translate(CW / 2, CH / 2)
  for (const turn of [0, 1]) {
    g.save()
    g.rotate(Math.PI * turn)
    g.beginPath()
    g.rect(-w / 2, -h / 2, w, h / 2)
    g.clip()
    // Rays behind the head.
    g.strokeStyle = 'rgba(201,150,59,.38)'
    g.lineWidth = 5
    for (let i = -12; i <= 12; i++) {
      g.beginPath()
      g.moveTo(0, -205)
      g.lineTo(Math.sin(i * 0.17) * 520, -205 - Math.cos(i * 0.17) * 520)
      g.stroke()
    }
    g.save()
    g.scale(d.side, 1)
    figure(g, suit, rank, d)
    g.restore()
    g.fillStyle = suitColor(suit)
    pip(g, suit, -148, -290, 84)
    g.restore()
  }
  // Sash across the middle hides the seam between the two halves.
  g.rotate(-0.2)
  g.fillStyle = d.b
  g.fillRect(-300, -19, 600, 38)
  g.fillStyle = GOLD
  g.fillRect(-300, -19, 600, 6)
  g.fillRect(-300, 13, 600, 6)
  for (let i = -6; i <= 6; i++) pip(g, 'diamonds', i * 42, 0, 22)
  g.restore()
  g.strokeStyle = suitColor(suit)
  g.lineWidth = 5
  g.strokeRect(x, y, w, h)
}

function figure (g, suit, rank, d) {
  const king = rank === 13, queen = rank === 12, jack = rank === 11

  // Hair behind the head
  if (queen) {
    shape(g, d.hair, () => {
      g.moveTo(0, -286)
      g.bezierCurveTo(-82, -290, -78, -210, -90, -160)
      g.bezierCurveTo(-98, -120, -84, -92, -58, -84)
      g.lineTo(58, -84)
      g.bezierCurveTo(84, -92, 98, -120, 90, -160)
      g.bezierCurveTo(78, -210, 82, -290, 0, -286)
    })
  } else {
    shape(g, d.hair, () => {
      g.moveTo(-56, -262)
      g.bezierCurveTo(-78, -220, -66, -190, -84, -156)
      g.bezierCurveTo(-70, -140, -50, -146, -40, -160)
      g.lineTo(40, -160)
      g.bezierCurveTo(50, -146, 70, -140, 84, -156)
      g.bezierCurveTo(66, -190, 78, -220, 56, -262)
      g.closePath()
    })
  }

  // Neck, shoulders and robe
  shape(g, SKIN_SHADE, () => { g.rect(-24, -175, 48, 60) })
  shape(g, d.a, () => {
    g.moveTo(-215, 40)
    g.bezierCurveTo(-205, -70, -170, -118, -62, -134)
    g.lineTo(62, -134)
    g.bezierCurveTo(170, -118, 205, -70, 215, 40)
    g.closePath()
  })
  // Folds
  g.strokeStyle = 'rgba(0,0,0,.28)'
  g.lineWidth = 5
  for (const s of [-1, 1]) {
    for (const k of [105, 140, 172]) {
      g.beginPath()
      g.moveTo(s * (k - 28), -96 + (k - 105) * 0.5)
      g.quadraticCurveTo(s * k, -60, s * (k + 6), 40)
      g.stroke()
    }
  }
  // Front panel with a woven pattern
  shape(g, d.b, () => {
    g.moveTo(-46, -134)
    g.lineTo(46, -134)
    g.lineTo(76, 40)
    g.lineTo(-76, 40)
    g.closePath()
  })
  g.fillStyle = GOLD
  for (let row = 0; row < 4; row++) {
    for (let i = -1; i <= 1; i++) pip(g, jack ? 'clubs' : 'diamonds', i * (32 + row * 5) + (row % 2 ? 16 : 0) * (i < 1 ? 1 : 0), -76 + row * 30, 22)
  }

  if (king) {
    // Ermine collar
    shape(g, '#fffaf0', () => {
      g.moveTo(-120, -128)
      g.quadraticCurveTo(0, -20, 120, -128)
      g.lineTo(78, -150)
      g.quadraticCurveTo(0, -82, -78, -150)
      g.closePath()
    })
    g.fillStyle = INK
    for (const [x, y] of [[-88, -122], [-54, -98], [-18, -83], [18, -83], [54, -98], [88, -122]]) {
      g.beginPath()
      g.ellipse(x, y, 4, 10, 0, 0, 7)
      g.fill()
    }
  } else if (queen) {
    shape(g, SKIN, () => {
      g.moveTo(-52, -136)
      g.quadraticCurveTo(0, -58, 52, -136)
      g.lineTo(24, -152)
      g.lineTo(-24, -152)
      g.closePath()
    })
    g.fillStyle = GOLD
    for (let i = -3; i <= 3; i++) {
      g.beginPath()
      g.arc(i * 12, -118 - Math.abs(i) * Math.abs(i) * 2.4 + 6, 6, 0, 7)
      g.fill()
    }
    g.fillStyle = d.b
    pip(g, 'diamonds', 0, -92, 30)
  } else {
    // Ruff
    for (let i = -4; i <= 4; i++) {
      shape(g, '#fffaf0', () => { g.ellipse(i * 19, -136 + Math.abs(i) * -2.4, 13, 21, i * 0.12, 0, 7) }, 3)
    }
  }

  // Face: lit half and shaded half
  const face = () => {
    g.moveTo(-46, -258)
    g.lineTo(46, -258)
    g.bezierCurveTo(52, -205, 40, -172, 0, -152)
    g.bezierCurveTo(-40, -172, -52, -205, -46, -258)
  }
  shape(g, SKIN, face, 0)
  g.save()
  g.beginPath()
  face()
  g.clip()
  g.fillStyle = SKIN_SHADE
  g.beginPath()
  g.moveTo(4, -270)
  g.lineTo(60, -270)
  g.lineTo(60, -140)
  g.lineTo(0, -140)
  g.lineTo(4, -190)
  g.lineTo(12, -200)
  g.closePath()
  g.fill()
  g.restore()
  shape(g, null, face)

  if (king) {
    shape(g, d.hair, () => {
      g.moveTo(-48, -222)
      g.bezierCurveTo(-36, -200, -22, -197, 0, -199)
      g.bezierCurveTo(22, -197, 36, -200, 48, -222)
      g.bezierCurveTo(54, -160, 34, -112, 0, -92)
      g.bezierCurveTo(-34, -112, -54, -160, -48, -222)
    })
    g.strokeStyle = 'rgba(255,255,255,.28)'
    g.lineWidth = 3
    for (const k of [-24, -12, 0, 12, 24]) {
      g.beginPath()
      g.moveTo(k * 1.2, -172)
      g.quadraticCurveTo(k * 1.1, -135, k * 0.4, -110)
      g.stroke()
    }
    g.fillStyle = '#8c2f2a'
    g.beginPath()
    g.ellipse(0, -184, 13, 5, 0, 0, 7)
    g.fill()
  } else {
    g.fillStyle = queen ? '#b8252d' : '#a5503c'
    g.beginPath()
    g.moveTo(-14, -178)
    g.quadraticCurveTo(-6, -184, 0, -180)
    g.quadraticCurveTo(6, -184, 14, -178)
    g.quadraticCurveTo(0, -166, -14, -178)
    g.fill()
  }
  // Eyes, brows, nose
  g.strokeStyle = INK
  g.lineCap = 'round'
  for (const s of [-1, 1]) {
    g.lineWidth = 5
    g.beginPath()
    g.moveTo(s * 10, -238)
    g.quadraticCurveTo(s * 24, -247, s * 37, -236)
    g.stroke()
    g.lineWidth = 3.5
    g.beginPath()
    g.moveTo(s * 13, -224)
    g.quadraticCurveTo(s * 23, -233, s * 34, -224)
    g.stroke()
    g.fillStyle = INK
    g.beginPath()
    g.arc(s * 24, -224, 4.6, 0, 7)
    g.fill()
  }
  g.lineWidth = 3.5
  g.beginPath()
  g.moveTo(5, -228)
  g.lineTo(10, -201)
  g.lineTo(-3, -198)
  g.stroke()

  if (queen) {
    // Fringe
    for (const s of [-1, 1]) {
      shape(g, d.hair, () => {
        g.moveTo(0, -278)
        g.bezierCurveTo(s * 40, -278, s * 58, -250, s * 50, -205)
        g.bezierCurveTo(s * 44, -236, s * 24, -252, 0, -256)
        g.closePath()
      }, 3)
    }
  }

  if (jack) {
    // Cap with a feather
    shape(g, '#fffaf0', () => {
      g.moveTo(40, -290)
      g.bezierCurveTo(70, -350, 130, -352, 150, -306)
      g.bezierCurveTo(120, -318, 92, -300, 56, -270)
      g.closePath()
    })
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(52, -280)
    g.quadraticCurveTo(90, -330, 138, -318)
    g.stroke()
    shape(g, d.b, () => {
      g.moveTo(-64, -256)
      g.bezierCurveTo(-92, -310, -40, -338, 12, -326)
      g.bezierCurveTo(70, -320, 84, -284, 62, -256)
      g.quadraticCurveTo(0, -276, -64, -256)
    })
    shape(g, GOLD, () => {
      g.moveTo(-62, -254)
      g.quadraticCurveTo(0, -274, 62, -254)
      g.lineTo(60, -240)
      g.quadraticCurveTo(0, -260, -60, -240)
      g.closePath()
    })
  } else {
    const top = king ? -340 : -326
    const half = king ? 62 : 50
    shape(g, GOLD, () => {
      g.moveTo(-half, -256)
      g.lineTo(-half - 12, top + 16)
      g.lineTo(-half * 0.45, -290)
      g.lineTo(0, top)
      g.lineTo(half * 0.45, -290)
      g.lineTo(half + 12, top + 16)
      g.lineTo(half, -256)
      g.quadraticCurveTo(0, -274, -half, -256)
    })
    g.fillStyle = d.b
    for (const s of [-1, 0, 1]) pip(g, 'diamonds', s * half * 0.6, -276 - (s ? 0 : 6), 22)
    for (const [x, y] of [[-half - 12, top + 14], [0, top - 2], [half + 12, top + 14]]) {
      shape(g, '#fffaf0', () => { g.arc(x, y, 7, 0, 7) }, 3)
    }
  }

  // What the figure holds
  if (king) {
    shape(g, '#cfd6da', () => {
      g.moveTo(138, -84)
      g.lineTo(138, -318)
      g.lineTo(150, -344)
      g.lineTo(162, -318)
      g.lineTo(162, -84)
      g.closePath()
    })
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(150, -322)
    g.lineTo(150, -90)
    g.stroke()
    shape(g, GOLD, () => { g.roundRect(108, -92, 84, 16, 8) })
    shape(g, d.b, () => { g.rect(143, -76, 14, 60) })
  } else if (queen) {
    g.strokeStyle = '#2f6b45'
    g.lineWidth = 7
    g.beginPath()
    g.moveTo(150, -40)
    g.quadraticCurveTo(136, -130, 150, -196)
    g.stroke()
    shape(g, '#2f6b45', () => { g.ellipse(168, -124, 24, 10, -0.6, 0, 7) }, 3)
    for (let i = 0; i < 6; i++) {
      const t = i * Math.PI / 3
      shape(g, suit === 'hearts' || suit === 'diamonds' ? '#fffaf0' : '#d5545a', () => {
        g.ellipse(150 + Math.cos(t) * 21, -212 + Math.sin(t) * 21, 17, 13, t, 0, 7)
      }, 3)
    }
    shape(g, GOLD, () => { g.arc(150, -212, 11, 0, 7) }, 3)
  } else {
    shape(g, '#8a5a30', () => { g.rect(145, -300, 11, 310) }, 3)
    shape(g, '#cfd6da', () => {
      g.moveTo(150, -348)
      g.lineTo(164, -300)
      g.bezierCurveTo(196, -300, 198, -246, 166, -240)
      g.lineTo(136, -240)
      g.lineTo(112, -268)
      g.lineTo(136, -288)
      g.closePath()
    })
  }
  // Hand and cuff
  shape(g, d.a, () => { g.ellipse(164, -8, 46, 40, -0.3, 0, 7) })
  shape(g, GOLD, () => { g.roundRect(124, -46, 60, 16, 7) })
  shape(g, SKIN, () => { g.roundRect(128, -74, 48, 32, 13) })
  g.lineWidth = 2.5
  g.beginPath()
  for (const k of [140, 152, 164]) { g.moveTo(k, -72); g.lineTo(k, -56) }
  g.stroke()
}

export function drawBack (g) {
  g.fillStyle = PAPER
  g.fillRect(0, 0, CW, CH)
  g.save()
  g.beginPath()
  g.roundRect(30, 30, CW - 60, CH - 60, 20)
  g.fillStyle = '#6a1723'
  g.fill()
  g.clip()
  // Lattice with a small diamond in every field
  g.strokeStyle = '#d6a95a'
  g.lineWidth = 3
  const sx = 57, sy = 82
  g.beginPath()
  for (let i = -20; i <= 20; i++) {
    g.moveTo(M + i * sx - 800 * sx / sy, 440 - 800)
    g.lineTo(M + i * sx + 800 * sx / sy, 440 + 800)
    g.moveTo(M + i * sx + 800 * sx / sy, 440 - 800)
    g.lineTo(M + i * sx - 800 * sx / sy, 440 + 800)
  }
  g.stroke()
  for (let r = -12; r <= 12; r++) {
    for (let c = -6; c <= 6; c++) {
      const cx = M + (c + (r % 2 ? 0.5 : 0)) * sx, cy = 440 + r * sy / 2
      g.fillStyle = r % 2 ? '#d6a95a' : '#a5313c'
      pip(g, 'diamonds', cx + sx / 2, cy, r % 2 ? 22 : 40)
    }
  }
  g.restore()
  g.strokeStyle = '#f3e3bd'
  g.lineWidth = 6
  g.beginPath()
  g.roundRect(48, 48, CW - 96, CH - 96, 12)
  g.stroke()
  // Medallion
  g.save()
  g.translate(M, 440)
  for (const [rx, ry, fill] of [[158, 212, '#f3e3bd'], [150, 204, '#6a1723'], [138, 192, '#d6a95a'], [134, 188, '#4c0f19']]) {
    g.beginPath()
    g.ellipse(0, 0, rx, ry, 0, 0, 7)
    g.fillStyle = fill
    g.fill()
  }
  for (const turn of [0, 1]) {
    g.save()
    g.rotate(turn * Math.PI)
    g.fillStyle = '#f3e3bd'
    pip(g, 'spades', 0, -92, 104)
    g.fillStyle = '#d6a95a'
    pip(g, 'hearts', -76, 0, 58)
    g.restore()
  }
  g.fillStyle = '#d6a95a'
  pip(g, 'diamonds', 0, 0, 62)
  g.restore()
}
