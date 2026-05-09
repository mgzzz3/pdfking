import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_DIMENSION,
  sniffImageMime,
  validateImageFile
} from './useImageFile'

const PNG_HEADER = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01])
const JPEG_HEADER = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])
const GIF_HEADER = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61])

const fileFromBytes = (bytes: Uint8Array, name: string, type = ''): File =>
  new File([bytes], name, { type })

describe('sniffImageMime', () => {
  it('detects PNG', () => {
    expect(sniffImageMime(PNG_HEADER)).toBe('image/png')
  })
  it('detects JPEG', () => {
    expect(sniffImageMime(JPEG_HEADER)).toBe('image/jpeg')
  })
  it('returns null for non-PNG/JPEG bytes (e.g., GIF)', () => {
    expect(sniffImageMime(GIF_HEADER)).toBeNull()
  })
  it('returns null for too-short buffers', () => {
    expect(sniffImageMime(new Uint8Array([0xff, 0xd8]))).toBeNull()
  })
})

describe('validateImageFile', () => {
  const stubBitmap = (width: number, height: number) => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ width, height, close: vi.fn() }))
    )
  }

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('accepts a valid PNG and returns the payload', async () => {
    stubBitmap(640, 480)
    const file = fileFromBytes(PNG_HEADER, 'pic.png', 'image/png')
    const result = await validateImageFile(file)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.payload.mimeType).toBe('image/png')
    expect(result.payload.naturalWidth).toBe(640)
    expect(result.payload.naturalHeight).toBe(480)
    expect(result.payload.bytes.length).toBe(PNG_HEADER.length)
  })

  it('accepts a valid JPEG and returns the payload', async () => {
    stubBitmap(800, 600)
    const file = fileFromBytes(JPEG_HEADER, 'pic.jpg', 'image/jpeg')
    const result = await validateImageFile(file)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.payload.mimeType).toBe('image/jpeg')
  })

  it('rejects non-PNG/JPEG bytes (GIF)', async () => {
    stubBitmap(100, 100)
    const file = fileFromBytes(GIF_HEADER, 'pic.gif', 'image/gif')
    const result = await validateImageFile(file)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('unsupported-format')
  })

  it('rejects a file whose extension lies but bytes are not PNG/JPEG', async () => {
    stubBitmap(100, 100)
    const file = fileFromBytes(GIF_HEADER, 'lying.png', 'image/png')
    const result = await validateImageFile(file)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('unsupported-format')
  })

  it('rejects a file larger than the size cap', async () => {
    const big = new Uint8Array(MAX_IMAGE_BYTES + 1)
    big.set(PNG_HEADER)
    const file = fileFromBytes(big, 'huge.png', 'image/png')
    const result = await validateImageFile(file)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('file-too-large')
  })

  it('rejects a file whose intrinsic dimensions exceed the cap', async () => {
    stubBitmap(MAX_IMAGE_DIMENSION + 1, 100)
    const file = fileFromBytes(PNG_HEADER, 'wide.png', 'image/png')
    const result = await validateImageFile(file)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('pixel-dimensions-too-large')
  })

  it('returns decode-failed when the dimension probe throws', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => {
        throw new Error('nope')
      })
    )
    const file = fileFromBytes(PNG_HEADER, 'bad.png', 'image/png')
    const result = await validateImageFile(file)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('decode-failed')
  })
})
