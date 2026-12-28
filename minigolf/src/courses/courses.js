// All courses in the order they are played: five sets of ten. Pure data (README,
// "Course format"): the list survives JSON.stringify unchanged, so an editor or
// a generator can write the same.
import set1 from './set1.js'
import set2 from './set2.js'
import set3 from './set3.js'
import set4 from './set4.js'
import set5 from './set5.js'

export const SETS = [
  { id: 'garten', name: 'Gartentisch', courses: set1 },
  { id: 'picknick', name: 'Picknick', courses: set2 },
  { id: 'jahrmarkt', name: 'Jahrmarkt', courses: set3 },
  { id: 'zauberwald', name: 'Zauberwald', courses: set4 },
  { id: 'meister', name: 'Meisterrunde', courses: set5 }
]
export const COURSES = SETS.flatMap(s => s.courses)
