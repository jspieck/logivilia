// The games of the site. `load` is a dynamic import: the 3D code, the fonts
// on the cards and the game itself are only fetched when a game is opened.
// What games have in common is in ./shared.
export const games = [
  {
    id: 'spades',
    name: 'Spades',
    text: 'Zu viert in zwei Teams oder zu dritt jeder für sich. Erst ansagen, dann genau so viele Stiche machen.',
    suit: 'spades',
    load: () => import('./spades/index.js')
  },
  {
    id: 'hearts',
    name: 'Hearts',
    text: 'Zu viert oder zu dritt, jeder für sich. Jedes Herz ist ein Punkt, die Pik-Dame 13, und Punkte will hier niemand.',
    suit: 'hearts',
    load: () => import('./hearts/index.js')
  }
]
