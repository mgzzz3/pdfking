import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const dialogState: {
  onChangeCb: ((files: FileList | null) => void) | null
  onCancelCb: (() => void) | null
  open: ReturnType<typeof vi.fn>
  reset: ReturnType<typeof vi.fn>
} = {
  onChangeCb: null,
  onCancelCb: null,
  open: vi.fn(),
  reset: vi.fn()
}

vi.mock('@vueuse/core', () => ({
  useFileDialog: () => ({
    open: dialogState.open,
    reset: dialogState.reset,
    onChange: (cb: (files: FileList | null) => void) => {
      dialogState.onChangeCb = cb
    },
    onCancel: (cb: () => void) => {
      dialogState.onCancelCb = cb
    }
  })
}))

const validateMock = vi.fn()
vi.mock('@/composables/useImageFile', () => ({
  validateImageFile: (...args: unknown[]) => validateMock(...args)
}))

const messageError = vi.fn()
vi.mock('element-plus', () => ({
  ElMessage: {
    error: (...args: unknown[]) => messageError(...args)
  }
}))

const { default: AnnotationToolbar } = await import('./AnnotationToolbar.vue')
const { useAnnotationTool } = await import('@/composables/useAnnotationTool')

const fileList = (file: File): FileList =>
  ({
    0: file,
    length: 1,
    item: (i: number) => (i === 0 ? file : null)
  }) as unknown as FileList

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

