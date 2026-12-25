// The picture behind a drawing: what the Bildstudio converted, or a picture
// to trace. It lies over the cells of the editor's grid, as strong as the
// slider says (PhotoBar.vue). With a converted picture the tool "Vom Bild"
// paints cells as the picture has them, to bring back parts drawn over.
//
// Kept in sessionStorage: it survives a reload, but never leaves the browser
// and is gone when the tab closes.

import { ref, shallowRef, computed, watch } from 'vue'
import { removeColour } from '@shared/puzzles/nonogramEditor.js'

export const PHOTO_TOOL = { id: 'photo', label: 'editor.tools.photo', icon: 'image-outline', title: 'editor.tools.photoTitle' }

export function usePhoto ({ storageKey, cell, width, height }) {
  // { url, x, y, w, h, grid }: place and size in cells; grid: the converted picture, or null
  const photo = shallowRef(null)
  const visible = ref(true)
  const strength = ref(45) // percent

  watch(photo, (value) => {
    try {
      if (value) sessionStorage.setItem(storageKey, JSON.stringify(value))
      else sessionStorage.removeItem(storageKey)
    } catch { /* full or blocked: the picture is gone after a reload */ }
  })

  /** After a page load. Only shows up on the drawing it was made for. */
  function restore () {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey))
      if (saved?.url?.startsWith('data:image/')) photo.value = saved
    } catch { /* nothing usable */ }
  }

  /** The picture `grid` was made from. */
  function converted (url, grid) {
    visible.value = true
    photo.value = { url, x: 0, y: 0, w: grid[0].length, h: grid.length, grid }
  }

  /** A picture to trace: as large as fits the drawing, in its middle. */
  function trace (url, ratio) {
    const w = Math.min(width.value, height.value * ratio)
    const h = w / ratio
    visible.value = true
    photo.value = { url, x: (width.value - w) / 2, y: (height.value - h) / 2, w, h, grid: null }
  }

  const image = computed(() => (photo.value && visible.value
    ? {
        href: photo.value.url,
        x: photo.value.x * cell.value,
        y: photo.value.y * cell.value,
        width: photo.value.w * cell.value,
        height: photo.value.h * cell.value,
        opacity: strength.value / 100,
        preserveAspectRatio: 'none'
      }
    : null))

  /** The grid with these cells as the picture has them. */
  function paintFrom (grid, cells) {
    const next = grid.map(row => [...row])
    for (const { x, y } of cells) {
      const value = photo.value?.grid?.[y]?.[x]
      if (value !== undefined && next[y]?.[x] !== undefined) next[y][x] = value
    }
    return next
  }

  return {
    photo,
    visible,
    strength,
    image,
    hasCells: computed(() => !!photo.value?.grid),
    restore,
    converted,
    trace,
    paintFrom,
    /** The editor dropped a fill colour: later ones move up. */
    dropColour (value) {
      if (photo.value?.grid) photo.value = { ...photo.value, grid: removeColour(photo.value.grid, value) }
    },
    toggle () { visible.value = !visible.value },
    setStrength (percent) { strength.value = percent },
    remove () { photo.value = null }
  }
}
