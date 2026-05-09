import { beforeEach, describe, expect, it, vi } from 'vitest'

const loadPdfMock = vi.fn()

vi.mock('@/services/pdf/loader', () => ({
  loadPdf: (...args: unknown[]) => loadPdfMock(...args)
}))

const { useFileImport } = await import('./useFileImport')

const file = (name: string, type: string, size = 1024): File => {
  const f = new File(['x'], name, { type })
  Object.defineProperty(f, 'size', { value: size })
  return f
}

describe('useFileImport', () => {
  beforeEach(() => {
    loadPdfMock.mockReset()
  })

  it('accepts a valid PDF', async () => {
    loadPdfMock.mockResolvedValue({ pageCount: 3, getPage: vi.fn(), destroy: vi.fn() })
    const { importFiles } = useFileImport()
    const result = await importFiles([file('a.pdf', 'application/pdf')])
    expect(result.accepted).toHaveLength(1)
    expect(result.accepted[0]?.fileName).toBe('a.pdf')
    expect(result.accepted[0]?.pageCount).toBe(3)
    expect(result.rejected).toHaveLength(0)
  })

  it('rejects non-PDF files by extension and MIME', async () => {
    const { importFiles } = useFileImport()
    const result = await importFiles([file('a.docx', 'application/vnd.docx')])
    expect(result.accepted).toHaveLength(0)
    expect(result.rejected[0]?.name).toBe('a.docx')
    expect(result.rejected[0]?.reason).toMatch(/not a pdf/i)
  })

  it('rejects oversized files', async () => {
    const big = file('big.pdf', 'application/pdf', 60 * 1024 * 1024)
    const { importFiles } = useFileImport()
    const result = await importFiles([big])
    expect(result.accepted).toHaveLength(0)
    expect(result.rejected[0]?.reason).toMatch(/50 mb/i)
  })

  it('rejects corrupted PDFs from loadPdf failures', async () => {
    loadPdfMock.mockRejectedValue(new Error('Invalid PDF structure'))
    const { importFiles } = useFileImport()
    const result = await importFiles([file('bad.pdf', 'application/pdf')])
    expect(result.accepted).toHaveLength(0)
    expect(result.rejected[0]?.reason).toMatch(/invalid pdf/i)
  })

  it('classifies password-protected PDFs distinctly', async () => {
    loadPdfMock.mockRejectedValue(new Error('Password required to open'))
    const { importFiles } = useFileImport()
    const result = await importFiles([file('locked.pdf', 'application/pdf')])
    expect(result.rejected[0]?.reason).toMatch(/password/i)
  })

  it('keeps valid files even when others fail', async () => {
    loadPdfMock.mockResolvedValue({ pageCount: 1, destroy: vi.fn() })
    const { importFiles } = useFileImport()
    const result = await importFiles([
      file('ok.pdf', 'application/pdf'),
      file('bad.docx', 'text/plain')
    ])
    expect(result.accepted).toHaveLength(1)
    expect(result.rejected).toHaveLength(1)
  })
})
