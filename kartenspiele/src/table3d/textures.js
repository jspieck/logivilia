// Procedural surfaces (all painted in code, no image files).
import { canvas, random } from './util.js'
import { pip } from './cardFaces.js'

/** Wood with the grain running along x. */
export function wood (w, h, { base = '#5b3320', dark = '#2c150c', light = '#8a5636', seed = 1, lines = 260 } = {}) {
  const [c, g] = canvas(w, h)
  const rnd = random(seed)
  g.fillStyle = base
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < lines; i++) {
    const y = rnd() * h
    const amp = 2 + rnd() * h * 0.03
    const phase = rnd() * 6.28
    const waves = 1 + Math.floor(rnd() * 3) // whole waves, so the texture tiles in x
    g.strokeStyle = rnd() < 0.62 ? dark : light
    g.globalAlpha = 0.05 + rnd() * 0.22
    g.lineWidth = 0.6 + rnd() * rnd() * h * 0.022
    g.beginPath()
    for (let x = 0; x <= w; x += w / 48) {
      const yy = y + Math.sin(x / w * Math.PI * 2 * waves + phase) * amp
      x ? g.lineTo(x, yy) : g.moveTo(x, yy)
    }
    g.stroke()
  }
  g.globalAlpha = 0.25
  g.fillStyle = dark
  for (let i = 0; i < w * h / 900; i++) g.fillRect(rnd() * w, rnd() * h, 3 + rnd() * 14, 0.8)
  g.globalAlpha = 1
  return c
}

/** Cloth of the table: fibres, a woven ornament ring and the four suits. */
export function cloth (size) {
  const [c, g] = canvas(size, size)
  const rnd = random(7)
  const grad = g.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size * 0.52)
  grad.addColorStop(0, '#1f4a41')
  grad.addColorStop(1, '#14342e')
  g.fillStyle = grad
  g.fillRect(0, 0, size, size)
  g.lineWidth = size / 1500
  for (let i = 0; i < size * 16; i++) {
    const x = rnd() * size, y = rnd() * size, a = rnd() * 6.28, l = size * (0.002 + rnd() * 0.005)
    g.strokeStyle = rnd() < 0.5 ? 'rgba(150,205,180,.10)' : 'rgba(4,24,18,.16)'
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
    g.stroke()
  }
  g.translate(size / 2, size / 2)
  g.scale(size / 1000, size / 1000)
  g.strokeStyle = g.fillStyle = 'rgba(196,164,104,.6)'
  for (const [r, w] of [[446, 4], [432, 1.6], [262, 2.4], [252, 1.2]]) {
    g.lineWidth = w
    g.beginPath()
    g.arc(0, 0, r, 0, 7)
    g.stroke()
  }
  for (let i = 0; i < 72; i++) {
    g.save()
    g.rotate(i * Math.PI / 36)
    pip(g, 'diamonds', 0, -418, i % 2 ? 9 : 17)
    g.restore()
  }
  // Star between the seats
  g.lineWidth = 1.8
  for (let i = 0; i < 4; i++) {
    g.save()
    g.rotate(Math.PI / 4 + i * Math.PI / 2)
    g.beginPath()
    g.moveTo(-26, -268)
    g.quadraticCurveTo(-8, -330, 0, -392)
    g.quadraticCurveTo(8, -330, 26, -268)
    g.stroke()
    pip(g, ['spades', 'hearts', 'clubs', 'diamonds'][i], 0, -292, 34)
    g.restore()
  }
  return c
}

export function noise (size, seed = 3, low = 90, high = 165) {
  const [c, g] = canvas(size, size)
  const rnd = random(seed)
  const img = g.createImageData(size, size)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = low + rnd() * (high - low)
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v
    img.data[i + 3] = 255
  }
  g.putImageData(img, 0, 0)
  return c
}

export function parquet (size = 1024) {
  const [c, g] = canvas(size, size)
  const rnd = random(11)
  const plank = wood(512, 64, { base: '#7a4c2c', dark: '#3d2213', light: '#a9713f', seed: 5, lines: 70 })
  const n = 8, w = size / n, l = w * 3
  g.fillStyle = '#2a170d'
  g.fillRect(0, 0, size, size)
  // Herringbone: every step moves one plank width right and down.
  for (let i = -n; i < n * 2; i++) {
    for (let j = -n; j < n * 2; j++) {
      const k = ((i - j) % 6 + 6) % 6
      if (k !== 0 && k !== 3) continue
      g.save()
      g.translate(i * w, j * w)
      if (k === 3) { g.translate(w, 0); g.rotate(Math.PI / 2) }
      g.globalAlpha = 1
      g.drawImage(plank, rnd() * 100, 0, 400, 64, 1, 1, l - 2, w - 2)
      g.globalAlpha = rnd() * 0.32
      g.fillStyle = rnd() < 0.6 ? '#1d0f07' : '#c98d52'
      g.fillRect(1, 1, l - 2, w - 2)
      g.restore()
    }
  }
  return c
}

