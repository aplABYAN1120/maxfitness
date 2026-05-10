// Image processing utilities for meal photo upload.

export interface ProcessedImage {
  base64: string // for sending to backend
  mimeType: string
  thumbnailDataUrl: string // for storing alongside the meal record
  width: number
  height: number
}

const MAX_DIM_UPLOAD = 1024
const MAX_DIM_THUMBNAIL = 240
const QUALITY_UPLOAD = 0.85
const QUALITY_THUMBNAIL = 0.7

async function fileToBitmap(file: File): Promise<ImageBitmap> {
  return await createImageBitmap(file)
}

function drawScaled(bitmap: ImageBitmap, maxDim: number): HTMLCanvasElement {
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not get canvas context.')
  ctx.drawImage(bitmap, 0, 0, w, h)
  return canvas
}

function canvasToJpegDataUrl(canvas: HTMLCanvasElement, quality: number): string {
  return canvas.toDataURL('image/jpeg', quality)
}

function dataUrlToBase64(dataUrl: string): string {
  const idx = dataUrl.indexOf(',')
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl
}

export async function processMealImage(file: File): Promise<ProcessedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select an image file.')
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new Error('Image is too large (limit 25MB).')
  }

  const bitmap = await fileToBitmap(file)
  try {
    const uploadCanvas = drawScaled(bitmap, MAX_DIM_UPLOAD)
    const thumbnailCanvas = drawScaled(bitmap, MAX_DIM_THUMBNAIL)
    const uploadDataUrl = canvasToJpegDataUrl(uploadCanvas, QUALITY_UPLOAD)
    const thumbnailDataUrl = canvasToJpegDataUrl(thumbnailCanvas, QUALITY_THUMBNAIL)

    return {
      base64: dataUrlToBase64(uploadDataUrl),
      mimeType: 'image/jpeg',
      thumbnailDataUrl,
      width: uploadCanvas.width,
      height: uploadCanvas.height,
    }
  } finally {
    bitmap.close?.()
  }
}
