// Текст из картинки с QR-кодом; null — кода на ней нет. Разбор идёт здесь, картинка никуда не уходит
const MAX_SIDE = 2000

export async function readQr(file: Blob): Promise<string | null> {
  const { default: jsQR } = await import('jsqr')
  const image = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  // Прозрачный фон снимка — белый, иначе чёрный код на нём пропадёт
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return jsQR(data, width, height)?.data || null
}
