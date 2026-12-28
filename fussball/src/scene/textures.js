// Surfaces of the attic and the suitcase, all painted in code.
import { canvas, random } from './util.js'

/** Wood with the grain along x; tiles in x. */
export function wood (w, h, { base = '#a9764a', dark = '#5a3419', light = '#d6a878', seed = 1, lines = 240, strength = 1 } = {}) {
  const [c, g] = canvas(w, h)
  const rnd = random(seed)
  g.fillStyle = base
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < lines; i++) {
    const y = rnd() * h, amp = 2 + rnd() * h * 0.03, phase = rnd() * 6.28, waves = 1 + Math.floor(rnd() * 3)
    g.strokeStyle = rnd() < 0.55 ? dark : light
    g.globalAlpha = (0.04 + rnd() * 0.18) * strength
    g.lineWidth = 0.6 + rnd() * rnd() * h * 0.022
    g.beginPath()
    for (let x = 0; x <= w; x += w / 48) {
      const yy = y + Math.sin(x / w * Math.PI * 2 * waves + phase) * amp
      x ? g.lineTo(x, yy) : g.moveTo(x, yy)
    }
    g.stroke()
  }
  g.globalAlpha = 1
  return c
}

/** Old floorboards, the length along x. */
export function planks ({ size = 1024, rows = 7, base = '#b98d5f', dark = '#5b3a20', light = '#e3bd8c', gap = '#3a2413', seed = 3, worn = 0.25 } = {}) {
  const [c, g] = canvas(size, size)
  const rnd = random(seed), h = size / rows
  const board = wood(size, 128, { base, dark, light, seed, lines: 120 })
  g.fillStyle = gap
  g.fillRect(0, 0, size, size)
  for (let r = 0; r < rows; r++) {
    const cut = rnd() * size
    for (const [x0, x1] of [[cut - size, cut], [cut, cut + size]]) {
      g.save()
      g.beginPath(); g.rect(x0 + 1.5, r * h + 1.5, size - 3, h - 3); g.clip()
      g.drawImage(board, 0, rnd() * 40, size, 88, x0, r * h, size, h)
      g.globalAlpha = rnd() * worn
      g.fillStyle = rnd() < 0.5 ? dark : '#f3dcb8'
      g.fillRect(x0, r * h, size, h)
      g.globalAlpha = 0.75
      g.fillStyle = '#3b2a1c'
      for (const nx of [14, size - 14]) for (const ny of [0.25, 0.75]) { g.beginPath(); g.arc(x0 + nx, (r + ny) * h, 2.6, 0, 7); g.fill() }
      g.restore()
    }
  }
  return c
}

export function noise (size, seed = 3, low = 90, high = 165) {
  const [c, g] = canvas(size, size)
  const rnd = random(seed), img = g.createImageData(size, size)
  for (let i = 0; i < img.data.length; i += 4) {
    img.data[i] = img.data[i + 1] = img.data[i + 2] = low + rnd() * (high - low)
    img.data[i + 3] = 255
  }
  g.putImageData(img, 0, 0)
  return c
}

export function leather (color = '#a05a2c', seed = 5) {
  const [c, g] = canvas(512, 512)
  const rnd = random(seed)
  g.fillStyle = color
  g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 90; i++) {
    const x = rnd() * 512, y = rnd() * 512, r = 30 + rnd() * 90
    const s = g.createRadialGradient(x, y, 0, x, y, r)
    s.addColorStop(0, rnd() < 0.5 ? 'rgba(60,25,8,.14)' : 'rgba(255,205,150,.11)'); s.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = s
    g.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  for (let i = 0; i < 9000; i++) {
    g.strokeStyle = rnd() < 0.6 ? 'rgba(50,20,8,.16)' : 'rgba(255,215,170,.1)'
    g.beginPath(); g.arc(rnd() * 512, rnd() * 512, 1.5 + rnd() * 3, rnd() * 6, rnd() * 6 + 2); g.stroke()
  }
  return c
}

