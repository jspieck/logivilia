// Small helpers for the procedural textures.
import * as THREE from 'three'

export { random } from '../core/random.js'

export function canvas (w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}

export function texture (c, { srgb = true, repeat = null, anisotropy = 4 } = {}) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(...repeat)
  }
  t.anisotropy = anisotropy
  return t
}

/** Frees every geometry, material and texture below an object. */
export function disposeTree (root) {
  root.traverse(o => {
    o.geometry?.dispose()
    for (const m of [o.material].flat()) {
      if (!m) continue
      for (const v of Object.values(m)) if (v?.isTexture) v.dispose()
      m.dispose()
    }
    if (o.isLight) o.dispose?.()
  })
}
