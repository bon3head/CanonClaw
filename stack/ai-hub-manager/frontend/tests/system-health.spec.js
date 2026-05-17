// Phase 11 — SystemHealthView streams real-time telemetry frames over a
// WebSocket, measures API request latency, and derives Ollama daemon status
// from the frame's container list.
import { mount, flushPromises } from '@vue/test-utils'

function makeFakeSocket() {
  return { onmessage: null, onclose: null, close: vi.fn() }
}

const sockets = []
const mockApi = vi.hoisted(() => ({
  engineState: vi.fn(() =>
    Promise.resolve({ active_model: 'qwen2.5-coder:7b', vram_total_gb: 8, vram_used_gb: 5 }),
  ),
  healthSnapshot: vi.fn(() =>
    Promise.resolve({
      cpu_pct: 0, ram_used_mb: 0, ram_total_mb: 0, load1: 0, threads: 0, containers: [],
    }),
  ),
  listModels: vi.fn(() => Promise.resolve({ models: [] })),
  telemetrySocket: vi.fn(),
}))
vi.mock('../src/api/client.js', () => ({ api: mockApi }))

import SystemHealthView from '../src/views/SystemHealthView.vue'

const FRAME = {
  ts: 1700000000,
  health: {
    cpu_pct: 42,
    ram_used_mb: 8000,
    ram_total_mb: 32000,
    load1: 1.5,
    threads: 100,
    containers: [{ name: 'antonio-ollama', status: 'Up 3 hours', mem_mb: 4200 }],
  },
  metrics: {},
  spend: {},
}

beforeEach(() => {
  sockets.length = 0
  for (const fn of Object.values(mockApi)) fn.mockClear()
  mockApi.telemetrySocket.mockImplementation(() => {
    const s = makeFakeSocket()
    sockets.push(s)
    return s
  })
})

test('connects the telemetry socket and renders real-time load frames', async () => {
  const wrapper = mount(SystemHealthView)
  await flushPromises()
  expect(mockApi.telemetrySocket).toHaveBeenCalled()
  sockets[0].onmessage({ data: JSON.stringify(FRAME) })
  await flushPromises()
  expect(wrapper.text()).toContain('1.5') // live load1 from the streamed frame
})

test('measures and displays request latency in milliseconds', async () => {
  const wrapper = mount(SystemHealthView)
  await flushPromises()
  expect(wrapper.text().toLowerCase()).toContain('latency')
  expect(wrapper.text()).toMatch(/\d+\s*ms/i)
})

test('surfaces Ollama daemon status from the telemetry frame container list', async () => {
  const wrapper = mount(SystemHealthView)
  await flushPromises()
  sockets[0].onmessage({ data: JSON.stringify(FRAME) })
  await flushPromises()
  expect(wrapper.text()).toContain('Up 3 hours')
})