describe('AnnotationToolbar', () => {
  beforeEach(() => {
    const { activeTool, color, strokeWidth, fontSize, pendingImage, whiteoutFill } =
      useAnnotationTool()
    activeTool.value = 'select'
    color.value = '#FFEB3B'
    strokeWidth.value = 2
    fontSize.value = 14
    pendingImage.value = null
    whiteoutFill.value = '#FFFFFF'
    dialogState.open.mockReset()
    dialogState.reset.mockReset()
    dialogState.onChangeCb = null
    dialogState.onCancelCb = null
    validateMock.mockReset()
    messageError.mockReset()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('renders the six standard tools including image and whiteout', () => {
    const wrapper = mount(AnnotationToolbar)
    expect(wrapper.find('[data-testid="annotation-tool-select"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="annotation-tool-text"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="annotation-tool-highlight"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="annotation-tool-draw"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="annotation-tool-image"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="annotation-tool-whiteout"]').exists()).toBe(true)
  })

  it('marks the active tool with aria-pressed=true', async () => {
    const wrapper = mount(AnnotationToolbar)
    const { activeTool } = useAnnotationTool()
    expect(
      wrapper.find('[data-testid="annotation-tool-select"]').attributes('aria-pressed')
    ).toBe('true')
    await wrapper.find('[data-testid="annotation-tool-text"]').trigger('click')
    expect(activeTool.value).toBe('text')
    expect(
      wrapper.find('[data-testid="annotation-tool-text"]').attributes('aria-pressed')
    ).toBe('true')
  })

  it('shows the stroke control only for the draw tool', async () => {
    const wrapper = mount(AnnotationToolbar)
    expect(wrapper.find('[data-testid="annotation-stroke-field"]').exists()).toBe(false)
    const { activeTool } = useAnnotationTool()
    activeTool.value = 'draw'
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-testid="annotation-stroke-field"]').exists()).toBe(true)
  })

  it('shows the font-size control only for the text tool', async () => {
    const wrapper = mount(AnnotationToolbar)
    expect(wrapper.find('[data-testid="annotation-font-field"]').exists()).toBe(false)
    const { activeTool } = useAnnotationTool()
    activeTool.value = 'text'
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-testid="annotation-font-field"]').exists()).toBe(true)
  })

  it('hides the color field when the image tool is active', async () => {
    const wrapper = mount(AnnotationToolbar)
    expect(wrapper.find('[data-testid="annotation-color-field"]').exists()).toBe(true)
    await wrapper.find('[data-testid="annotation-tool-image"]').trigger('click')
    expect(wrapper.find('[data-testid="annotation-color-field"]').exists()).toBe(false)
  })

  it('opens the file picker when the image tool is selected', async () => {
    const wrapper = mount(AnnotationToolbar)
    await wrapper.find('[data-testid="annotation-tool-image"]').trigger('click')
    expect(dialogState.open).toHaveBeenCalledTimes(1)
    const { activeTool } = useAnnotationTool()
    expect(activeTool.value).toBe('image')
  })

  it('reverts active tool to previous when the picker is cancelled', async () => {
    const wrapper = mount(AnnotationToolbar)
    const { activeTool } = useAnnotationTool()
    activeTool.value = 'highlight'
    await wrapper.vm.$nextTick()
    await wrapper.find('[data-testid="annotation-tool-image"]').trigger('click')
    expect(activeTool.value).toBe('image')
    dialogState.onCancelCb?.()
    await wrapper.vm.$nextTick()
    expect(activeTool.value).toBe('highlight')
  })

  it('stores the validated payload as pendingImage on a successful pick', async () => {
    const payload = {
      bytes: new Uint8Array([0x89, 0x50]),
      mimeType: 'image/png' as const,
      naturalWidth: 100,
      naturalHeight: 50
    }
    validateMock.mockResolvedValue({ ok: true, payload })
    const wrapper = mount(AnnotationToolbar)
    await wrapper.find('[data-testid="annotation-tool-image"]').trigger('click')
    const file = new File([new Uint8Array([0x89, 0x50])], 'a.png', { type: 'image/png' })
    dialogState.onChangeCb?.(fileList(file))
    await flush()
    const { pendingImage, activeTool } = useAnnotationTool()
    expect(pendingImage.value).toEqual(payload)
    expect(activeTool.value).toBe('image')
    expect(wrapper.find('[data-testid="annotation-image-pending"]').exists()).toBe(true)
  })

  it('shows an error and reverts when validation fails', async () => {
    validateMock.mockResolvedValue({
      ok: false,
      error: { code: 'unsupported-format', message: 'bad format' }
    })
    const wrapper = mount(AnnotationToolbar)
    const { activeTool, pendingImage } = useAnnotationTool()
    activeTool.value = 'text'
    await wrapper.vm.$nextTick()
    await wrapper.find('[data-testid="annotation-tool-image"]').trigger('click')
    const file = new File([new Uint8Array([1, 2, 3])], 'x.gif', { type: 'image/gif' })
    dialogState.onChangeCb?.(fileList(file))
    await flush()
    expect(messageError).toHaveBeenCalledWith('bad format')
    expect(pendingImage.value).toBeNull()
    expect(activeTool.value).toBe('text')
  })

  it('clears pendingImage when switching to a different tool', async () => {
    const wrapper = mount(AnnotationToolbar)
    const { pendingImage } = useAnnotationTool()
    pendingImage.value = {
      bytes: new Uint8Array([0]),
      mimeType: 'image/png',
      naturalWidth: 1,
      naturalHeight: 1
    }
    await wrapper.find('[data-testid="annotation-tool-text"]').trigger('click')
    expect(pendingImage.value).toBeNull()
  })

  describe('whiteout tool', () => {
    it('selecting the whiteout tool sets active and clears other tool state', async () => {
      const wrapper = mount(AnnotationToolbar)
      const { activeTool, pendingImage } = useAnnotationTool()
      activeTool.value = 'text'
      await wrapper.vm.$nextTick()
      pendingImage.value = {
        bytes: new Uint8Array([0]),
        mimeType: 'image/png',
        naturalWidth: 1,
        naturalHeight: 1
      }
      await wrapper.find('[data-testid="annotation-tool-whiteout"]').trigger('click')
      expect(activeTool.value).toBe('whiteout')
      expect(pendingImage.value).toBeNull()
    })

    it('shows a fill-color picker bound to whiteoutFill, defaulted to white', async () => {
      const wrapper = mount(AnnotationToolbar)
      await wrapper.find('[data-testid="annotation-tool-whiteout"]').trigger('click')
      const colorInput = wrapper.find('[data-testid="annotation-whiteout-fill"]')
      expect(colorInput.exists()).toBe(true)
      expect((colorInput.element as HTMLInputElement).value.toLowerCase()).toBe('#ffffff')
    })

    it('hides the default color, stroke, and font-size controls when whiteout is active', async () => {
      const wrapper = mount(AnnotationToolbar)
      await wrapper.find('[data-testid="annotation-tool-whiteout"]').trigger('click')
      expect(wrapper.find('[data-testid="annotation-color-field"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="annotation-stroke-field"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="annotation-font-field"]').exists()).toBe(false)
    })

    it('picking a new whiteout color updates the whiteoutFill state', async () => {
      const wrapper = mount(AnnotationToolbar)
      const { whiteoutFill } = useAnnotationTool()
      await wrapper.find('[data-testid="annotation-tool-whiteout"]').trigger('click')
      const colorInput = wrapper.find('[data-testid="annotation-whiteout-fill"]')
      ;(colorInput.element as HTMLInputElement).value = '#ffcc00'
      await colorInput.trigger('input')
      expect(whiteoutFill.value.toLowerCase()).toBe('#ffcc00')
    })
  })

})
