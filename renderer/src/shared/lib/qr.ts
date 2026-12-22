// Текст из QR-кода: с картинки или с кадра камеры; null — кода там нет. Разбор идёт здесь, картинка никуда не уходит
const MAX_SIDE = 2000

export async function readQr(file: Blob): Promise<string | null> {
  const image = await createImageBitmap(file)
  try {
    return await decode(image, image.width, image.height)
  } finally {
    image.close()
  }
}

export const readQrFrame = (video: HTMLVideoElement) => (video.videoWidth ? decode(video, video.videoWidth, video.videoHeight) : Promise.resolve(null))

async function decode(source: CanvasImageSource, w: number, h: number) {
  const { default: jsQR } = await import('jsqr')
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * scale))
  canvas.height = Math.max(1, Math.round(h * scale))
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  // Прозрачный фон снимка — белый, иначе чёрный код на нём пропадёт
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return jsQR(data, width, height)?.data || null
}