export function rug () {
  const [c, g] = canvas(1024, 768)
  const rnd = random(21)
  g.fillStyle = '#4a1d22'
  g.fillRect(0, 0, 1024, 768)
  const frame = (m, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.strokeRect(m, m, 1024 - 2 * m, 768 - 2 * m) }
  frame(22, 20, '#a88a5a')
  frame(74, 72, '#20324a')
  frame(118, 8, '#a88a5a')
  g.fillStyle = '#a88a5a'
  for (let x = 74; x <= 950; x += 54.75) { pip(g, 'diamonds', x, 74, 40); pip(g, 'diamonds', x, 694, 40) }
  for (let y = 126; y < 690; y += 51.6) { pip(g, 'diamonds', 74, y, 40); pip(g, 'diamonds', 950, y, 40) }
  for (let y = 180; y < 620; y += 58) {
    for (let x = 180; x < 870; x += 58) {
      g.fillStyle = (x + y) / 58 % 2 < 1 ? '#8b3338' : '#c08d56'
      pip(g, 'clubs', x, y, 24)
    }
  }
  for (let i = 0; i < 26000; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.13)' : 'rgba(255,230,190,.07)'
    g.fillRect(rnd() * 1024, rnd() * 768, 1.4, 6)
  }
  return c
}

/** Winter night behind the glass door. */
export function night () {
  const [c, g] = canvas(512, 768)
  const rnd = random(33)
  const sky = g.createLinearGradient(0, 0, 0, 768)
  sky.addColorStop(0, '#0b1733')
  sky.addColorStop(0.55, '#24406f')
  sky.addColorStop(0.74, '#5f7fae')
  g.fillStyle = sky
  g.fillRect(0, 0, 512, 768)
  g.fillStyle = '#c4d6ee'
  g.beginPath()
  g.moveTo(0, 610)
  g.bezierCurveTo(160, 570, 330, 640, 512, 590)
  g.lineTo(512, 768)
  g.lineTo(0, 768)
  g.fill()
  for (let i = 0; i < 16; i++) {
    const x = rnd() * 512, h = 130 + rnd() * 230, y = 600 + rnd() * 20
    g.fillStyle = `rgba(14,26,44,${0.6 + rnd() * 0.4})`
    g.beginPath()
    g.moveTo(x, y - h)
    g.lineTo(x + h * 0.2, y)
    g.lineTo(x - h * 0.2, y)
    g.fill()
  }
  g.fillStyle = '#ffd58a'
  for (let i = 0; i < 9; i++) g.fillRect(30 + rnd() * 450, 520 + rnd() * 70, 9, 12)
  g.fillStyle = 'rgba(255,255,255,.85)'
  for (let i = 0; i < 240; i++) { g.beginPath(); g.arc(rnd() * 512, rnd() * 768, 1 + rnd() * 2.6, 0, 7); g.fill() }
  return c
}

/** Flames on black, for additive drawing. */
export function flames () {
  const [c, g] = canvas(256, 256)
  const rnd = random(17)
  g.fillStyle = '#000'
  g.fillRect(0, 0, 256, 256)
  g.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 13; i++) {
    const x = 50 + i * 13, tall = (1 - Math.abs(i - 6) / 9) * (110 + rnd() * 110)
    const lean = (rnd() - 0.5) * 34
    // A tongue is a string of soft dots that get smaller and redder upwards.
    for (let k = 0; k <= 26; k++) {
      const t = k / 26, r = (1 - t) ** 0.7 * 17 + 2
      const px = x + lean * t * t + Math.sin(t * 7 + i) * 6 * t, py = 246 - t * tall
      const spot = g.createRadialGradient(px, py, 0, px, py, r)
      const a = 0.32 * (1 - t * 0.6)
      spot.addColorStop(0, `rgba(255,${Math.round(150 - t * 70)},${Math.round(50 - t * 40)},${a})`)
      spot.addColorStop(1, 'rgba(120,20,0,0)')
      g.fillStyle = spot
      g.fillRect(px - r, py - r, 2 * r, 2 * r)
    }
  }
  return c
}

export function brick () {
  const [c, g] = canvas(256, 256)
  const rnd = random(9)
  g.fillStyle = '#1a1210'
  g.fillRect(0, 0, 256, 256)
  for (let r = 0; r < 8; r++) {
    for (let k = -1; k < 5; k++) {
      g.fillStyle = `hsl(${12 + rnd() * 10} ${32 + rnd() * 16}% ${17 + rnd() * 11}%)`
      g.fillRect(k * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28)
    }
  }
  return c
}

/** Soft dark patch under a card, for the level without real shadows. */
export function blob () {
  const [c, g] = canvas(64, 80)
  const img = g.createImageData(64, 80)
  const soft = d => { const x = Math.min(1, Math.max(0, d / 16)); return x * x * (3 - 2 * x) }
  for (let y = 0; y < 80; y++) {
    for (let x = 0; x < 64; x++) {
      img.data[(y * 64 + x) * 4 + 3] = 190 * soft(Math.min(x, 63 - x)) * soft(Math.min(y, 79 - y))
    }
  }
  g.putImageData(img, 0, 0)
  return c
}
