// Phase 11 — RunLogConsole streams one run's logs over a WebSocket. The backend
// replays the Redis ring buffer on connect ({type:"log"} lines terminated by a
// {type:"replay_complete"} marker), then tails live lines. On socket close the
// console reconnects and the backend re-replays the buffer.
import { mount, flushPromises } from '@vue/test-utils'

// A controllable fake WebSocket: tests drive its handlers by hand.
function makeFakeSocket() {
  return { onmessage: null, onclose: null, onopen: null, close: vi.fn() }
}

const sockets = []
const mockApi = vi.hoisted(() => ({ runLogSocket: vi.fn() }))
vi.mock('../src/api/client.js', () => ({ api: mockApi }))

import RunLogConsole from '../src/components/RunLogConsole.vue'

beforeEach(() => {
  sockets.length = 0
  mockApi.runLogSocket.mockReset()
  mockApi.runLogSocket.mockImplementation(() => {
    const s = makeFakeSocket()
    sockets.push(s)
    return s
  })
})

function emit(socket, obj) {
  socket.onmessage({ data: JSON.stringify(obj) })
}

test('opens a log socket for the run id on mount', () => {
  mount(RunLogConsole, { props: { runId: 'r1' } })
  expect(mockApi.runLogSocket).toHaveBeenCalledWith('r1')
})

test('renders replayed lines and tails new lines after replay_complete', async () => {
  const wrapper = mount(RunLogConsole, { props: { runId: 'r1' } })
  emit(sockets[0], { type: 'log', line: 'boot sequence' })
  emit(sockets[0], { type: 'replay_complete' })
  emit(sockets[0], { type: 'log', line: 'live tail line' })
  await flushPromises()
  expect(wrapper.text()).toContain('boot sequence')
  expect(wrapper.text()).toContain('live tail line')
})

test('reconnects on socket close and re-renders the replayed ring buffer', async () => {
  const wrapper = mount(RunLogConsole, { props: { runId: 'r1' } })
  emit(sockets[0], { type: 'log', line: 'first connection' })
  sockets[0].onclose()
  await flushPromises()
  expect(mockApi.runLogSocket).toHaveBeenCalledTimes(2)
  emit(sockets[1], { type: 'log', line: 'replayed after reconnect' })
  await flushPromises()
  expect(wrapper.text()).toContain('replayed after reconnect')
})

test('closes the socket and does not reconnect after unmount', () => {
  const wrapper = mount(RunLogConsole, { props: { runId: 'r1' } })
  const first = sockets[0]
  wrapper.unmount()
  expect(first.close).toHaveBeenCalled()
  first.onclose()
  expect(mockApi.runLogSocket).toHaveBeenCalledTimes(1)
})
