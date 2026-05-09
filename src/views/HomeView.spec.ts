import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import HomeView from './HomeView.vue'
import ImportDropZone from '@/components/ImportDropZone.vue'

describe('HomeView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  const mountHome = () =>
    mount(HomeView, {
      global: {
        stubs: {
          ImportDropZone: { template: '<div data-testid="import-drop-zone"></div>' }
        }
      }
    })

  it('renders the application title', () => {
    const wrapper = mountHome()
    expect(wrapper.text()).toContain('PDF King')
  })

  it('renders a tagline mentioning PDF editing', () => {
    const wrapper = mountHome()
    const text = wrapper.text().toLowerCase()
    expect(text).toMatch(/pdf/)
    expect(text).toMatch(/edit|merge|modify/)
  })

  it('sets document.title to "PDF King" on mount', () => {
    mountHome()
    expect(document.title).toBe('PDF King')
  })

  it('mounts an ImportDropZone component', () => {
    const wrapper = mount(HomeView)
    expect(wrapper.findComponent(ImportDropZone).exists()).toBe(true)
  })

  it('renders a file-picker trigger button', () => {
    const wrapper = mountHome()
    expect(wrapper.find('[data-testid="import-button"]').exists()).toBe(true)
  })
})
