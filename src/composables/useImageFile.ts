import type { ImageMimeType } from '@/stores/document'

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
export const MAX_IMAGE_DIMENSION = 4096

export type ImageFilePayload = {
  bytes: Uint8Array
  mimeType: ImageMimeType
  naturalWidth: number
  naturalHeight: number
}

export type ImageFileErrorCode =
  | 'unsupported-format'
  | 'file-too-large'
  | 'pixel-dimensions-too-large'
  | 'decode-failed'

export type ImageFileError = {
  code: ImageFileErrorCode
  message: string
}

export type ImageFileResult =
  | { ok: true; payload: ImageFilePayload }
  | { ok: false; error: ImageFileError }

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const JPEG_MAGIC = [0xff, 0xd8, 0xff]

const startsWith = (bytes: Uint8Array, magic: number[]): boolean => {
  if (bytes.length < magic.length) return false
  for (let i = 0; i < magic.length; i++) {
    if (bytes[i] !== magic[i]) return false
  }
  return true
}

export const sniffImageMime = (bytes: Uint8Array): ImageMimeType | null => {
  if (startsWith(bytes, PNG_MAGIC)) return 'image/png'
  if (startsWith(bytes, JPEG_MAGIC)) return 'image/jpeg'
  return null
}

const probeIntrinsicSize = async (
  bytes: Uint8Array,
  mimeType: ImageMimeType
): Promise<{ width: number; height: number }> => {
  const blob = new Blob([bytes], { type: mimeType })
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(blob)
    const size = { width: bitmap.width, height: bitmap.height }
    bitmap.close?.()
    return size
  }
  const url = URL.createObjectURL(blob)
  try {
    return await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight })
      img.onerror = () => reject(new Error('image decode failed'))
      img.src = url
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

export const validateImageFile = async (file: File): Promise<ImageFileResult> => {
  if (file.size > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      error: {
        code: 'file-too-large',
        message: `Image is ${(file.size / 1024 / 1024).toFixed(1)} MB; max is ${MAX_IMAGE_BYTES / 1024 / 1024} MB`
      }
    }
  }

  const buf = new Uint8Array(await file.arrayBuffer())
  const mimeType = sniffImageMime(buf)
  if (!mimeType) {
    return {
      ok: false,
      error: {
        code: 'unsupported-format',
        message: 'Only PNG and JPEG images are supported'
      }
    }
  }

  let size: { width: number; height: number }
  try {
    size = await probeIntrinsicSize(buf, mimeType)
  } catch {
    return {
      ok: false,
      error: { code: 'decode-failed', message: 'Image could not be decoded' }
    }
  }

  if (size.width > MAX_IMAGE_DIMENSION || size.height > MAX_IMAGE_DIMENSION) {
    return {
      ok: false,
      error: {
        code: 'pixel-dimensions-too-large',
        message: `Image is ${size.width}×${size.height} px; max is ${MAX_IMAGE_DIMENSION} px on either axis`
      }
    }
  }

  return {
    ok: true,
    payload: {
      bytes: buf,
      mimeType,
      naturalWidth: size.width,
      naturalHeight: size.height
    }
  }
}
