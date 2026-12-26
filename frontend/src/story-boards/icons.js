// <ion-icon name="..."> for pages that may not load Ionicons from the web:
// the icons the boards use, drawn as outlines in Ionicons' 512 grid.

const line = d => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>`
const ring = (cx, cy, r) => line(`M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`)
const EYE = line('M60 256C105 175 175 128 256 128s151 47 196 128c-45 81-115 128-196 128S105 337 60 256Z') + ring(256, 256, 68)

const ICONS = {
  'add-outline': line('M256 112v288M400 256H112'),
  'backspace-outline': line('M200 112h200a40 40 0 0 1 40 40v208a40 40 0 0 1-40 40H200a40 40 0 0 1-30-14L72 274a27 27 0 0 1 0-36l98-112a40 40 0 0 1 30-14ZM240 200l112 112M352 200 240 312'),
  'book-outline': line('M256 160c16-64 98-96 192-96v320c-94 0-160 24-192 64-32-40-98-64-192-64V64c94 0 176 32 192 96ZM256 160v288'),
  'bulb-outline': line('M200 384c0-52-72-88-72-186a128 128 0 0 1 256 0c0 98-72 134-72 186ZM208 432h96M224 472h64M256 384V264M216 232l40 32 40-32'),
  'caret-down-outline': line('m112 192 144 136 144-136Z'),
  'checkmark-done-outline': line('M464 128 240 384l-80-80M144 384l-96-96M368 128 232 284'),
  close: line('M368 368 144 144M368 144 144 368'),
  'contract-outline': line('M304 416V304h112M432 432 304 304M208 96v112H96M80 80l128 128M416 208H304V96M432 80 304 208M96 304h112v112M80 432l128-128'),
  ellipse: '<circle cx="256" cy="256" r="208" fill="currentColor"/>',
  'expand-outline': line('M432 320v112H320M421 421 304 304M80 192V80h112M91 91l117 117M320 80h112v112M421 91 304 208M192 432H80V320M91 421l117-117'),
  'eye-off-outline': EYE + line('M432 448 80 64'),
  'eye-outline': EYE,
  'git-commit-outline': ring(256, 256, 96) + line('M160 256H48M464 256H352'),
  'grid-outline': line('M72 72h136v136H72ZM304 72h136v136H304ZM72 304h136v136H72ZM304 304h136v136H304Z'),
  'refresh-outline': line('M320 146c-17-8-40-14-64-14a164 164 0 1 0 164 164M256 58l80 80-80 80'),
  'remove-outline': line('M400 256H112'),
  'repeat-outline': line('m320 120 48 48-48 48M352 168H144a80 80 0 0 0-80 80v16M192 392l-48-48 48-48M160 344h208a80 80 0 0 0 80-80v-16'),
  'return-up-back-outline': line('M112 160 48 224l64 64M64 224h294a106 106 0 0 1 106 106v22'),
  'return-up-forward-outline': line('m400 160 64 64-64 64M448 224H154A106 106 0 0 0 48 330v22'),
  'time-outline': ring(256, 256, 192) + line('M256 128v144h96')
}

class BoardIcon extends HTMLElement {
  static observedAttributes = ['name']
  connectedCallback () { this.draw() }
  attributeChangedCallback () { this.draw() }
  // Vue sets a property when the element has one, else the attribute.
  get name () { return this.getAttribute('name') }
  set name (value) { this.setAttribute('name', value) }
  draw () {
    this.style.cssText = 'display:inline-block;width:1em;height:1em;flex-shrink:0;contain:strict'
    this.innerHTML = `<svg viewBox="0 0 512 512" width="100%" height="100%" style="display:block" aria-hidden="true">${ICONS[this.name] || ''}</svg>`
    if (this.name && !ICONS[this.name]) console.error(`Board icon missing: ${this.name}`)
  }
}

if (!customElements.get('ion-icon')) customElements.define('ion-icon', BoardIcon)
