<script setup>
// Router Gateway — LiteLLM routing profiles + the SLM intent classifier.
import { ref, onMounted } from 'vue'
import { api } from '../api/client.js'

const profiles = ref({})
const message = ref('')
const decision = ref(null)
const error = ref('')

async function loadConfig() {
  error.value = ''
  try {
    profiles.value = (await api.getRoutingConfig()).profiles
  } catch (e) {
    error.value = String(e)
  }
}

async function classify() {
  if (!message.value.trim()) return
  error.value = ''
  try {
    decision.value = await api.classify(message.value)
  } catch (e) {
    error.value = String(e)
  }
}

onMounted(loadConfig)
</script>

<template>
  <section class="view">
    <h1 class="view__title">// ROUTER GATEWAY</h1>
    <p class="view__sub">LiteLLM fallback chains &amp; API routing rules.</p>

    <p v-if="error" class="err">{{ error }}</p>

    <h2 class="section">PROFILES</h2>
    <ul class="profiles">
      <li v-for="(prof, name) in profiles" :key="name">
        <strong>{{ name }}</strong> &mdash; tier {{ prof.accuracy_tier }}
      </li>
      <li v-if="!Object.keys(profiles).length">no profiles configured</li>
    </ul>

    <h2 class="section">CLASSIFY</h2>
    <form class="classify" @submit.prevent="classify">
      <input v-model="message" aria-label="message" placeholder="message to route" />
      <button type="submit">CLASSIFY</button>
    </form>
    <p v-if="decision" class="decision">
      intent={{ decision.intent }} / tier={{ decision.tier }} /
      mode={{ decision.mode }}
    </p>
  </section>
</template>

<style scoped>
.view__title {
  color: var(--color-accent);
  font-family: var(--ide-font);
}

.section {
  color: var(--color-link);
  font-family: var(--ide-font);
}

.profiles {
  list-style: square;
}

.classify {
  display: flex;
  gap: var(--primitive-spacing-sm);
  max-width: 520px;
}

.classify button {
  background: var(--color-accent);
  color: var(--color-background);
  box-shadow: var(--win95-shadow);
  padding: var(--primitive-spacing-xs) var(--primitive-spacing-md);
}

.decision {
  color: var(--color-warning);
  font-family: var(--ide-font);
}

.err {
  color: var(--color-error);
}
</style>
