// Where the parts of the suitcase are. Shared by the live suitcase and by the
// attic, which only needs its shadow. The lid is always at the back (-z): over
// the long side on wide screens, over the short side on upright ones.
import { FIELD } from '../core/sim.js'

export const TOP = 7 // height of the felt above the chest
export const RIM = 9.4 // height of the suitcase's edge
export const WALL = 1.1
export const SHELF = 7.6 // the strip behind the pitch where the score stands

export function caseSize (tall) {
  const long = FIELD.w / 2 + FIELD.depth + 1.6, short = FIELD.h / 2 + 1.5
  const x = tall ? short : long, front = tall ? long : short
  const back = -(front + SHELF)
  return { x, front, back, mid: (front + back) / 2, depth: front - back, lid: Math.min(front - back, 41), lean: 0.4 }
}

/** The sun comes through a skylight on the left, a little from the front. */
export const SUN = { at: [-138, 158, 52], to: [2, 0, -6], angle: 0.5 }
