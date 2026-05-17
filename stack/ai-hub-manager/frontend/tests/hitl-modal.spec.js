// Phase 9 — HITL modal: the human override gate component.
import { mount } from '@vue/test-utils'
import HitlModal from '../src/components/HitlModal.vue'

const run = { id: 'r1', model_tag: 'qwen2.5-coder:7b', prompt: 'scan target' }

test('renders the SYSTEM PAUSED HUMAN OVERRIDE REQUIRED banner', () => {
  const wrapper = mount(HitlModal, { props: { run } })
  const text = wrapper.text()
  expect(text).toContain('SYSTEM PAUSED')
  expect(text).toContain('HUMAN OVERRIDE REQUIRED')
})

test('shows the prompt the operator is being asked to approve', () => {
  const wrapper = mount(HitlModal, { props: { run } })
  expect(wrapper.text()).toContain('scan target')
})

test('emits approve when the approve control is clicked', async () => {
  const wrapper = mount(HitlModal, { props: { run } })
  await wrapper.get('[data-test="approve"]').trigger('click')
  expect(wrapper.emitted('approve')).toBeTruthy()
})

test('emits reject when the reject control is clicked', async () => {
  const wrapper = mount(HitlModal, { props: { run } })
  await wrapper.get('[data-test="reject"]').trigger('click')
  expect(wrapper.emitted('reject')).toBeTruthy()
})
