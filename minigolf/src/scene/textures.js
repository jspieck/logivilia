// Surfaces of the garden table and the courses, all painted in code.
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

/** Soft round patch, for shadows on the simplest level and for dust. */
export function blob () {
  const [c, g] = canvas(64, 64)
  const s = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  s.addColorStop(0, 'rgba(255,255,255,.8)'); s.addColorStop(0.5, 'rgba(255,255,255,.5)'); s.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = s
  g.fillRect(0, 0, 64, 64)
  return c
}

const fleck = (g, w, h, rnd, n, colours, long = 9) => {
  for (let i = 0; i < n; i++) {
    g.strokeStyle = colours[i % colours.length]
    const x = rnd() * w, y = rnd() * h, a = rnd() * 6.3, l = 3 + rnd() * long
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke()
  }
}

export const FELT = {
  moos: ['#6ea84f', '#649c47'], tanne: ['#3f8f68', '#38835e'], blau: ['#4f8fae', '#4785a3'], rost: ['#c9714a', '#bf6741'], pflaume: ['#9a6a96', '#906089']
}

/** Felt for one course, mown in stripes; draw(g, k) sews on top, k pixels to a unit. */
export function felt (w, h, size, [one, two], draw) {
  const k = size / Math.max(w, h), [c, g] = canvas(Math.round(w * k), Math.round(h * k)), rnd = random(12)
  for (let x = 0, i = 0; x < w; x += 8, i++) { g.fillStyle = i % 2 ? one : two; g.fillRect(x * k, 0, 8 * k + 1, c.height) }
  fleck(g, c.width, c.height, rnd, size * 24, ['rgba(20,40,20,.11)', 'rgba(255,248,210,.1)'])
  draw?.(g, k)
  return c
}

export function sand () {
  const [c, g] = canvas(512, 512), rnd = random(31)
  g.fillStyle = '#e6c88f'
  g.fillRect(0, 0, 512, 512)
  g.lineWidth = 7 // drawn with a little rake
  for (let y = 16; y < 512; y += 32) {
    for (const [o, s] of [[0, 'rgba(150,105,50,.22)'], [8, 'rgba(255,244,210,.35)']]) {
      g.strokeStyle = s
      g.beginPath()
      for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + o + Math.sin(x / 512 * Math.PI * 4) * 7)
      g.stroke()
    }
  }
  for (let i = 0; i < 15000; i++) { g.fillStyle = ['rgba(120,80,40,.28)', 'rgba(255,250,230,.4)', 'rgba(200,150,90,.4)'][i % 3]; g.fillRect(rnd() * 512, rnd() * 512, 1.6, 1.6) }
  return c
}

export function ice () {
  const [c, g] = canvas(512, 512), rnd = random(37)
  g.fillStyle = '#cfe8f2'
  g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 26; i++) {
    const x = rnd() * 512, y = rnd() * 512, r = 40 + rnd() * 90, s = g.createRadialGradient(x, y, 0, x, y, r)
    s.addColorStop(0, i % 2 ? 'rgba(255,255,255,.4)' : 'rgba(140,195,220,.3)'); s.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = s; g.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  for (let i = 0; i < 34; i++) { // marks of skates
    g.strokeStyle = i % 3 ? 'rgba(255,255,255,.75)' : 'rgba(110,165,195,.5)'
    g.lineWidth = 1 + rnd()
    g.beginPath(); g.arc(rnd() * 512, rnd() * 512, 50 + rnd() * 200, rnd() * 6, rnd() * 6 + 0.7); g.stroke()
  }
  return c
}

/** Painted water: light nets on enamel blue. */
export function water () {
  const S = 256, [c, g] = canvas(S, S), rnd = random(43), img = g.createImageData(S, S)
  const p = Array.from({ length: 26 }, () => [rnd() * S, rnd() * S])
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let a = 1e9, b = 1e9
    for (const [px, py] of p) {
      const dx = Math.min(Math.abs(x - px), S - Math.abs(x - px)), dy = Math.min(Math.abs(y - py), S - Math.abs(y - py)), d = Math.sqrt(dx * dx + dy * dy)
      if (d < a) { b = a; a = d } else if (d < b) b = d
    }
    const k = Math.max(0, 1 - (b - a) / 9) ** 1.6
    img.data.set([40 + 175 * k, 132 + 105 * k, 176 + 70 * k, 255], (y * S + x) * 4)
  }
  g.putImageData(img, 0, 0)
  return c
}

