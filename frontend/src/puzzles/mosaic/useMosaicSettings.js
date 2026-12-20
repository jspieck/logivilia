// The editors' mosaic settings (shared/puzzles/tiles.js): whether the
// picture is cut into tiles, the tile size, and what the canvas draws for
// it (tile borders, tiles whose check failed). Nonograms also: whether every
// tile has its own background colour (by default its most common colour,
// which the creator may override per tile).

import { ref, computed } from 'vue'
import { MIN_TILE, MAX_TILE, MAX_TILES, tileGrid, tileLayout, commonBackgrounds } from '@shared/puzzles/tiles.js'

/**
 * @param {{ width: import('vue').Ref<number>, height: import('vue').Ref<number>, cell: import('vue').Ref<number> }} options
 */
export function useMosaicSettings ({ width, height, cell }) {
  const enabled = ref(false)
  const input = ref({ width: 10, height: 10 })
  // Own background colour per tile; overrides: { [tile index]: stored value }.
  const ownBackgrounds = ref(false)
  const overrides = ref({})

  const clamp = n => Math.min(MAX_TILE, Math.max(MIN_TILE, Math.round(Number(n) || MIN_TILE)))

  /** Tile size while on, else null. */
  const size = computed(() => (enabled.value ? { width: input.value.width, height: input.value.height } : null))
  const grid = computed(() => (size.value ? tileGrid(width.value, height.value, size.value) : { columns: 1, rows: 1 }))
  const count = computed(() => grid.value.columns * grid.value.rows)
  const tiles = computed(() => (size.value ? tileLayout(width.value, height.value, size.value) : []))

  /** 'tooFew' | 'tooMany' | '' */
  const problem = computed(() => {
    if (!size.value) return ''
    if (count.value < 2) return 'tooFew'
    if (count.value > MAX_TILES) return 'tooMany'
    return ''
  })

  /** Sets the tile width and/or height (clamped to the allowed range). */
  function setInput (change) {
    const next = { ...input.value, ...change }
    const before = JSON.stringify(input.value)
    input.value = { width: clamp(next.width), height: clamp(next.height) }
    // Other tiles now: per-tile choices no longer fit.
    if (JSON.stringify(input.value) !== before) overrides.value = {}
  }

  /** Switching on: tiles of about a quarter of the picture, at most 20. */
  function toggle (on) {
    if (on && !enabled.value) {
      const side = n => Math.max(MIN_TILE, Math.min(20, Math.ceil(n / 2)))
      input.value = { width: side(width.value), height: side(height.value) }
    }
    enabled.value = on
  }

  /**
   * Each tile's background value for `grid` (data.tileBackgrounds), or null
   * when tiles have no own background. `colourCount`: fill colours in use.
   */
  function backgroundsFor (grid, colourCount) {
    if (!size.value || !ownBackgrounds.value || !grid.length) return null
    return commonBackgrounds(grid, size.value).map((value, index) => {
      const override = overrides.value[index]
      return Number.isInteger(override) && override >= 0 && override <= colourCount ? override : value
    })
  }

  /** Own background per tile on or off (off forgets the per-tile choices). */
  function setOwnBackgrounds (on) {
    ownBackgrounds.value = on
    if (!on) overrides.value = {}
  }

  /** Sets a tile's background (a stored value), or back to automatic with null. */
  function setOverride (index, value) {
    const next = { ...overrides.value }
    if (value === null) delete next[index]
    else next[index] = value
    overrides.value = next
  }

  /**
   * For a draft or a loaded puzzle: tiles { width, height } or null, and its
   * tileBackgrounds (or null) with the picture they belong to. Values that
   * equal the automatic choice stay automatic.
   */
  function restore (tiles, backgrounds = null, grid = null) {
    overrides.value = {}
    ownBackgrounds.value = false
    if (tiles && Number.isInteger(Number(tiles.width)) && Number.isInteger(Number(tiles.height))) {
      input.value = { width: clamp(tiles.width), height: clamp(tiles.height) }
      enabled.value = true
      if (Array.isArray(backgrounds) && Array.isArray(grid) && grid.length) {
        ownBackgrounds.value = true
        const auto = commonBackgrounds(grid, input.value)
        const next = {}
        backgrounds.forEach((value, index) => { if (Number.isInteger(value) && value !== auto[index]) next[index] = value })
        overrides.value = next
      }
    } else {
      enabled.value = false
    }
  }

  // Lines between the tiles, in canvas pixels.
  const borders = computed(() => {
    if (!size.value) return ''
    const c = cell.value
    let d = ''
    for (let x = size.value.width; x < width.value; x += size.value.width) d += `M ${x * c} 0 V ${height.value * c} `
    for (let y = size.value.height; y < height.value; y += size.value.height) d += `M 0 ${y * c} H ${width.value * c} `
    return d
  })

  /** Frames of the tiles whose check failed (analysis.tiles from analyzeTiles). */
  const failedFrames = (analysis) => {
    if (!size.value || !Array.isArray(analysis?.tiles)) return []
    const c = cell.value
    return tiles.value
      .filter(tile => analysis.tiles[tile.index] === 'ambiguous' || analysis.tiles[tile.index] === 'too-complex')
      .map(tile => ({ key: tile.index, x: tile.x * c + 2, y: tile.y * c + 2, width: tile.width * c - 4, height: tile.height * c - 4 }))
  }

  /** "3, 7, 12" for the tiles whose check failed. */
  const failedList = (analysis) => failedFrames(analysis).map(f => f.key + 1).join(', ')

  /** { ok, total } tiles that passed (empty tiles count as fine). */
  const tileCounts = (analysis) => {
    const list = Array.isArray(analysis?.tiles) ? analysis.tiles : []
    return { ok: list.filter(s => s === 'unique' || s === 'empty').length, total: list.length }
  }

  return {
    enabled, input, size, grid, count, problem, setInput, toggle, restore, borders, failedFrames, failedList, tileCounts,
    ownBackgrounds, overrides, backgroundsFor, setOverride, setOwnBackgrounds, tiles,
    MIN_TILE, MAX_TILE, MAX_TILES
  }
}
