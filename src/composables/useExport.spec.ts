import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const exportToBytesMock = vi.fn()
const exportRangeToBytesMock = vi.fn()

vi.mock('@/services/pdf/exporter', () => ({
  exportToBytes: (...args: unknown[]) => exportToBytesMock(...args),
  exportRangeToBytes: (...args: unknown[]) => exportRangeToBytesMock(...args)
}))

const messageError = vi.fn()
const messageWarning = vi.fn()
const messageInfo = vi.fn()
vi.mock('element-plus', () => ({
  ElMessage: {
    error: (...args: unknown[]) => messageError(...args),
    warning: (...args: unknown[]) => messageWarning(...args),
    info: (...args: unknown[]) => messageInfo(...args)
  }
}))

const { useExport } = await import('./useExport')
const { useDocumentStore } = await import('@/stores/document')

const seed = () => {
  setActivePinia(createPinia())
  const store = useDocumentStore()
  store.importSource({
    bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
    pageCount: 2,
    fileName: 'mydoc.pdf'
  })
  return store
}

const result = (bytes: Uint8Array, hasWhiteouts = false) => ({
  bytes,
  imageEmbedErrors: [],
  cjkFontFetchErrors: [],
  hasWhiteouts
})

describe('useExport', () => {
  beforeEach(() => {
    exportToBytesMock.mockReset()
    exportRangeToBytesMock.mockReset()
    messageError.mockReset()
    messageWarning.mockReset()
    messageInfo.mockReset()
    vi.restoreAllMocks()
  })

  it('triggers a Blob download with the default filename on success', async () => {
    seed()
    exportToBytesMock.mockResolvedValue(result(new Uint8Array([0x25, 0x50, 0x44, 0x46])))
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fake')
    const revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    const { exportFull } = useExport()
    const ok = await exportFull()

    expect(ok).toBe(true)
    expect(exportToBytesMock).toHaveBeenCalledTimes(1)
    expect(createUrl).toHaveBeenCalledTimes(1)
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(revokeUrl).toHaveBeenCalledTimes(1)
  })

  it('returns false when the exporter throws and does not download', async () => {
    seed()
    exportToBytesMock.mockRejectedValue(new Error('parse failed'))
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fake')

    const { exportFull } = useExport()
    const ok = await exportFull()

    expect(ok).toBe(false)
    expect(createUrl).not.toHaveBeenCalled()
  })

  it('forwards 1-based UI range to 0-based exporter range', async () => {
    seed()
    exportRangeToBytesMock.mockResolvedValue(result(new Uint8Array([0x25])))
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fake')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    const { exportRange } = useExport()
    await exportRange(2, 3)

    expect(exportRangeToBytesMock).toHaveBeenCalledTimes(1)
    expect(exportRangeToBytesMock.mock.calls[0]?.[1]).toBe(1)
    expect(exportRangeToBytesMock.mock.calls[0]?.[2]).toBe(2)
  })

  it('does not mutate the document store on success', async () => {
    const store = seed()
    const beforePages = [...store.pages]
    exportToBytesMock.mockResolvedValue(result(new Uint8Array([0x25])))
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fake')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    const { exportFull } = useExport()
    await exportFull()
    expect(store.pages).toEqual(beforePages)
  })

  it('still downloads but warns when image embed errors are reported', async () => {
    seed()
    exportToBytesMock.mockResolvedValue({
      bytes: new Uint8Array([0x25]),
      imageEmbedErrors: [
        { pageNumber: 2, annotationId: 'img-7', reason: 'unsupported chroma' }
      ],
      cjkFontFetchErrors: [],
      hasWhiteouts: false
    })
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fake')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    const { exportFull } = useExport()
    const ok = await exportFull()
    expect(ok).toBe(true)
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(messageWarning).toHaveBeenCalledTimes(1)
    const msg = messageWarning.mock.calls[0]?.[0] as string
    expect(msg).toContain('img-7')
    expect(msg).toContain('page 2')
  })

  it('still downloads but warns when the CJK font could not be fetched', async () => {
    seed()
    exportToBytesMock.mockResolvedValue({
      bytes: new Uint8Array([0x25]),
      imageEmbedErrors: [],
      cjkFontFetchErrors: [
        { pageNumber: 1, annotationId: 'cjk-3', reason: 'Failed to fetch' }
      ],
      hasWhiteouts: false
    })
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fake')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    const { exportFull } = useExport()
    const ok = await exportFull()
    expect(ok).toBe(true)
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(messageWarning).toHaveBeenCalledTimes(1)
    const msg = messageWarning.mock.calls[0]?.[0] as string
    expect(msg).toContain('cjk-3')
    expect(msg).toContain('page 1')
    expect(msg).toMatch(/Chinese font/i)
  })

  it('surfaces a non-blocking disclosure when the export contains whiteouts', async () => {
    seed()
    exportToBytesMock.mockResolvedValue(result(new Uint8Array([0x25]), true))
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fake')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    const { exportFull } = useExport()
    const ok = await exportFull()
    expect(ok).toBe(true)
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(messageInfo).toHaveBeenCalledTimes(1)
    const msg = messageInfo.mock.calls[0]?.[0] as { message: string } | string
    const text = typeof msg === 'string' ? msg : msg.message
    expect(text).toMatch(/白块|whiteout/i)
    expect(text).toMatch(/原始|underlying|内容流|content stream/i)
  })

  it('does not show the whiteout disclosure when there are no whiteouts', async () => {
    seed()
    exportToBytesMock.mockResolvedValue(result(new Uint8Array([0x25]), false))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fake')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    const { exportFull } = useExport()
    await exportFull()
    expect(messageInfo).not.toHaveBeenCalled()
  })
})
