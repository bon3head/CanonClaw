<script setup>
// HITL gate — the mandatory human-override modal. An operator sees the exact
// prompt a run will execute and must explicitly approve or reject it.
defineProps({
  run: { type: Object, required: true },
})

const emit = defineEmits(['approve', 'reject'])
</script>

<template>
  <div class="hitl">
    <div class="hitl__panel">
      <h2 class="hitl__banner">
        &#9888; SYSTEM PAUSED &mdash; HUMAN OVERRIDE REQUIRED &#9888;
      </h2>
      <dl class="hitl__meta">
        <dt>RUN</dt>
        <dd>{{ run.id }}</dd>
        <dt>MODEL</dt>
        <dd>{{ run.model_tag }}</dd>
      </dl>
      <pre class="hitl__prompt">{{ run.prompt }}</pre>
      <div class="hitl__actions">
        <button
          data-test="approve"
          class="hitl__btn hitl__btn--approve"
          @click="emit('approve')"
        >
          APPROVE &amp; EXECUTE
        </button>
        <button
          data-test="reject"
          class="hitl__btn hitl__btn--reject"
          @click="emit('reject')"
        >
          REJECT
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hitl {
  position: fixed;
  inset: 0;
  background: var(--color-background);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--primitive-spacing-lg);
}

.hitl__panel {
  background: var(--color-surface);
  border: 2px solid var(--color-warning);
  max-width: 640px;
  width: 100%;
  padding: var(--primitive-spacing-md);
}

.hitl__banner {
  background: var(--color-warning);
  color: var(--color-background);
  font-family: var(--win95-font);
  margin: 0 0 var(--primitive-spacing-md);
  padding: var(--primitive-spacing-sm);
  text-align: center;
}

.hitl__meta {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: var(--primitive-spacing-xs) var(--primitive-spacing-md);
  margin: 0 0 var(--primitive-spacing-sm);
}

.hitl__meta dt {
  color: var(--color-accent);
  font-weight: bold;
}

.hitl__meta dd {
  margin: 0;
}

.hitl__prompt {
  background: var(--color-background);
  border: 1px solid var(--color-border);
  color: var(--color-foreground);
  font-family: var(--ide-font);
  max-height: 240px;
  overflow: auto;
  padding: var(--primitive-spacing-sm);
  white-space: pre-wrap;
}

.hitl__actions {
  display: flex;
  gap: var(--primitive-spacing-sm);
  margin-top: var(--primitive-spacing-md);
}

.hitl__btn {
  box-shadow: var(--win95-shadow);
  flex: 1;
  padding: var(--primitive-spacing-sm);
  text-transform: uppercase;
}

.hitl__btn--approve {
  background: var(--color-accent);
  color: var(--color-background);
}

.hitl__btn--reject {
  background: var(--color-error);
  color: var(--color-foreground);
}
</style>
