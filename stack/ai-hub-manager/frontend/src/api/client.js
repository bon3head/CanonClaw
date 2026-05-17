// API client — maps UI actions onto the FastAPI backend's /api/v1 surface.
// Same-origin paths: in dev Vite proxies them, in prod the backend serves
// both the SPA and the API, so a relative base always resolves correctly.
const BASE = '/api/v1'

async function getJSON(path) {
  const res = await fetch(`${BASE}${path}`)
  if (!res.ok) throw new Error(`GET ${path} -> ${res.status}`)
  return res.json()
}

async function sendJSON(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body == null ? undefined : JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}`)
  return res.json()
}

function wsURL(path) {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${location.host}${BASE}${path}`
}

export const api = {
  // health + telemetry
  healthSnapshot: () => getJSON('/health/snapshot'),
  telemetrySocket: () => new WebSocket(wsURL('/telemetry/stream')),

  // memory vault (Qdrant nodes)
  listMemoryNodes: (collection) =>
    getJSON(`/memory/nodes?collection=${encodeURIComponent(collection)}`),
  patchMemoryNode: (id, collection, payload) =>
    sendJSON(
      'PATCH',
      `/memory/nodes/${id}?collection=${encodeURIComponent(collection)}`,
      { payload },
    ),

  // router gateway (LiteLLM routing profiles + SLM classify)
  getRoutingConfig: () => getJSON('/routing/config'),
  putRoutingConfig: (config) => sendJSON('PUT', '/routing/config', config),
  classify: (message) => sendJSON('POST', '/routing/classify', { message }),

  // guard / sandbox runs + HITL
  listRuns: () => getJSON('/runs'),
  pendingRuns: () => getJSON('/runs/pending'),
  getRun: (id) => getJSON(`/runs/${id}`),
  runPayload: (id) => getJSON(`/runs/${id}/payload`),
  createRun: (model_tag, prompt) =>
    sendJSON('POST', '/runs', { model_tag, prompt }),
  approveRun: (id, decision) =>
    sendJSON('POST', `/runs/${id}/approve`, decision),
  runLogSocket: (id) => new WebSocket(wsURL(`/runs/${id}/logs`)),

  // engine (static inventory + VRAM state + hot-swap)
  listModels: () => getJSON('/engine/models'),
  engineState: () => getJSON('/engine/state'),
  hotswap: (model_tag) => sendJSON('POST', '/engine/hotswap', { model_tag }),

  // sequences (ordered run chains)
  createSequence: (run_ids) => sendJSON('POST', '/sequences', { run_ids }),
  getSequence: (id) => getJSON(`/sequences/${id}`),
}
