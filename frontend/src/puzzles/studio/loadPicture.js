// Picture file -> pixels for the Bildstudio. Nothing is uploaded: the file is
// decoded in the browser and kept in memory, scaled down to what the
// conversion can use.

const MAX_SIDE = 640

/**
 * @param {string} url  object URL or asset URL
 * @returns {Promise<{ data: Uint8ClampedArray, width: number, height: number }>}
 */
export async function loadPicture (url) {
  const image = new Image()
  image.src = url
  await image.decode()
  // An SVG without a size of its own reports 0.
  const naturalWidth = image.naturalWidth || MAX_SIDE
  const naturalHeight = image.naturalHeight || MAX_SIDE
  const isSmallSvg = /\.svg|image\/svg/.test(url)
  const scale = isSmallSvg ? MAX_SIDE / Math.max(naturalWidth, naturalHeight) : Math.min(1, MAX_SIDE / Math.max(naturalWidth, naturalHeight))
  const width = Math.max(1, Math.round(naturalWidth * scale))
  const height = Math.max(1, Math.round(naturalHeight * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, width, height)
  return { data: context.getImageData(0, 0, width, height).data, width, height }
}

/** loadPicture for a file the user chose, dropped or pasted. */
export async function loadPictureFile (file) {
  const url = URL.createObjectURL(file)
  try {
    return await loadPicture(url)
  } finally {
    URL.revokeObjectURL(url)
  }
}