/** Sun through the crown of the apple tree. */
export function leafShade (dark = 0.5) {
  const [c, g] = canvas(1024, 1024), rnd = random(52)
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 1024, 1024)
  const leaf = (x, y, s, a, k) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgba(0,0,0,${k})`; g.beginPath(); g.ellipse(0, 0, s, s * 0.45, 0, 0, 7); g.fill(); g.restore() }
  for (const [blur, n, s] of [[11, 80, 40], [6, 130, 26]]) {
    g.filter = `blur(${blur}px)`
    for (let i = 0; i < n; i++) {
      // Branches reach in from two corners; the middle stays sunny
      const from = i % 3 ? [70, 120] : [960, 900], far = rnd() ** 1.15 * 620, a = rnd() * 6.3
      leaf(from[0] + Math.cos(a) * far, from[1] + Math.sin(a) * far * 0.75, s * (0.6 + rnd()), rnd() * 6, dark)
    }
  }
  g.filter = 'none'
  return c
}

export function sky () {
  const [c, g] = canvas(1024, 512), rnd = random(14), s = g.createLinearGradient(0, 0, 0, 512)
  s.addColorStop(0, '#7dbbe8'); s.addColorStop(0.75, '#cfe8f3'); s.addColorStop(1, '#f5efd8')
  g.fillStyle = s
  g.fillRect(0, 0, 1024, 512)
  for (const [cx, cy] of [[220, 200], [640, 130], [880, 270]]) for (let i = 0; i < 34; i++) {
    const x = cx + (rnd() - 0.5) * 260, y = cy + (rnd() - 0.5) * 50, r = 22 + rnd() * 40, q = g.createRadialGradient(x, y, 0, x, y, r)
    q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  return c
}

/** The enamel sign behind the course. */
export function sign () {
  const [c, g] = canvas(1024, 384)
  g.fillStyle = '#f6ecd2'; g.fillRect(0, 0, 1024, 384)
  g.fillStyle = '#2c6b58'; g.fillRect(22, 22, 980, 340)
  g.strokeStyle = '#f6ecd2'; g.lineWidth = 5; g.strokeRect(38, 38, 948, 308)
  g.textAlign = 'center'
  g.font = '700 178px "Oleo Script"'
  g.fillStyle = '#173d32'; g.fillText('Eingelocht!', 518, 222)
  g.fillStyle = '#f8edcf'; g.fillText('Eingelocht!', 512, 214)
  g.font = '600 48px Cabin'
  g.fillStyle = '#f0c04a'; g.fillText('Minigolf auf dem Gartentisch', 512, 304)
  return c
}

export function spiral (one, two = '#f8efdb', arms = 2) {
  const S = 256, [c, g] = canvas(S, S), img = g.createImageData(S, S)
  const hex = v => [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)), a = hex(one), b = hex(two)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (x - 127.5) / 128, dy = (y - 127.5) / 128, r = Math.sqrt(dx * dx + dy * dy), v = Math.sin(Math.atan2(dy, dx) * arms + r * 13)
    const k = Math.min(1, Math.max(0, v * 6 + 0.5))
    img.data.set([0, 1, 2].map(i => a[i] * k + b[i] * (1 - k)).concat(255), (y * S + x) * 4)
  }
  g.putImageData(img, 0, 0)
  return c
}

export function chevrons (ground, mark) {
  const [c, g] = canvas(128, 128)
  g.fillStyle = ground; g.fillRect(0, 0, 128, 128)
  g.fillStyle = mark
  g.beginPath(); g.moveTo(18, 12); g.lineTo(62, 12); g.lineTo(110, 64); g.lineTo(62, 116); g.lineTo(18, 116); g.lineTo(66, 64); g.fill()
  return c
}
export function ribs () {
  const [c, g] = canvas(128, 128)
  g.fillStyle = '#4a4540'; g.fillRect(0, 0, 128, 128)
  g.fillStyle = '#322e2a'; for (let x = 0; x < 128; x += 32) g.fillRect(x, 0, 11, 128)
  g.fillStyle = '#6b645b'; for (let x = 0; x < 128; x += 32) g.fillRect(x + 11, 0, 4, 128)
  g.fillStyle = '#efc14c'; g.beginPath(); g.moveTo(30, 40); g.lineTo(52, 40); g.lineTo(90, 64); g.lineTo(52, 88); g.lineTo(30, 88); g.lineTo(66, 64); g.fill()
  return c
}
