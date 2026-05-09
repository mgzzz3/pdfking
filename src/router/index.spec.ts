import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('element-plus', () => ({
  ElMessage: {
    warning: vi.fn(),
    error: vi.fn(),
    success: vi.fn()
  }
}))

import { router } from './index'
import { useDocumentStore } from '@/stores/document'

describe('router', () => {
  beforeEach(async () => {
    setActivePinia(createPinia())
    await router.push('/')
    await router.isReady()
  })

  it('renders home for unknown paths via the catch-all redirect', async () => {
    await router.push('/totally-bogus')
    await router.isReady()
    expect(router.currentRoute.value.name).toBe('home')
  })

  it('redirects /editor to / when no document is loaded', async () => {
    await router.push('/editor')
    await router.isReady()
    expect(router.currentRoute.value.name).toBe('home')
  })

  it('allows /editor when a document has been imported', async () => {
    const store = useDocumentStore()
    store.importSource({
      bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
      pageCount: 1,
      fileName: 'one.pdf'
    })
    await router.push('/editor')
    await router.isReady()
    expect(router.currentRoute.value.name).toBe('editor')
  })
})
