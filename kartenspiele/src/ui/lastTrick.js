// The last trick once more, with the real card faces, laid out as it lay on
// the table. A click anywhere puts it away.
import './lastTrick.css'
import { CW, CH, drawFace } from '../table3d/cardFaces.js'

const SIDES = ['du', 'links', 'oben', 'rechts']

export class LastTrick {
  constructor (root) {
    root.insertAdjacentHTML('beforeend', '<button type="button" class="last-trick" hidden></button>')
    this.el = root.querySelector('.last-trick')
    this.el.onclick = () => this.hide()
    this.el.addEventListener('keydown', e => { if (e.key === 'Escape') this.hide() })
  }

  get open () { return !this.el.hidden }
  hide () { this.el.hidden = true }

  /** cards: [{ seat, suit, rank }] in the order they were played; places: the side of each seat; describe(card): its name. */
  show ({ cards, winner }, { names, places, style, describe }) {
    this.el.innerHTML = `<span class="last-title">Letzter Stich<small>Schließen</small></span><span class="last-cards">${cards.map((c, i) => `
      <span class="last-card at-${SIDES[places[c.seat]]} ${c.seat === winner ? 'is-won' : ''}">
        <canvas role="img" aria-label="${describe(c)}"></canvas>
        <span>${names[c.seat]}<small>${c.seat === winner ? 'Stich' : i ? '' : 'ausgespielt'}</small></span>
      </span>`).join('')}</span>`
    const scale = 0.17 * Math.min(2, devicePixelRatio || 1) * 1.4
    this.el.querySelectorAll('canvas').forEach((canvas, i) => {
      canvas.width = Math.round(CW * scale)
      canvas.height = Math.round(CH * scale)
      const g = canvas.getContext('2d')
      g.scale(scale, scale)
      drawFace(g, cards[i].suit, cards[i].rank, style)
    })
    this.el.hidden = false
    this.el.focus()
  }
}
