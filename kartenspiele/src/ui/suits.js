// Suit symbols and icons as inline SVG for the flat parts of the page.
const SUIT = {
  spades: 'M50 4C57 27 96 44 96 67c0 23-29 27-41 11 1 9 5 15 12 20H33c7-5 11-11 12-20C33 94 4 90 4 67 4 44 43 27 50 4Z',
  hearts: 'M50 97C41 74 3 56 3 31 3 4 38-2 50 24 62-2 97 4 97 31c0 25-38 43-47 66Z',
  diamonds: 'M50 2q14 30 38 48-24 18-38 48-14-30-38-48 24-18 38-48Z',
  clubs: 'M50 4a22 22 0 0 1 17 36 22 22 0 1 1-12 37c1 10 5 16 12 21H33c7-5 11-11 12-21a22 22 0 1 1-12-37A22 22 0 0 1 50 4Z'
}
export const suitSvg = suit => `<svg class="suit suit-${suit}" viewBox="0 0 100 100" aria-hidden="true"><path d="${SUIT[suit]}"/></svg>`

const ICON = {
  auto: '<path d="M8 5.5v13l10.500-6.500z"/>',
  new: '<rect x="8.500" y="4" width="9" height="13" rx="1.500" transform="rotate(12 13 10.500)"/><path d="M7.200 7.300 4.500 8.200a1.500 1.500 0 0 0-1 1.900l3 8.900a1.500 1.500 0 0 0 1.900 1l4.300-1.400"/>',
  history: '<path d="M4 6h2M4 12h2M4 18h2M9.500 6H20M9.500 12H20M9.500 18H20"/>',
  settings: '<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="8.500" cy="17" r="2.500"/>',
  call: '<path d="M12 3.500 21 19.500H3zM12 10v4.500M12 17v.200"/>',
  chat: '<path d="M4 5.500h16v10.500h-8.500l-4 3.500v-3.500H4z"/>',
  send: '<path d="M4 12 20 4.500 15.500 20l-3.500-6.500zM12 13.500 20 4.500"/>',
  exit: '<path d="M13 4H5.500v16H13M10 12h10M16.500 8.500 20 12l-3.500 3.500"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  prev: '<path d="m14.500 5.500-6.500 6.500 6.500 6.500"/>',
  next: '<path d="m9.500 5.500 6.500 6.500-6.500 6.500"/>'
}
export const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICON[name]}</svg>`
