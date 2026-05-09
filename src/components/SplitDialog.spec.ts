import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SplitDialog from './SplitDialog.vue'

const stubs = {
  ElDialog: {
    template: '<div data-stub="el-dialog"><slot /><slot name="footer" /></div>'
  },
  ElButton: {
    template: '<button v-bind="$attrs"><slot /></button>'
  }
}

const mountDialog = (pageCount: number) =>
  mount(SplitDialog, {
    props: { visible: true, pageCount },
    global: { stubs }
  })

describe('SplitDialog', () => {
  it('emits confirm with the entered range when valid', async () => {
    const wrapper = mountDialog(5)
    await wrapper.find('[data-testid="split-from"]').setValue(2)
    await wrapper.find('[data-testid="split-to"]').setValue(3)
    await wrapper.find('[data-testid="split-confirm"]').trigger('click')
    expect(wrapper.emitted('confirm')).toEqual([[{ from: 2, to: 3 }]])
    expect(wrapper.emitted('update:visible')).toEqual([[false]])
  })

  it('shows an in-place error when from > to', async () => {
    const wrapper = mountDialog(5)
    await wrapper.find('[data-testid="split-from"]').setValue(4)
    await wrapper.find('[data-testid="split-to"]').setValue(2)
    await wrapper.find('[data-testid="split-confirm"]').trigger('click')
    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(wrapper.find('[data-testid="split-error"]').exists()).toBe(true)
  })

  it('shows an in-place error when range is out of bounds', async () => {
    const wrapper = mountDialog(5)
    await wrapper.find('[data-testid="split-from"]').setValue(1)
    await wrapper.find('[data-testid="split-to"]').setValue(99)
    await wrapper.find('[data-testid="split-confirm"]').trigger('click')
    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(wrapper.find('[data-testid="split-error"]').text()).toMatch(/between/i)
  })

  it('emits update:visible(false) on cancel without confirming', async () => {
    const wrapper = mountDialog(5)
    await wrapper.find('[data-testid="split-cancel"]').trigger('click')
    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(wrapper.emitted('update:visible')).toEqual([[false]])
  })
})
