const MAX_SIDE = 1800
const QUALITY = 0.85

async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      return img
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((res) => canvas.toBlob(res, type, QUALITY))
}

/** Reduz a foto no navegador (lado maior 1800px, WebP ou JPEG) antes do upload. */
export async function compressImage(file: File): Promise<{ blob: Blob; ext: string; aspect: number }> {
  const src = await loadBitmap(file)
  const sw = 'naturalWidth' in src ? src.naturalWidth : src.width
  const sh = 'naturalHeight' in src ? src.naturalHeight : src.height
  const scale = Math.min(1, MAX_SIDE / Math.max(sw, sh))
  const w = Math.round(sw * scale)
  const h = Math.round(sh * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(src, 0, 0, w, h)
  if ('close' in src) src.close()

  let blob = await toBlob(canvas, 'image/webp')
  let ext = 'webp'
  if (!blob || blob.type !== 'image/webp') {
    // Safari antigo não gera WebP
    blob = await toBlob(canvas, 'image/jpeg')
    ext = 'jpg'
  }
  if (!blob) throw new Error('Não consegui processar essa imagem')
  return { blob, ext, aspect: w / h }
}
