export { FIGURES } from '../scene/figures.js'
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)

/** The special fields: name, and in one sentence what it does. The order is that of the help. */
export const FIELDS = {
  bank: ['Bande', 'Die Kugel prallt ab. Schräge Ecken lenken sie um die Kurve.'],
  sand: ['Sand', 'Bremst die Kugel stark. Von hier brauchst du Kraft.'],
  ramp: ['Rampe', 'Die kleinen Pfeile zeigen bergauf. Mit Schwung hebt die Kugel oben ab.'],
  water: ['Wasser', 'Die Kugel kommt zurück an ihren alten Platz, und das kostet einen Strafschlag.'],
  windmill: ['Windmühle', 'Die Flügel schlagen die Kugel weg. Lass im richtigen Moment los.'],
  bumper: ['Pilz', 'Stößt die Kugel kräftig ab.'],
  boost: ['Schub', 'Beschleunigt die Kugel in Pfeilrichtung.'],
  ice: ['Eis', 'Hier rollt die Kugel fast ohne zu bremsen.'],
  oneway: ['Klappe', 'Geht nur in Pfeilrichtung auf, zurück kommt niemand.'],
  jump: ['Sprungfeder', 'Wirft die Kugel in die Luft. Schnelle Kugeln fliegen weiter.'],
  disc: ['Drehscheibe', 'Dreht die Kugel mit und trägt sie nach außen.'],
  teleport: ['Spirale', 'Die Kugel kommt aus der Spirale mit derselben Farbe wieder heraus.'],
  belt: ['Förderband', 'Trägt die Kugel in Pfeilrichtung.'],
  switch: ['Knopf', 'Wer darüberrollt, öffnet das Tor, aber nur für sich selbst.'],
  slider: ['Lok', 'Fährt hin und her und schiebt Kugeln beiseite.'],
  loop: ['Looping', 'Braucht viel Schwung. Zu langsame Kugeln fallen herunter.'],
  magnet: ['Magnet', 'Zieht jede Kugel im gestrichelten Kreis an.']
}

/** Fields of a course, in the order of FIELDS. */
export function fieldsOf (c) {
  const has = new Set(c.parts.map(p => p.type)), map = c.map.join('')
  if (has.has('corner')) has.add('bank')
  if (map.includes('s')) has.add('sand')
  if (map.includes('w')) has.add('water')
  if (map.includes('i')) has.add('ice')
  if (c.land.some(l => l.type === 'ramp')) has.add('ramp')
  return Object.keys(FIELDS).filter(k => has.has(k))
}

export function verdict (strokes, par) {
  if (strokes === 1) return 'Ein Ass! Mit einem Schlag drin.'
  const d = strokes - par
  if (d <= -2) return `Großartig, ${-d} unter Par!`
  if (d === -1) return 'Eins unter Par!'
  if (d === 0) return 'Genau Par.'
  return d === 1 ? 'Eins über Par.' : `${d} über Par.`
}
export const plural = n => (n === 1 ? '1 Schlag' : `${n} Schläge`)
