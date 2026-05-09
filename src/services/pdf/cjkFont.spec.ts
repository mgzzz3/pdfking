import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CJK_FONT_URL, __resetCjkFontCacheForTests, loadCjkFontBytes } from './cjkFont'

const okResponse = (bytes: Uint8Array): Response =>
  ({
    ok: true,
    status: 200,
    statusText: 'OK',
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  }) as Response

const errResponse = (status = 500): Response =>
  ({
    ok: false,
    status,
    statusText: 'Server Error',
    arrayBuffer: async () => new ArrayBuffer(0)
  }) as Response

describe('cjkFont', () => {
  beforeEach(() => {
    __resetCjkFontCacheForTests()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    __resetCjkFontCacheForTests()
  })

  it('points at a jsDelivr-hosted Noto Sans SC OTF', () => {
    expect(CJK_FONT_URL).toContain('jsdelivr')
    expect(CJK_FONT_URL.toLowerCase()).toContain('notosanssc')
    expect(CJK_FONT_URL).toMatch(/\.(otf|ttf)$/i)
  })

  it('fetches the font and returns the bytes on success', async () => {
    const bytes = new Uint8Array([0x00, 0x01, 0x00, 0x00])
    const fetchMock = vi.fn().mockResolvedValue(okResponse(bytes))
    vi.stubGlobal('fetch', fetchMock)
    const result = await loadCjkFontBytes()
    expect(result).toBeInstanceOf(Uint8Array)
    expect(result.length).toBe(4)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(CJK_FONT_URL)
  })

  it('shares one fetch across concurrent callers', async () => {
    const bytes = new Uint8Array([0xff])
    const fetchMock = vi.fn().mockResolvedValue(okResponse(bytes))
    vi.stubGlobal('fetch', fetchMock)
    const [a, b, c] = await Promise.all([
      loadCjkFontBytes(),
      loadCjkFontBytes(),
      loadCjkFontBytes()
    ])
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(a).toBe(b)
    expect(b).toBe(c)
  })

  it('caches the result so subsequent calls do not re-fetch', async () => {
    const bytes = new Uint8Array([0xab, 0xcd])
    const fetchMock = vi.fn().mockResolvedValue(okResponse(bytes))
    vi.stubGlobal('fetch', fetchMock)
    await loadCjkFontBytes()
    await loadCjkFontBytes()
    await loadCjkFontBytes()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('clears the cache on failure so a retry can re-fetch', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(errResponse(503))
      .mockResolvedValueOnce(okResponse(new Uint8Array([0x42])))
    vi.stubGlobal('fetch', fetchMock)
    await expect(loadCjkFontBytes()).rejects.toThrow(/503/)
    const second = await loadCjkFontBytes()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(second.length).toBe(1)
  })

  it('propagates network errors as a thrown Error', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    vi.stubGlobal('fetch', fetchMock)
    await expect(loadCjkFontBytes()).rejects.toThrow(/Failed to fetch/)
  })
})
