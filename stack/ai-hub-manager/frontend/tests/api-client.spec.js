// Phase 9 — the API client maps UI actions to backend v1 endpoints.
import { api } from '../src/api/client.js'

beforeEach(() => {
  global.fetch = vi.fn(() =>
    Promise.resolve({ ok: true, json: () => Promise.resolve({}) }),
  )
})

test('createRun POSTs model_tag + prompt to /api/v1/runs', async () => {
  await api.createRun('qwen2.5-coder:7b', 'scan')
  const [url, opts] = global.fetch.mock.calls[0]
  expect(url).toBe('/api/v1/runs')
  expect(opts.method).toBe('POST')
  expect(JSON.parse(opts.body)).toEqual({
    model_tag: 'qwen2.5-coder:7b',
    prompt: 'scan',
  })
})

test('healthSnapshot GETs /api/v1/health/snapshot', async () => {
  await api.healthSnapshot()
  expect(global.fetch.mock.calls[0][0]).toBe('/api/v1/health/snapshot')
})

test('approveRun POSTs the decision to the run approve endpoint', async () => {
  await api.approveRun('r1', { approve: true, operator_id: 'op1' })
  const [url, opts] = global.fetch.mock.calls[0]
  expect(url).toBe('/api/v1/runs/r1/approve')
  expect(opts.method).toBe('POST')
  expect(JSON.parse(opts.body)).toEqual({ approve: true, operator_id: 'op1' })
})

test('listMemoryNodes passes the collection as a query param', async () => {
  await api.listMemoryNodes('nexus')
  expect(global.fetch.mock.calls[0][0]).toBe(
    '/api/v1/memory/nodes?collection=nexus',
  )
})

test('runPayload GETs the payload artifact for a run', async () => {
  await api.runPayload('r1')
  expect(global.fetch.mock.calls[0][0]).toBe('/api/v1/runs/r1/payload')
})

test('a non-ok response rejects', async () => {
  global.fetch = vi.fn(() =>
    Promise.resolve({ ok: false, status: 500, json: () => Promise.resolve({}) }),
  )
  await expect(api.healthSnapshot()).rejects.toThrow()
})
