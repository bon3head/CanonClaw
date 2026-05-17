// Phase 9 — each of the five views binds to its matching backend endpoint.
import { mount, flushPromises } from '@vue/test-utils'

const mockApi = vi.hoisted(() => ({
  listRuns: vi.fn(() => Promise.resolve({ runs: [] })),
  pendingRuns: vi.fn(() => Promise.resolve({ runs: [] })),
  createRun: vi.fn(() => Promise.resolve({})),
  approveRun: vi.fn(() => Promise.resolve({})),
  getRoutingConfig: vi.fn(() => Promise.resolve({ profiles: {} })),
  putRoutingConfig: vi.fn(() => Promise.resolve({ profiles: {} })),
  classify: vi.fn(() => Promise.resolve({ intent: '', tier: '', mode: '' })),
  listMemoryNodes: vi.fn(() => Promise.resolve({ nodes: [] })),
  engineState: vi.fn(() =>
    Promise.resolve({ active_model: null, vram_total_gb: 8, vram_used_gb: 0 }),
  ),
  listModels: vi.fn(() => Promise.resolve({ models: [] })),
  healthSnapshot: vi.fn(() =>
    Promise.resolve({
      cpu_pct: 0,
      ram_used_mb: 0,
      ram_total_mb: 0,
      load1: 0,
      threads: 0,
      containers: [],
    }),
  ),
  telemetrySocket: vi.fn(() => ({ onmessage: null, onclose: null, close: vi.fn() })),
}))

vi.mock('../src/api/client.js', () => ({ api: mockApi }))

import WorkspaceView from '../src/views/WorkspaceView.vue'
import RouterGatewayView from '../src/views/RouterGatewayView.vue'
import SequenceCommanderView from '../src/views/SequenceCommanderView.vue'
import MemoryVaultView from '../src/views/MemoryVaultView.vue'
import SystemHealthView from '../src/views/SystemHealthView.vue'

beforeEach(() => {
  for (const fn of Object.values(mockApi)) fn.mockClear()
})

test('WorkspaceView loads runs from the runs endpoint', async () => {
  mount(WorkspaceView)
  await flushPromises()
  expect(mockApi.listRuns).toHaveBeenCalled()
})

test('RouterGatewayView loads the routing config', async () => {
  mount(RouterGatewayView)
  await flushPromises()
  expect(mockApi.getRoutingConfig).toHaveBeenCalled()
})

test('SequenceCommanderView loads the pending-approval queue', async () => {
  mount(SequenceCommanderView)
  await flushPromises()
  expect(mockApi.pendingRuns).toHaveBeenCalled()
})

test('MemoryVaultView loads memory nodes', async () => {
  mount(MemoryVaultView)
  await flushPromises()
  expect(mockApi.listMemoryNodes).toHaveBeenCalled()
})

test('SystemHealthView loads engine VRAM state', async () => {
  mount(SystemHealthView)
  await flushPromises()
  expect(mockApi.engineState).toHaveBeenCalled()
})
