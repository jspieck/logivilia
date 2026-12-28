// What every trick-taking game here has in common. Pure functions.
export const SUITS = ['clubs', 'diamonds', 'hearts', 'spades']
export const handSize = players => Math.floor(52 / players)

/** The option if it is one of the choices, otherwise the default. */
export const oneOf = (value, choices, fallback) => (choices.includes(value) ? value : fallback)

/** A game can end at any whole number of points up to this. */
export const MAX_POINTS = 9999
export const pointTarget = (value, fallback) => (Number.isInteger(value) && value >= 1 && value <= MAX_POINTS ? value : fallback)

/** Playing another suit although one could follow. */
export const isRenege = (hand, trick, card) =>
  Boolean(trick.length) && card.suit !== trick[0].suit && hand.some(c => c.suit === trick[0].suit)

/**
 * Did this seat renege in this round? `tricks` are lists of played cards with
 * their seat. A player who did not follow had none of that suit if none is
 * played later. Pass the hand too to know for sure; without it, this is what
 * an attentive player at the table can see.
 */
export function reneged (tricks, seat, hand = []) {
  return tricks.some((trick, k) => {
    const led = trick[0].suit
    const card = trick.find(c => c.seat === seat)
    return card && card.suit !== led &&
      [...tricks.slice(k + 1).flat().filter(c => c.seat === seat), ...hand].some(c => c.suit === led)
  })
}
