<script setup>
// Workspace — the main dashboard: launch sandbox runs, watch their lifecycle.
import { ref, onMounted } from 'vue'
import { api } from '../api/client.js'
import RunLogConsole from '../components/RunLogConsole.vue'

const runs = ref([])
const modelTag = ref('qwen2.5-coder:7b')
const prompt = ref('')
const error = ref('')
const selectedRun = ref(null)
const payload = ref('')
const payloadError = ref('')

async function loadRuns() {
  error.value = ''
  try {
    runs.value = (await api.listRuns()).runs
  } catch (e) {
    error.value = String(e)
  }
}

async function launch() {
  if (!prompt.value.trim()) return
  try {
    await api.createRun(modelTag.value, prompt.value)
    prompt.value = ''
    await loadRuns()
  } catch (e) {
    error.value = String(e)
  }
}

// Open the run-detail panel: surface the crash dump and pull the generated
// payload artifact. A missing payload (404 before generation) is non-fatal.
async function selectRun(run) {
  selectedRun.value = run
  payload.value = ''
  payloadError.value = ''
  try {
    payload.value = (await api.runPayload(run.id)).payload
  } catch (e) {
    payloadError.value = String(e)
  }
}

onMounted(loadRuns)
</script>

<template>
  <section class="view">
    <h1 class="view__title">// WORKSPACE</h1>
    <p class="view__sub">Vulnerability reports &amp; sandbox test execution.</p>

    <form class="launch" @submit.prevent="launch">
      <input v-model="modelTag" aria-label="model tag" placeholder="model tag" />
      <textarea
        v-model="prompt"
        aria-label="prompt"
        placeholder="exploit / fuzzing prompt"
        rows="3"
      />
      <button type="submit">LAUNCH RUN</button>
    </form>

    <p v-if="error" class="err">{{ error }}</p>

    <table class="runs">
      <thead>
        <tr>
          <th>ID</th>
          <th>MODEL</th>
          <th>STATUS</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="r in runs"
          :key="r.id"
          class="runs__row"
          @click="selectRun(r)"
        >
          <td>{{ r.id }}</td>
          <td>{{ r.model_tag }}</td>
          <td>{{ r.status }}</td>
        </tr>
        <tr v-if="!runs.length">
          <td colspan="3">no runs</td>
        </tr>
      </tbody>
    </table>

    <aside v-if="selectedRun" class="detail">
      <div class="detail__head">
        <h2 class="detail__title">// RUN {{ selectedRun.id }}</h2>
        <button class="detail__close" @click="selectedRun = null">CLOSE</button>
      </div>
      <p class="detail__meta">status: {{ selectedRun.status }}</p>

      <div
        v-if="['done', 'failed'].includes(selectedRun.status)"
        class="detail__crash"
      >
        <h3 class="detail__h3">CRASH DUMP</h3>
        <p>exit code: {{ selectedRun.exit_code }}</p>
        <p v-if="selectedRun.error_type">
          error type: {{ selectedRun.error_type }}
        </p>
        <pre class="detail__stderr">{{ selectedRun.stderr || '(no stderr)' }}</pre>
      </div>

      <h3 class="detail__h3">GENERATED PAYLOAD</h3>
      <pre class="detail__payload">{{
        payload || payloadError || '(no payload)'
      }}</pre>

      <h3 class="detail__h3">LOG STREAM</h3>
      <RunLogConsole :key="selectedRun.id" :run-id="selectedRun.id" />
    </aside>
  </section>
</template>

<style scoped>
.view__title {
  color: var(--color-accent);
  font-family: var(--ide-font);
}

.view__sub {
  color: var(--color-foreground);
}

.launch {
  display: flex;
  flex-direction: column;
  gap: var(--primitive-spacing-sm);
  max-width: 520px;
  margin-bottom: var(--primitive-spacing-md);
}

.launch button {
  background: var(--color-accent);
  color: var(--color-background);
  box-shadow: var(--win95-shadow);
  padding: var(--primitive-spacing-sm);
}

.err {
  color: var(--color-error);
}

.runs {
  border-collapse: collapse;
  width: 100%;
}

.runs th,
.runs td {
  border: 1px solid var(--color-border);
  padding: var(--primitive-spacing-xs);
  text-align: left;
}

.runs th {
  color: var(--color-accent);
}

.runs__row {
  cursor: pointer;
}

.detail {
  border: 1px solid var(--color-border);
  display: block;
  margin-top: var(--primitive-spacing-md);
  padding: var(--primitive-spacing-sm);
}

.detail__head {
  align-items: center;
  display: flex;
  justify-content: space-between;
}

.detail__title {
  color: var(--color-accent);
  font-family: var(--ide-font);
  margin: 0;
}

.detail__close {
  background: var(--color-surface);
  box-shadow: var(--win95-shadow);
  color: var(--color-foreground);
  padding: var(--primitive-spacing-xs) var(--primitive-spacing-sm);
}

.detail__meta {
  color: var(--color-foreground);
}

.detail__h3 {
  color: var(--color-link);
  font-family: var(--ide-font);
  margin: var(--primitive-spacing-sm) 0 var(--primitive-spacing-xs);
}

.detail__crash {
  border-left: 2px solid var(--color-error);
  padding-left: var(--primitive-spacing-sm);
}

.detail__stderr,
.detail__payload {
  background: var(--color-background);
  border: 1px solid var(--color-border);
  color: var(--color-foreground);
  font-family: var(--ide-font);
  margin: 0;
  max-height: 200px;
  overflow: auto;
  padding: var(--primitive-spacing-sm);
  white-space: pre-wrap;
}
</style>
