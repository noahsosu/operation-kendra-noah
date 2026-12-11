export const MAX_SOURCE_IMAGE_BYTES = 5 * 1024 * 1024
export const MAX_STORED_IMAGE_BYTES = 180 * 1024
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export function validateImageFile(file) {
  if (!file) return 'Choose an image first.'
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return 'Use a JPG, PNG or WebP image.'
  if (file.size > MAX_SOURCE_IMAGE_BYTES) return 'Choose an image smaller than 5 MB.'
  return ''
}

export function compressImageFile(file) {
  const validationError = validateImageFile(file)
  if (validationError) return Promise.reject(new Error(validationError))

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      const maxDimension = 1400
      const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const context = canvas.getContext('2d')
      if (!context) {
        reject(new Error('Your browser could not process this image.'))
        return
      }
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)

      let quality = 0.84
      let dataUrl = canvas.toDataURL('image/jpeg', quality)
      while (dataUrl.length * 0.75 > MAX_STORED_IMAGE_BYTES && quality > 0.55) {
        quality -= 0.07
        dataUrl = canvas.toDataURL('image/jpeg', quality)
      }
      if (dataUrl.length * 0.75 > MAX_STORED_IMAGE_BYTES) {
        reject(new Error('This image is too detailed to store as a draft. Choose a smaller image.'))
        return
      }
      resolve(dataUrl)
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('This image could not be opened. Try another file.'))
    }
    image.src = objectUrl
  })
}