/** Lining of the suitcase: ticking stripes on cotton. */
export function lining () {
  const [c, g] = canvas(512, 512)
  const rnd = random(8)
  g.fillStyle = '#efe0c2'
  g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 4; i++) {
    const x = i * 128
    g.fillStyle = '#5f86a3'; g.fillRect(x + 20, 0, 34, 512)
    g.fillStyle = '#b8543f'; g.fillRect(x + 84, 0, 7, 512); g.fillRect(x + 98, 0, 7, 512)
  }
  for (let i = 0; i < 512; i += 2) {
    g.fillStyle = `rgba(70,50,30,${rnd() * 0.1})`; g.fillRect(i, 0, 1, 512)
    g.fillStyle = `rgba(255,250,235,${rnd() * 0.14})`; g.fillRect(0, i, 512, 1)
  }
  return c
}

/** Summer day outside: sky, clouds, tree tops and roofs. */
export function day () {
  const [c, g] = canvas(768, 768)
  const rnd = random(14)
  const sky = g.createLinearGradient(0, 0, 0, 768)
  sky.addColorStop(0, '#7fb8e6'); sky.addColorStop(0.7, '#d3e9f2'); sky.addColorStop(1, '#f6efd9')
  g.fillStyle = sky
  g.fillRect(0, 0, 768, 768)
  const puff = (x, y, r, col) => { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, col); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(x - r, y - r, 2 * r, 2 * r) }
  for (const [cx, cy] of [[180, 170], [560, 260], [420, 90]]) for (let i = 0; i < 26; i++) puff(cx + (rnd() - 0.5) * 230, cy + (rnd() - 0.5) * 50, 25 + rnd() * 38, 'rgba(255,255,255,.55)')
  for (const [x, y, w, h, col] of [[40, 560, 210, 90, '#b9604a'], [300, 590, 170, 70, '#c98a5c'], [540, 545, 220, 100, '#a9513f']]) {
    g.fillStyle = '#eadcc3'; g.fillRect(x + 14, y + h - 4, w - 28, 200)
    g.fillStyle = col; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w * 0.2, y); g.lineTo(x + w * 0.8, y); g.lineTo(x + w, y + h); g.fill()
    g.fillStyle = '#7f3a2c'; g.fillRect(x + w * 0.62, y - 26, 20, 40)
  }
  const greens = ['#5d8f45', '#7cab53', '#4a7a3c', '#96bd63']
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * 768, top = 640 + Math.sin(x / 70) * 34 + Math.sin(x / 23) * 12
    g.fillStyle = greens[Math.floor(rnd() * 4)]
    g.beginPath(); g.arc(x, top + rnd() * 160, 6 + rnd() * 13, 0, 7); g.fill()
  }
  return c
}

/** What the sun throws through the skylight: panes and a few leaves. */
export function sunPattern (bars = 0.34) {
  const [c, g] = canvas(1024, 1024)
  g.fillStyle = '#000'
  g.fillRect(0, 0, 1024, 1024)
  g.filter = 'blur(7px)'
  g.fillStyle = '#fff'
  g.fillRect(150, 185, 724, 654)
  g.fillStyle = `rgba(0,0,0,${1 - bars})`
  for (const x of [391, 633]) g.fillRect(x - 11, 170, 22, 684)
  g.fillRect(130, 501, 764, 22)
  const rnd = random(41)
  g.filter = 'blur(11px)'
  g.fillStyle = 'rgba(0,0,0,.3)'
  for (let k = 0; k < 3; k++) { // a branch reaching over one corner
    let x = 890, y = 170 + k * 70, a = 2.7 - k * 0.12
    for (let i = 0; i < 24; i++) {
      x += Math.cos(a) * 15; y += Math.sin(a) * 15; a += (rnd() - 0.5) * 0.3
      for (const s of [-1, 1]) { g.save(); g.translate(x, y); g.rotate(a + s * (0.7 + rnd() * 0.5)); g.beginPath(); g.ellipse(20, 0, 19, 8, 0, 0, 7); g.fill(); g.restore() }
    }
  }
  g.filter = 'none'
  return c
}

/** Soft round patch, for shadows on the simplest level and for dust. */
export function blob () {
  const [c, g] = canvas(64, 64)
  const s = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  s.addColorStop(0, 'rgba(255,255,255,.8)'); s.addColorStop(0.5, 'rgba(255,255,255,.5)'); s.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = s
  g.fillRect(0, 0, 64, 64)
  return c
}

