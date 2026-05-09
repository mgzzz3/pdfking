import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ImportDropZone from './ImportDropZone.vue'

// Note: jsdom + @vueuse/core's useDropZone do not cooperate well with synthetic DragEvents
// (dataTransfer.files cannot be reliably populated). Real drag-drop behavior is exercised
// in tests/e2e/editor.spec.ts. Here we cover structure and the disabled-state contract.

describe('ImportDropZone', () => {
  it('renders a drop target with a click-to-open hint', () => {
    const wrapper = mount(ImportDropZone)
    expect(wrapper.find('[data-testid="import-drop-zone"]').exists()).toBe(true)
    expect(wrapper.text().toLowerCase()).toContain('drop')
  })

  it('applies the disabled style when disabled prop is true', () => {
    const wrapper = mount(ImportDropZone, { props: { disabled: true } })
    expect(
      wrapper.find('[data-testid="import-drop-zone"]').classes()
    ).toContain('drop-zone--disabled')
  })

  it('exposes an openPicker method for parents to trigger the file dialog', () => {
    const wrapper = mount(ImportDropZone)
    expect(typeof (wrapper.vm as unknown as { openPicker: () => void }).openPicker).toBe(
      'function'
    )
  })
})
