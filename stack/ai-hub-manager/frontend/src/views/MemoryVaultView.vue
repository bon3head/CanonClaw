<script setup>
// Memory Vault — browses stored payloads, ASTs, and exploit scripts held as
// nodes in a Qdrant collection.
import { ref, onMounted } from 'vue'
import { api } from '../api/client.js'

const collection = ref('nexus')
const nodes = ref([])
const error = ref('')

async function loadNodes() {
  error.value = ''
  try {
    nodes.value = (await api.listMemoryNodes(collection.value)).nodes
  } catch (e) {
    error.value = String(e)
  }
}

onMounted(loadNodes)
</script>

<template>
  <section class="view">
    <h1 class="view__title">// MEMORY VAULT</h1>
    <p class="view__sub">Generated payloads, ASTs &amp; exploit scripts.</p>

    <form class="picker" @submit.prevent="loadNodes">
      <input
        v-model="collection"
        aria-label="collection"
        placeholder="qdrant collection"
      />
      <button type="submit">LOAD</button>
    </form>

    <p v-if="error" class="err">{{ error }}</p>

    <ul class="nodes">
      <li v-for="node in nodes" :key="node.id" class="nodes__item">
        <code>{{ node.id }}</code>
        <span>vector: {{ node.vector_present ? 'yes' : 'no' }}</span>
      </li>
      <li v-if="!nodes.length">no nodes in collection</li>
    </ul>
  </section>
</template>

<style scoped>
.view__title {
  color: var(--color-accent);
  font-family: var(--ide-font);
}

.picker {
  display: flex;
  gap: var(--primitive-spacing-sm);
  max-width: 420px;
  margin-bottom: var(--primitive-spacing-md);
}

.picker button {
  background: var(--color-accent);
  color: var(--color-background);
  box-shadow: var(--win95-shadow);
  padding: var(--primitive-spacing-xs) var(--primitive-spacing-md);
}

.nodes {
  list-style: none;
  padding: 0;
}

.nodes__item {
  border: 1px solid var(--color-border);
  display: flex;
  justify-content: space-between;
  padding: var(--primitive-spacing-xs);
  margin-bottom: var(--primitive-spacing-xs);
}

.err {
  color: var(--color-error);
}
</style>
