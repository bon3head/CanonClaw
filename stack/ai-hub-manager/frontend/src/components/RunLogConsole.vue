<script setup>
// RunLogConsole — streams one sandbox run's logs over a WebSocket.
// The backend replays the Redis ring buffer on every connect ({type:"log"}
// lines, then a {type:"replay_complete"} marker) and then tails live lines.
// On socket close the console reconnects; the backend re-replays the buffer,
// so the view is rebuilt from scratch rather than appended to.
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { api } from '../api/client.js'

const props = defineProps({
  runId: { type: String, required: true },
})

const lines = ref([])
const phase = ref('replaying') // 'replaying' while draining the ring buffer, 'live' once tailing
let socket = null
let unmounted = false

function connect() {
  lines.value = []
  phase.value = 'replaying'
  socket = api.runLogSocket(props.runId)
  socket.onmessage = (event) => {
    const msg = JSON.parse(event.data)
    if (msg.type === 'log') {
      lines.value.push(msg.line)
    } else if (msg.type === 'replay_complete') {
      phase.value = 'live'
    }
  }
  socket.onclose = () => {
    if (unmounted) return
    connect() // backend re-replays the ring buffer on reconnect
  }
}

onMounted(connect)

onBeforeUnmount(() => {
  unmounted = true
  if (socket) socket.close()
})
</script>

<template>
  <div class="run-log">
    <div class="run-log__status">
      <span v-if="phase === 'replaying'">// REPLAYING RING BUFFER&hellip;</span>
      <span v-else>// LIVE</span>
    </div>
    <pre class="run-log__body"><template v-for="(l, i) in lines" :key="i">{{ l }}
</template><span v-if="!lines.length" class="run-log__empty">no log lines</span></pre>
  </div>
</template>

<style scoped>
.run-log {
  border: 1px solid var(--color-border);
}

.run-log__status {
  background: var(--color-surface);
  color: var(--color-link);
  font-family: var(--ide-font);
  padding: var(--primitive-spacing-xs) var(--primitive-spacing-sm);
}

.run-log__body {
  background: var(--color-background);
  color: var(--color-foreground);
  font-family: var(--ide-font);
  margin: 0;
  max-height: 320px;
  overflow: auto;
  padding: var(--primitive-spacing-sm);
  white-space: pre-wrap;
}

.run-log__empty {
  color: var(--color-border);
}
</style>