const paper = (g, w, h, color, seed) => {
  const rnd = random(seed)
  g.fillStyle = color
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < w * h / 60; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(120,80,30,.05)' : 'rgba(255,255,255,.07)'; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, 1) }
}

/** The maker's label inside the lid. */
export function brandLabel () {
  const [c, g] = canvas(1024, 512)
  paper(g, 1024, 512, '#f6e9c9', 3)
  g.fillStyle = '#c23f2d'; g.fillRect(26, 26, 972, 460)
  g.fillStyle = '#f6e9c9'; g.fillRect(40, 40, 944, 432)
  g.fillStyle = '#234f79'; g.fillRect(52, 52, 920, 408)
  g.save(); g.translate(512, 330); g.globalAlpha = 0.16; g.fillStyle = '#f6e9c9'
  for (let i = 0; i < 24; i++) { g.rotate(Math.PI / 12); g.beginPath(); g.moveTo(0, 0); g.lineTo(900, -55); g.lineTo(900, 55); g.fill() }
  g.restore()
  g.save(); g.beginPath(); g.rect(52, 52, 920, 408); g.clip()
  g.restore()
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'
  g.font = '700 178px "Oleo Script"'
  g.fillStyle = '#16324f'; g.fillText('Aufgezogen!', 519, 279)
  g.fillStyle = '#f8edcf'; g.fillText('Aufgezogen!', 512, 270)
  g.fillStyle = '#efb743'; g.fillRect(190, 318, 644, 6)
  g.font = '600 50px Cabin'
  g.fillText('Blechfußball für vier', 512, 392)
  return c
}

/** Faces of the wooden score blocks. */
export function blockFace (text, color) {
  const [c, g] = canvas(256, 256)
  g.drawImage(wood(256, 256, { base: '#e2bd86', dark: '#a87840', light: '#f7deb2', seed: 30 + String(text).charCodeAt(0), lines: 90 }), 0, 0)
  g.strokeStyle = color; g.lineWidth = 12
  g.strokeRect(24, 24, 208, 208)
  g.fillStyle = color
  if (text === '*') {
    g.translate(128, 132); g.beginPath()
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 30 : 72, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r) }
    g.fill()
  } else {
    g.font = '400 172px "Alfa Slab One"'
    g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(text, 128, 141)
  }
  return c
}

export function postcard (kind) {
  const [c, g] = canvas(384, 256)
  paper(g, 384, 256, '#f7efdc', kind + 4)
  g.save(); g.beginPath(); g.rect(14, 14, 356, 228); g.clip()
  if (kind === 0) { // sea with a lighthouse
    g.fillStyle = '#9fcbdc'; g.fillRect(0, 0, 384, 150)
    g.fillStyle = '#f3c86d'; g.beginPath(); g.arc(80, 70, 26, 0, 7); g.fill()
    g.fillStyle = '#3f7f97'; g.fillRect(0, 140, 384, 120)
    g.fillStyle = '#d9b98a'; g.beginPath(); g.ellipse(290, 200, 130, 60, 0, 0, 7); g.fill()
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#f7efdc' : '#c04b38'; g.fillRect(272 + i, 60 + i * 20, 36 - i * 2 + 4, 20) }
    g.fillStyle = '#3b3b45'; g.fillRect(270, 44, 40, 16)
  } else { // mountains
    g.fillStyle = '#f0d9a8'; g.fillRect(0, 0, 384, 256)
    for (const [x, y, s, col] of [[120, 70, 170, '#7d93a8'], [270, 50, 190, '#5f7990'], [190, 130, 220, '#5b8152']]) { g.fillStyle = col; g.beginPath(); g.moveTo(x - s, 256); g.lineTo(x, y); g.lineTo(x + s, 256); g.fill() }
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(242, 80); g.lineTo(270, 50); g.lineTo(300, 82); g.lineTo(284, 74); g.lineTo(270, 88); g.lineTo(256, 74); g.fill()
  }
  g.restore()
  return c
}
