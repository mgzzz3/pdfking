import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import TextAnnotation from './TextAnnotation.vue'
import { useDocumentStore, type TextAnnotation as TextAnnotationT } from '@/stores/document'

const seedAnn = (overrides: Partial<TextAnnotationT> = {}): TextAnnotationT => ({
  id: 'a1',
  kind: 'text',
  x: 100,
  y: 100,
  text: '',
  fontSize: 14,
  color: '#000000',
  ...overrides
})

const seed = (ann: TextAnnotationT) => {
  setActivePinia(createPinia())
  const store = useDocumentStore()
  store.importSource({
    bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
    pageCount: 1,
    fileName: 'a.pdf'
  })
  const pageId = store.pages[0]!.id
  store.annotations[pageId] = [ann]
  return { store, pageId }
}

describe('TextAnnotation', () => {
  beforeEach(() => {
    // No shared module state to reset.
  })

  it('commits non-Latin (CJK) text to the store on blur — no rejection', async () => {
    const ann = seedAnn()
    const { store, pageId } = seed(ann)
    const w = mount(TextAnnotation, {
      props: {
        pageId,
        annotation: ann,
        screenX: 50,
        screenY: 60
      },
      attachTo: document.body
    })
    const input = w.find('input').element as HTMLInputElement
    input.value = '你好世界'
    input.dispatchEvent(new Event('input'))
    await w.vm.$nextTick()
    input.dispatchEvent(new Event('blur'))
    await w.vm.$nextTick()
    const stored = store.annotations[pageId]?.[0]
    expect(stored?.kind).toBe('text')
    if (stored?.kind !== 'text') return
    expect(stored.text).toBe('你好世界')
    w.unmount()
  })

  it('discards an empty annotation on blur', async () => {
    const ann = seedAnn()
    const { store, pageId } = seed(ann)
    const w = mount(TextAnnotation, {
      props: {
        pageId,
        annotation: ann,
        screenX: 50,
        screenY: 60
      },
      attachTo: document.body
    })
    const input = w.find('input').element as HTMLInputElement
    input.value = '   '
    input.dispatchEvent(new Event('input'))
    await w.vm.$nextTick()
    input.dispatchEvent(new Event('blur'))
    await w.vm.$nextTick()
    expect(store.annotations[pageId]?.length ?? 0).toBe(0)
    w.unmount()
  })

  it('commits Latin-1 text to the store on blur', async () => {
    const ann = seedAnn()
    const { store, pageId } = seed(ann)
    const w = mount(TextAnnotation, {
      props: {
        pageId,
        annotation: ann,
        screenX: 50,
        screenY: 60
      },
      attachTo: document.body
    })
    const input = w.find('input').element as HTMLInputElement
    input.value = 'Hello'
    input.dispatchEvent(new Event('input'))
    await w.vm.$nextTick()
    input.dispatchEvent(new Event('blur'))
    await w.vm.$nextTick()
    const stored = store.annotations[pageId]?.[0]
    if (stored?.kind !== 'text') throw new Error('expected text')
    expect(stored.text).toBe('Hello')
    w.unmount()
  })
})
