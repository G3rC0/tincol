/**
 * Lee una imagen del disco, la reduce y la devuelve como data URL (JPEG).
 * Solo para el mock: con backend se envía el archivo tal cual con FormData.
 */
export function fileToResizedDataUrl(file, maxWidth = 600, quality = 0.8) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      return reject(new Error(`"${file.name}" no es una imagen`))
    }

    const reader = new FileReader()
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error(`"${file.name}" no es una imagen válida`))
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width)   // nunca agranda
        const canvas = document.createElement('canvas')
        canvas.width  = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)

        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#fff'                 // los PNG transparentes no quedan negros en JPEG
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}