// Phase 11 — WorkspaceView's run-detail panel surfaces a finished run's crash
// dump (exit_code + stderr), fetches its generated payload via api.runPayload,
// and embeds the live RunLogConsole.
import { mount, flushPromises } from '@vue/test-utils'

const mockApi = vi.hoisted(() => ({
  listRuns: vi.fn(),
  createRun: vi.fn(() => Promise.resolve({})),
  runPayload: vi.fn(),
  runLogSocket: vi.fn(() => ({ onmessage: null, onclose: null, close: vi.fn() })),
}))
vi.mock('../src/api/client.js', () => ({ api: mockApi }))

import WorkspaceView from '../src/views/WorkspaceView.vue'
import RunLogConsole from '../src/components/RunLogConsole.vue'

const FAILED_RUN = {
  id: 'run-xyz',
  model_tag: 'qwen2.5-coder:7b',
  status: 'failed',
  exit_code: 1,
  stderr: 'Segmentation fault (core dumped)',
  error_type: 'sandbox_failure',
}
const DONE_RUN = {
  id: 'run-ok',
  model_tag: 'qwen2.5-coder:7b',
  status: 'done',
  exit_code: 0,
  stderr: '',
  error_type: null,
}

beforeEach(() => {
  mockApi.listRuns.mockReset()
  mockApi.listRuns.mockResolvedValue({ runs: [FAILED_RUN] })
  mockApi.runPayload.mockReset()
  mockApi.runPayload.mockResolvedValue({ payload: 'GENERATED_EXPLOIT_AST' })
})

test('shows exit_code and stderr when a failed run is selected', async () => {
  const wrapper = mount(WorkspaceView)
  await flushPromises()
  await wrapper.find('tbody tr').trigger('click')
  await flushPromises()
  const text = wrapper.text()
  expect(text).toContain('1') // exit_code
  expect(text).toContain('Segmentation fault (core dumped)') // stderr
  expect(text).toContain('sandbox_failure') // structured error type
})

test('shows the crash dump for a done run with exit_code 0', async () => {
  mockApi.listRuns.mockResolvedValue({ runs: [DONE_RUN] })
  const wrapper = mount(WorkspaceView)
  await flushPromises()
  await wrapper.find('tbody tr').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('0') // exit_code 0
})

test('fetches the run payload via api.runPayload and embeds RunLogConsole', async () => {
  const wrapper = mount(WorkspaceView)
  await flushPromises()
  await wrapper.find('tbody tr').trigger('click')
  await flushPromises()
  expect(mockApi.runPayload).toHaveBeenCalledWith('run-xyz')
  expect(wrapper.text()).toContain('GENERATED_EXPLOIT_AST')
  expect(wrapper.findComponent(RunLogConsole).exists()).toBe(true)
})
