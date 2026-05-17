<script setup>
// System Health — VRAM allocation, host load, and the resident-model status
// for the single 8GB GPU. A telemetry WebSocket pushes live host frames every
// 2s; refresh() also times its own API round-trip to surface request latency.
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { api } from '../api/client.js'

const engine = ref(null)
const health = ref(null)
const models = ref([])
const error = ref('')
const frame = ref(null) // latest live telemetry frame
const latencyMs = ref(null) // measured API round-trip latency
let socket = null

// Ollama daemon status, derived from the live frame's container list.
const ollamaStatus = computed(() => {
  const containers = frame.value?.health?.containers || []
  const ollama = containers.find(
    (c) => c.name && c.name.toLowerCase().includes('ollama'),
  )
  return ollama ? ollama.status : 'offline'
})

async function refresh() {
  error.value = ''
  const started = performance.now()
  try {
    // three independent reads — issue them concurrently
    const [engineData, healthData, modelsData] = await Promise.all([
      api.engineState(),
      api.healthSnapshot(),
      api.listModels(),
    ])
    engine.value = engineData
    health.value = healthData
    models.value = modelsData.models
    latencyMs.value = Math.round(performance.now() - started)
  } catch (e) {
    error.value = String(e)
  }
}

function connectTelemetry() {
  socket = api.telemetrySocket()
  socket.onmessage = (event) => {
    frame.value = JSON.parse(event.data)
  }
}

onMounted(() => {
  refresh()
  connectTelemetry()
})

onBeforeUnmount(() => {
  if (socket) socket.close()
})
</script>

<template>
  <section class="view">
    <h1 class="view__title">// SYSTEM HEALTH</h1>
    <p class="view__sub">VRAM allocation, host load &amp; Ollama status.</p>

    <button class="refresh" @click="refresh">REFRESH</button>
    <p v-if="error" class="err">{{ error }}</p>

    <div class="card">
      <h2 class="card__title">LIVE TELEMETRY</h2>
      <p>request latency: {{ latencyMs == null ? '—' : latencyMs }} ms</p>
      <p>Ollama daemon: {{ ollamaStatus }}</p>
      <template v-if="frame">
        <p>live CPU: {{ frame.health.cpu_pct }}%</p>
        <p>live load1: {{ frame.health.load1 }}</p>
      </template>
      <p v-else>awaiting first telemetry frame&hellip;</p>
    </div>

    <div v-if="engine" class="card">
      <h2 class="card__title">GPU / VRAM</h2>
      <p>active model: {{ engine.active_model || 'none' }}</p>
      <p>VRAM: {{ engine.vram_used_gb }} / {{ engine.vram_total_gb }} GB</p>
    </div>

    <div v-if="health" class="card">
      <h2 class="card__title">HOST</h2>
      <p>CPU: {{ health.cpu_pct }}%</p>
      <p>
        RAM: {{ Math.round(health.ram_used_mb) }} /
        {{ Math.round(health.ram_total_mb) }} MB
      </p>
      <p>load1: {{ health.load1 }}</p>
    </div>

    <div class="card">
      <h2 class="card__title">INVENTORY</h2>
      <ul>
        <li v-for="m in models" :key="m.tag">
          {{ m.tag }} &mdash; {{ m.vram_gb }} GB
        </li>
        <li v-if="!models.length">inventory empty</li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.view__title {
  color: var(--color-accent);
  font-family: var(--ide-font);
}

.refresh {
  background: var(--color-accent);
  color: var(--color-background);
  box-shadow: var(--win95-shadow);
  padding: var(--primitive-spacing-xs) var(--primitive-spacing-md);
  margin-bottom: var(--primitive-spacing-md);
}

.card {
  border: 1px solid var(--color-border);
  margin-bottom: var(--primitive-spacing-sm);
  padding: var(--primitive-spacing-sm);
}

.card__title {
  color: var(--color-link);
  font-family: var(--ide-font);
  margin: 0 0 var(--primitive-spacing-xs);
}

.err {
  color: var(--color-error);
}
</style>
