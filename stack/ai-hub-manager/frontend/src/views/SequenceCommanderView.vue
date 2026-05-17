<script setup>
// Sequence Commander — visualizes HITL gates and the sequential pipeline.
// Selecting a pending run opens the HITL modal; the operator's verdict is
// posted straight to the guard router's approve endpoint.
import { ref, onMounted } from 'vue'
import { api } from '../api/client.js'
import HitlModal from '../components/HitlModal.vue'

const pending = ref([])
const active = ref(null)
const error = ref('')

async function loadPending() {
  error.value = ''
  try {
    pending.value = (await api.pendingRuns()).runs
  } catch (e) {
    error.value = String(e)
  }
}

function open(run) {
  active.value = run
}

async function decide(approve) {
  if (!active.value) return
  try {
    await api.approveRun(active.value.id, {
      approve,
      reason: approve ? undefined : 'rejected by operator',
    })
  } catch (e) {
    error.value = String(e)
  } finally {
    active.value = null
    await loadPending()
  }
}

onMounted(loadPending)
</script>

<template>
  <section class="view">
    <h1 class="view__title">// SEQUENCE COMMANDER</h1>
    <p class="view__sub">
      HITL gates &amp; the strictly sequential execution pipeline.
    </p>

    <p v-if="error" class="err">{{ error }}</p>

    <ol class="queue">
      <li v-for="run in pending" :key="run.id" class="queue__item">
        <span>{{ run.id }} &mdash; {{ run.model_tag }}</span>
        <button @click="open(run)">REVIEW &#9658;</button>
      </li>
      <li v-if="!pending.length">approval queue empty</li>
    </ol>

    <HitlModal
      v-if="active"
      :run="active"
      @approve="decide(true)"
      @reject="decide(false)"
    />
  </section>
</template>

<style scoped>
.view__title {
  color: var(--color-accent);
  font-family: var(--ide-font);
}

.queue {
  list-style: decimal;
  padding-left: var(--primitive-spacing-lg);
}

.queue__item {
  display: flex;
  gap: var(--primitive-spacing-md);
  align-items: center;
  margin-bottom: var(--primitive-spacing-xs);
}

.queue__item button {
  background: var(--color-warning);
  color: var(--color-background);
  box-shadow: var(--win95-shadow);
  padding: var(--primitive-spacing-xs) var(--primitive-spacing-sm);
}

.err {
  color: var(--color-error);
}
</style>
