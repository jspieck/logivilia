// Where things are in the world. The table top is at 0; the course stands on it.
import { TABLE } from '../core/course.js'

export const TOP = -TABLE // height of the course's floor above the table
export const EDGE = 5 // room around the course that has to be in the picture
export const ROW = 9 // distance of the waiting animals behind the course
/** The sun comes through the apple tree, from the right and a little from the front. */
export const SUN = { at: [120, 160, 46], to: [0, 0, 0], angle: 0.5 }
export const tableSize = tall => (tall ? { x: 66, front: 84, back: -96 } : { x: 104, front: 62, back: -74 })
