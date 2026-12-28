// Graphics levels. Every expensive effect is listed here, so a level that
// says "false" or 0 really does not run it. pixelRatio caps the resolution;
// supersample draws finer than the screen, which smooths the card edges.
export const LEVELS = {
  low: {
    pixelRatio: 1.25, cardWidth: 236, lit: false, shadowMap: 0, shadowLights: 0,
    ao: false, bloom: false, fire: false, tableTexture: 1024, blobShadows: true
  },
  medium: {
    pixelRatio: 1.5, cardWidth: 315, lit: true, shadowMap: 1024, shadowLights: 1,
    ao: false, bloom: false, fire: true, tableTexture: 1536, blobShadows: false
  },
  high: {
    pixelRatio: 2, supersample: 1.5, cardWidth: 440, lit: true, shadowMap: 2048, shadowLights: 3,
    ao: true, bloom: true, fire: true, tableTexture: 2048, blobShadows: false
  }
}
export const ORDER = ['low', 'medium', 'high']

export const isPhone = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600

/** First guess from the hardware; watchFrames() corrects it if it was too high. */
export function guessLevel (gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const gpu = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase()
  if (/swiftshader|llvmpipe|basic render|software/.test(gpu)) return 'low'
  if (matchMedia('(pointer: coarse)').matches) {
    const strong = /apple/.test(gpu) || (navigator.deviceMemory || 0) >= 6
    return strong ? 'medium' : 'low'
  }
  if (/nvidia|geforce|rtx|radeon rx|radeon pro|arc|apple m/.test(gpu)) return 'high'
  return 'medium'
}

/** Watches frame times while something moves; calls onSlow after a slow stretch. */
export function watchFrames (onSlow) {
  let times = []
  return {
    frame (ms) {
      if (ms > 250 || document.hidden) return // tab was hidden or a texture was built
      times.push(ms)
      if (times.length < 90) return
      const median = times.sort((a, b) => a - b)[45]
      times = []
      if (median > 27) onSlow(median)
    },
    reset () { times = [] }
  }
}
