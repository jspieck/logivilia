// Picture file -> pixels for the Bildstudio. Nothing is uploaded: the file is
// decoded in the browser and kept in memory, scaled down to what the
// conversion can use.

const MAX_SIDE = 640

/**
 * A picture the user chose, dropped or pasted. Rejects if it cannot be read.
 * @param {File} file
 * @returns {Promise<{ data: Uint8ClampedArray, width: number, height: number }>}
 */
export async function loadPictureFile (file) {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    // An SVG has no pixels of its own: always drawn at full size.
    const fit = MAX_SIDE / Math.max(image.naturalWidth || MAX_SIDE, image.naturalHeight || MAX_SIDE)
    const scale = file.type === 'image/svg+xml' ? fit : Math.min(1, fit)
    const width = Math.max(1, Math.round((image.naturalWidth || MAX_SIDE) * scale))
    const height = Math.max(1, Math.round((image.naturalHeight || MAX_SIDE) * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, width, height)
    return { data: context.getImageData(0, 0, width, height).data, width, height }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * Part of a picture as a small JPEG data URL, transparent parts white.
 * @param {{ data: Uint8ClampedArray, width: number, height: number }} source
 * @param {{ x: number, y: number, w: number, h: number }} crop fractions of the picture
 */
export function cropToUrl (source, crop) {
  const whole = document.createElement('canvas')
  whole.width = source.width
  whole.height = source.height
  whole.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(source.data), source.width, source.height), 0, 0)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(crop.w * source.width))
  canvas.height = Math.max(1, Math.round(crop.h * source.height))
  const context = canvas.getContext('2d')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(whole, crop.x * source.width, crop.y * source.height, crop.w * source.width, crop.h * source.height, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.85)
}
