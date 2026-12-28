/** Changes whenever something changes that matters for the ball (FNV-1a). */
export function fingerprint ({ map, tee, hole, land, parts }) {
  let h = 0x811c9dc5
  for (const ch of JSON.stringify([map, tee, hole, land, parts])) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0
  return h.toString(36)
}
