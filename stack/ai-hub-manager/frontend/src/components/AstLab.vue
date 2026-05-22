<script setup>
import { ref, onMounted, onUnmounted, computed, shallowRef } from 'vue'

const codeInput = ref('# Enter bash script here\nif [ "$1" == "test" ]; then\n  echo "Success"\nfi')
const driftReport = ref({
  totalNodes: 0,
  extraNodes: 0,
  missingNodes: 0,
  mismatches: 0,
  oracleErrors: 0,
  portErrors: 0,
  oracleTime: 0,
  portTime: 0,
  verdict: {
    fidelity: 'PENDING',
    speed: 'PENDING',
    overall: 'PENDING',
    speedDelta: 0,
    oracleThroughput: 0,
    portThroughput: 0
  }
})

const workerStatus = ref('BOOTSTRAPPING...')
const processingTime = ref(0)
const nodeCount = ref(0)
const highlightByteStart = ref(-1)
const highlightByteEnd = ref(-1)
const labLogs = ref([])
const processStage = ref('IDLE')

// Deterministic optimization metrics from the instrumented parse pass.
// Null until the first parse completes. See AstWorker.ts METRICS section.
const labMetrics = shallowRef(null)
// Which heat-map mode the source pane is currently overlaying.
// 'none' | 'ast' (per-byte AST nesting depth) | 'reads' (per-byte read count).
const heatMode = ref('none')

// Virtual Scroller State
const oracleNodes = shallowRef([])
const portNodes = shallowRef([])
const scrollTop = ref(0)
const clientHeight = ref(400) // Default, updated on mount
const rowHeight = 24

const visibleOracleNodes = computed(() => {
  const start = Math.max(0, Math.floor(scrollTop.value / rowHeight) - 5)
  const end = Math.min(oracleNodes.value.length, Math.ceil((scrollTop.value + clientHeight.value) / rowHeight) + 5)
  return oracleNodes.value.slice(start, end).map((n, i) => ({ ...n, index: start + i }))
})

const visiblePortNodes = computed(() => {
  const start = Math.max(0, Math.floor(scrollTop.value / rowHeight) - 5)
  const end = Math.min(portNodes.value.length, Math.ceil((scrollTop.value + clientHeight.value) / rowHeight) + 5)
  return portNodes.value.slice(start, end).map((n, i) => ({ ...n, index: start + i }))
})

// Top-N node types by count for the OPTIMIZATION_METRICS panel.
const topNodeTypes = computed(() => {
  const m = labMetrics.value
  if (!m || !m.nodeTypeHistogram) return []
  return Object.entries(m.nodeTypeHistogram)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
})

// Per-character heat overlay. For each char in codeInput, return a CSS color
// derived from the selected heat-map array. Uses log-scale so outliers don't
// flatten everything else.
const heatOverlay = computed(() => {
  const code = codeInput.value
  const m = labMetrics.value
  if (heatMode.value === 'none' || !m) return null
  const arr = heatMode.value === 'ast' ? m.astNestingDepth : m.byteReadHeatmap
  if (!arr || arr.length === 0) return null
  // Compute the max once for normalization.
  let max = 0
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] > max) max = arr[i]
  }
  if (max === 0) return null
  const out = new Array(code.length)
  const logMax = Math.log1p(max)
  for (let i = 0; i < code.length; i++) {
    const v = i < arr.length ? arr[i] : 0
    // Normalize via log1p so a few hot bytes don't dim everything else.
    const t = v > 0 ? Math.log1p(v) / logMax : 0
    // Gradient: dark green (low) -> bright lime (high). 0 = transparent.
    if (t === 0) {
      out[i] = { ch: code[i], bg: 'transparent', count: 0 }
    } else {
      const alpha = 0.15 + 0.75 * t
      out[i] = { ch: code[i], bg: `rgba(0, 255, 65, ${alpha.toFixed(3)})`, count: v }
    }
  }
  return out
})

// Worker Integration
let worker = null
let watchdogTimer = null

const addLog = (message, level = 'INFO') => {
  const timestamp = new Date().toLocaleTimeString()
  labLogs.value.unshift({ timestamp, message, level })
  if (labLogs.value.length > 50) labLogs.value.pop()
}

const initWorker = () => {
  try {
    const workerId = Math.random().toString(36).substring(7).toUpperCase()
    addLog(`INIT: Spawning Worker [${workerId}]...`, 'INFO')
    worker = new Worker(new URL('../workers/AstWorker.ts', import.meta.url), { type: 'module' })
    
    worker.onerror = (err) => {
      addLog(`FATAL [${workerId}]: ${err.message || 'Worker Thread Crash'}`, 'ERROR')
      workerStatus.value = 'ERROR'
    }

    worker.onmessage = (e) => {
      const { type, payload, error } = e.data
      
      if (type === 'LOG') {
        addLog(`[${workerId}] ${payload.message}`, payload.level)
        return
      }

      if (type === 'PROCESS_STATUS') {
        processStage.value = payload.stage
        return
      }

      if (type === 'READY') {
        addLog(`READY [${workerId}]: Pipe active.`, 'INFO')
        workerStatus.value = 'IDLE'
        startWorker() // Initial parse
      } else if (type === 'ERROR') {
        addLog(`ERROR [${workerId}]: ${error}`, 'ERROR')
        workerStatus.value = 'ERROR'
        processStage.value = 'IDLE'
      } else if (type === 'RESULT') {
        clearTimeout(watchdogTimer)
        workerStatus.value = 'IDLE'
        processStage.value = 'IDLE'
        addLog(`DONE [${workerId}]: Processed in ${payload.report.processingTime}ms`, 'INFO')
        
        oracleNodes.value = payload.oracleNodes
        portNodes.value = payload.portNodes
        
        driftReport.value = {
          totalNodes: payload.report.totalNodes || 0,
          extraNodes: payload.report.extraNodes || 0,
          missingNodes: payload.report.missingNodes || 0,
          mismatches: payload.report.mismatches || 0,
          oracleErrors: payload.report.oracleErrors || 0,
          portErrors: payload.report.portErrors || 0,
          oracleTime: payload.report.oracleTime || 0,
          portTime: payload.report.portTime || 0,
          verdict: payload.report.verdict || { fidelity: 'PENDING', speed: 'PENDING', overall: 'PENDING', speedDelta: 0, oracleThroughput: 0, portThroughput: 0 }
        }
        
        processingTime.value = payload.report.processingTime || 0
        nodeCount.value = payload.report.nodeCount || 0
        labMetrics.value = payload.report.metrics || null
      }
    }
    worker.postMessage({ type: 'INIT' })
  } catch (err) {
    addLog(`FAIL: Local init failed: ${err.message}`, 'ERROR')
    workerStatus.value = 'ERROR'
  }
}

const startWorker = () => {
  if (!worker) return
  
  if (workerStatus.value === 'BOOTSTRAPPING...' || workerStatus.value === 'ERROR') return

  addLog('Dispatching PARSE request...', 'INFO')
  workerStatus.value = 'BUSY'
  worker.postMessage({ type: 'PARSE', code: codeInput.value })
  
  // 500ms Watchdog
  clearTimeout(watchdogTimer)
  watchdogTimer = setTimeout(() => {
    if (workerStatus.value === 'BUSY') {
      addLog('Watchdog EXPIRED (500ms limit)', 'WARN')
      abortWorker('Watchdog triggered')
    }
  }, 500)
}

const abortWorker = (reason = 'Manual cancel') => {
  if (worker) {
    addLog(`Killing worker: ${reason}`, 'WARN')
    worker.terminate()
    workerStatus.value = 'ABORT_INTERRUPT'
    // Give it a moment to show the abort status then re-init
    setTimeout(() => {
      initWorker()
    }, 100)
  }
}

const handleScroll = (e) => {
  scrollTop.value = e.target.scrollTop
}

const onResize = () => {
  if (typeof document === 'undefined') return;
  const container = document.querySelector('.tree-scroller')
  if (container) {
    clientHeight.value = container.clientHeight
  }
}

const setHighlight = (node) => {
  highlightByteStart.value = node.startByte
  highlightByteEnd.value = node.endByte
}

const clearHighlight = () => {
  highlightByteStart.value = -1
  highlightByteEnd.value = -1
}

onMounted(() => {
  initWorker()
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', onResize)
    setTimeout(onResize, 100) // initial measure
  }
})

onUnmounted(() => {
  if (worker) worker.terminate()
  clearTimeout(watchdogTimer)
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', onResize)
  }
})
</script>

<template>
  <div class="ast-lab">
    <!-- DriftReport Summary -->
    <header class="lab-header">
      <div class="stat-box">
        <span class="label">NODES:</span>
        <span class="value">{{ driftReport.totalNodes }}</span>
      </div>
      <div class="stat-box" :class="{ 'has-drift': driftReport.extraNodes > 0 }">
        <span class="label">EXTRA:</span>
        <span class="value">{{ driftReport.extraNodes }}</span>
      </div>
      <div class="stat-box" :class="{ 'has-drift': driftReport.missingNodes > 0 }">
        <span class="label">MISSING:</span>
        <span class="value">{{ driftReport.missingNodes }}</span>
      </div>
      <div class="stat-box" :class="{ 'has-drift': driftReport.mismatches > 0 }">
        <span class="label">MISMATCH:</span>
        <span class="value">{{ driftReport.mismatches }}</span>
      </div>
      <div class="stat-box" :class="{ 'has-error': driftReport.oracleErrors > 0 }">
        <span class="label">O_ERR:</span>
        <span class="value">{{ driftReport.oracleErrors }}</span>
      </div>
      <div class="stat-box" :class="{ 'has-error': driftReport.portErrors > 0 }">
        <span class="label">P_ERR:</span>
        <span class="value">{{ driftReport.portErrors }}</span>
      </div>
      <div class="spacer"></div>
      <div class="status-box" :class="workerStatus.toLowerCase().replace('.', '')">
        {{ workerStatus }}
      </div>
      <button 
        class="run-btn" 
        @click="startWorker" 
        :disabled="workerStatus === 'BOOTSTRAPPING...' || workerStatus === 'ERROR' || workerStatus === 'BUSY'"
      >
        [RUN AST ANALYSIS]
      </button>
      <button 
        class="abort-btn" 
        @click="abortWorker('Manual abort')" 
        :disabled="workerStatus === 'BOOTSTRAPPING...' || workerStatus === 'ERROR'"
      >
        [ABORT/RESET]
      </button>
    </header>

    <div class="lab-grid">
      <!-- Input Editor Section -->
      <section class="editor-section">
        <div class="section-title">
           <span>[01] BASH_INPUT</span>
           <span class="syntax-status" v-if="driftReport.oracleErrors > 0 || driftReport.portErrors > 0">SYNTAX_INVALID</span>
        </div>
        <div class="editor-wrapper">
           <textarea
            v-model="codeInput"
            class="bash-editor"
            spellcheck="false"
            v-show="heatMode === 'none'"
          ></textarea>
          <!-- Heat-map overlay: read-only rendering of the source with per-byte
               background color from the selected heat map. Falls back to the
               editable textarea when heatMode === 'none'. -->
          <pre class="heat-overlay" v-if="heatOverlay">
<span
  v-for="(cell, i) in heatOverlay"
  :key="i"
  :style="{ backgroundColor: cell.bg }"
  :title="cell.count > 0 ? `${heatMode === 'ast' ? 'depth' : 'reads'}: ${cell.count}` : ''"
>{{ cell.ch }}</span></pre>
          <!-- Byte highlight overlay (visual only, simplistic for Phase 1) -->
          <div class="highlight-overlay" v-if="highlightByteStart >= 0">
             SELECTED: {{ highlightByteStart }} - {{ highlightByteEnd }}
          </div>
        </div>
        <div class="byte-ruler">
          BYTE_OFFSET: 0x{{ codeInput.length.toString(16).toUpperCase().padStart(4, '0') }}
          <span class="heat-toggle">
            HEAT_MAP:
            <button :class="{ active: heatMode === 'none' }" @click="heatMode = 'none'">OFF</button>
            <button :class="{ active: heatMode === 'ast' }" @click="heatMode = 'ast'" :disabled="!labMetrics">AST_DEPTH</button>
            <button :class="{ active: heatMode === 'reads' }" @click="heatMode = 'reads'" :disabled="!labMetrics">BYTE_READS</button>
          </span>
        </div>
      </section>

      <!-- AST Visualization Section -->
      <section class="ast-section">
        <div class="section-title">[02] AST_ORACLE_VS_PORT</div>
        <div class="tree-container">
          <div class="tree-headers">
             <div class="tree-header">
                ORACLE (WASM) 
                <span class="latency-badge">{{ (driftReport.oracleTime || 0).toFixed(3) }}ms</span>
             </div>
             <div class="tree-header">
                PORT (TS)
                <span 
                  class="latency-badge"
                  :class="{
                    'latency-faster': driftReport.verdict.speed === 'PORT_FASTER_ADVISORY',
                    'latency-slower': driftReport.verdict.speed === 'PORT_SLOWER_ADVISORY'
                  }"
                >
                  {{ (driftReport.portTime || 0).toFixed(3) }}ms
                </span>
             </div>
          </div>
          <div class="tree-scroller" @scroll="handleScroll">
             <div class="tree-scroll-content" :style="{ height: `${Math.max(oracleNodes.length, portNodes.length) * rowHeight}px` }">
                
                <!-- Rejected Syntax Overlay -->
                <div class="rejected-overlay" v-if="driftReport.oracleErrors > 0 || driftReport.portErrors > 0">
                   <div class="rejected-msg">REJECTED_SYNTAX</div>
                   <div class="rejected-sub">PARSER_REPORTS_ERRORS</div>
                </div>

                <div class="tree-pane left-pane" :class="{ 'blur-content': driftReport.oracleErrors > 0 || driftReport.portErrors > 0 }">
                  <div 
                    v-for="node in visibleOracleNodes" 
                    :key="node.id"
                    class="ast-node"
                    :class="['drift-' + node.driftStatus.toLowerCase(), { 'node-error': node.type === 'ERROR' }]"
                    :style="{ transform: `translateY(${node.index * rowHeight}px)` }"
                    @mouseenter="setHighlight(node)"
                    @mouseleave="clearHighlight"
                  >
                    <span class="node-type">{{ node.type }}</span>
                    <span class="node-range">[{{ node.startByte }}:{{ node.endByte }}]</span>
                  </div>
                </div>

                <div class="tree-pane right-pane" :class="{ 'blur-content': driftReport.oracleErrors > 0 || driftReport.portErrors > 0 }">
                  <div 
                    v-for="node in visiblePortNodes" 
                    :key="node.id"
                    class="ast-node"
                    :class="['drift-' + node.driftStatus.toLowerCase()]"
                    :style="{ transform: `translateY(${node.index * rowHeight}px)` }"
                    @mouseenter="setHighlight(node)"
                    @mouseleave="clearHighlight"
                  >
                    <span class="node-type">{{ node.type }}</span>
                    <span class="node-range">[{{ node.startByte }}:{{ node.endByte }}]</span>
                  </div>
                </div>

             </div>
          </div>
        </div>
      </section>
    </div>

    <!-- Bottom Panels -->
    <div class="bottom-panels">
      <!-- Intelligence Verdict -->
      <section class="verdict-section">
        <div class="section-title">
          <span>[04] INTELLIGENCE_VERDICT</span>
          <span class="fidelity-badge" v-if="driftReport.verdict.fidelity === 'PERFECT'">FIDELITY_LOCKED</span>
        </div>
        <div class="verdict-container">
          <div class="verdict-card" :class="'status-' + (driftReport.verdict.overall || 'PENDING').toLowerCase()">
            <div class="verdict-label">OVERALL (fidelity-gated):</div>
            <div class="verdict-value">{{ driftReport.verdict.overall }}</div>
          </div>
          <div class="verdict-details">
            <div class="detail-row">
              <span class="d-label">FIDELITY:</span>
              <span class="d-value" :class="{ 'text-error': driftReport.verdict.fidelity === 'FIDELITY_GAP' }">
                {{ driftReport.verdict.fidelity }}
              </span>
            </div>
            <div class="detail-row advisory-divider">
              <span class="d-label advisory-label">SPEED_ADVISORY:</span>
              <span class="d-value advisory-note">single-sample, not significance-gated</span>
            </div>
            <div class="detail-row">
              <span class="d-label">RAW_ORACLE:</span>
              <span class="d-value">{{ (driftReport.oracleTime || 0).toFixed(4) }}ms</span>
            </div>
            <div class="detail-row">
              <span class="d-label">RAW_PORT:</span>
              <span class="d-value">{{ (driftReport.portTime || 0).toFixed(4) }}ms</span>
            </div>
            <div class="detail-row">
              <span class="d-label">SPEED_DELTA:</span>
              <span class="d-value">
                {{ driftReport.verdict.speedDelta > 0 ? '+' : '' }}{{ driftReport.verdict.speedDelta }}ms
              </span>
            </div>
            <div class="detail-row">
              <span class="d-label">O_THROUGHPUT:</span>
              <span class="d-value">{{ driftReport.verdict.oracleThroughput > 0 ? driftReport.verdict.oracleThroughput.toLocaleString() + ' nodes/ms' : '— (below timer floor)' }}</span>
            </div>
            <div class="detail-row">
              <span class="d-label">P_THROUGHPUT:</span>
              <span class="d-value">{{ driftReport.verdict.portThroughput > 0 ? driftReport.verdict.portThroughput.toLocaleString() + ' nodes/ms' : '— (below timer floor)' }}</span>
            </div>
            <div class="detail-row">
              <span class="d-label">COMPARISON:</span>
              <span class="d-value">{{ driftReport.verdict.speed }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Deterministic Optimization Metrics -->
      <!-- These numbers are IDENTICAL on every run for the same input. They
           do not depend on timing, GC, or JIT state. If a refactor lowers any
           of them while the structural diff stays EXACT_CLONE, it is a strict
           Pareto improvement. -->
      <section class="metrics-section" v-if="labMetrics">
        <div class="section-title">
          <span>[05] OPTIMIZATION_METRICS (deterministic)</span>
        </div>
        <div class="metrics-body">
          <div class="metrics-grid">
            <div class="metric-cell">
              <div class="metric-label">PORT_NODES</div>
              <div class="metric-value">{{ labMetrics.totalNodes.toLocaleString() }}</div>
            </div>
            <div class="metric-cell">
              <div class="metric-label">MAX_DEPTH</div>
              <div class="metric-value">{{ labMetrics.maxDepth }}</div>
            </div>
            <div class="metric-cell">
              <div class="metric-label">AVG_FANOUT</div>
              <div class="metric-value">{{ labMetrics.avgFanout }}</div>
            </div>
            <div class="metric-cell">
              <div class="metric-label">REGEX_EXEC</div>
              <div class="metric-value">{{ labMetrics.regexExecCount.toLocaleString() }}</div>
            </div>
            <div class="metric-cell metric-cell-wide">
              <div class="metric-label">
                BYTE_READS
                <span class="metric-caveat">(lower bound — bracket reads not counted)</span>
              </div>
              <div class="metric-value">{{ labMetrics.byteReadCount.toLocaleString() }}</div>
            </div>
          </div>
          <div class="histogram">
            <div class="histogram-title">NODE_TYPE_HISTOGRAM (top 8)</div>
            <div class="histogram-rows">
              <div v-for="[type, count] in topNodeTypes" :key="type" class="histogram-row">
                <span class="hg-type">{{ type }}</span>
                <span class="hg-bar" :style="{ width: (count / topNodeTypes[0][1] * 100) + '%' }"></span>
                <span class="hg-count">{{ count.toLocaleString() }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Lab Logs Console -->
      <section class="log-section">
        <div class="section-title">[03] LAB_LOGS (WORKER_STREAM)</div>
        <div class="log-container">
          <div 
            v-for="(log, i) in labLogs" 
            :key="i" 
            class="log-entry"
            :class="'log-' + log.level.toLowerCase()"
          >
            <span class="log-time">[{{ log.timestamp }}]</span>
            <span class="log-level">[{{ log.level }}]</span>
            <span class="log-msg">{{ log.message }}</span>
          </div>
          <div v-if="labLogs.length === 0" class="log-empty">NO_LOGS_YET</div>
        </div>
      </section>
    </div>

    <!-- Integration Footer -->
    <footer class="lab-footer">
      <div class="process-stages">
         <div class="stage" :class="{ active: processStage === 'ORACLE_PARSE' }">ORACLE_WASM</div>
         <div class="stage" :class="{ active: processStage === 'PORT_PARSE' }">PORT_TS</div>
         <div class="stage" :class="{ active: processStage === 'DIFFING' }">DIFF_ENGINE</div>
      </div>
      <div class="budget-meter">
        BUDGET: {{ nodeCount }}/50,000 NODES
        <div class="progress-bar">
          <div class="fill" :style="{ width: Math.min(100, (nodeCount / 50000) * 100) + '%' }"></div>
        </div>
      </div>
      <div class="timer" :class="{ 'timer-warn': processingTime > 30, 'timer-error': processingTime > 50 }">
        TIMER: {{ processingTime }}ms / 50ms
      </div>
    </footer>
  </div>
</template>

<style scoped>
.ast-lab {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--color-background);
  color: var(--color-foreground);
  font-family: var(--ide-font);
  border: 1px solid var(--color-border);
}

.lab-header {
  display: flex;
  gap: var(--primitive-spacing-md);
  padding: var(--primitive-spacing-sm);
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
}

.stat-box {
  display: flex;
  gap: var(--primitive-spacing-xs);
  padding: 2px 8px;
  border: 1px solid var(--color-border);
}

.stat-box.has-drift {
  color: var(--color-error);
  border-color: var(--color-error);
}

.stat-box.has-error {
  background: var(--color-error);
  color: var(--color-foreground);
  border-color: var(--color-error);
}

.label { opacity: 0.7; font-size: 0.8em; }
.value { font-weight: bold; }

.spacer { flex: 1; }

.status-box {
  padding: 2px 12px;
  background: var(--color-accent);
  color: var(--color-background);
  font-weight: bold;
}

.status-box.busy { background: var(--color-warning); color: var(--color-background); }
.status-box.abort_interrupt { background: var(--color-link); color: var(--color-foreground); animation: blink 0.5s infinite; }
.status-box.bootstrapping { background: var(--color-surface); color: var(--color-foreground); border: 1px solid var(--color-border); }

@keyframes blink {
  50% { opacity: 0; }
}

.run-btn {
  background: var(--color-background);
  color: var(--color-accent);
  border: 1px solid var(--color-border);
  padding: 4px 16px;
  font-family: var(--ide-font);
  font-weight: bold;
  cursor: pointer;
  box-shadow: 2px 2px 0 var(--color-border);
  transition: all 0.1s;
}

.run-btn:hover:not(:disabled) {
  background: var(--color-surface);
  color: var(--color-foreground);
}

.run-btn:active:not(:disabled) {
  box-shadow: 0 0 0 var(--color-border);
  transform: translate(2px, 2px);
}

.run-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  box-shadow: none;
}

.abort-btn {
  background: var(--color-background);
  color: var(--color-link);
  border: 1px solid var(--color-border);
  padding: 4px 16px;
  font-family: var(--ide-font);
  font-weight: bold;
  cursor: pointer;
  box-shadow: 2px 2px 0 var(--color-border);
  transition: all 0.1s;
}

.abort-btn:hover:not(:disabled) {
  background: var(--color-surface);
  color: var(--color-foreground);
}

.abort-btn:active:not(:disabled) {
  box-shadow: 0 0 0 var(--color-border);
  transform: translate(2px, 2px);
}

.abort-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  box-shadow: none;
}

.lab-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  flex: 1;
  overflow: hidden;
}

.editor-section, .ast-section {
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--color-border);
}

.section-title {
  padding: 4px 8px;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  font-size: 0.9em;
  color: var(--color-accent);
  display: flex;
  justify-content: space-between;
}

.syntax-status {
  background: var(--color-error);
  color: var(--color-foreground);
  padding: 0 4px;
  font-weight: bold;
}

.editor-wrapper {
  position: relative;
  flex: 1;
  display: flex;
  overflow: hidden;
}

.bash-editor {
  flex: 1;
  background: var(--color-background);
  color: var(--color-accent);
  border: none;
  padding: var(--primitive-spacing-md);
  resize: none;
  font-family: var(--ide-font);
  outline: none;
  line-height: 1.4;
  white-space: pre;
  overflow: auto;
}

.highlight-overlay {
  position: absolute;
  top: 8px;
  right: 8px;
  background: var(--color-link);
  color: var(--color-foreground);
  padding: 2px 8px;
  font-size: 0.8em;
  pointer-events: none;
}

.byte-ruler {
  padding: 4px 8px;
  background: var(--color-surface);
  border-top: 1px solid var(--color-border);
  font-size: 0.8em;
  opacity: 0.8;
}

.tree-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
}

.tree-headers {
  display: flex;
  border-bottom: 1px solid var(--color-border);
}

.tree-header {
  flex: 1;
  padding: 4px 8px;
  font-size: 0.8em;
  opacity: 0.7;
  text-align: center;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
}
.tree-header:first-child {
  border-right: 1px solid var(--color-border);
}

.latency-badge {
  background: rgba(255, 255, 255, 0.13);
  color: var(--color-accent);
  padding: 1px 4px;
  border: 1px solid var(--color-border);
  font-size: 0.9em;
}

.latency-faster { color: var(--color-accent); border-color: var(--color-accent); }
.latency-slower { color: var(--color-error); border-color: var(--color-error); }

.tree-scroller {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  position: relative;
}

.tree-scroll-content {
  position: relative;
  display: flex;
  width: 100%;
}

.rejected-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.7);
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--color-error);
  font-weight: bold;
  backdrop-filter: blur(2px);
}

.rejected-msg { font-size: 2em; letter-spacing: 4px; }
.rejected-sub { font-size: 0.8em; opacity: 0.8; }

.blur-content { filter: blur(4px); pointer-events: none; }

.tree-pane {
  flex: 1;
  position: relative;
}
.left-pane { border-right: 1px solid var(--color-border); }

.ast-node {
  position: absolute;
  left: 0;
  right: 0;
  height: 24px;
  display: flex;
  align-items: center;
  padding: 0 8px;
  gap: 8px;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  border-bottom: 1px solid transparent; 
}

.ast-node:hover {
  background: rgba(255, 255, 255, 0.13);
}

.node-type { color: var(--color-accent); font-weight: bold; font-size: 0.9em; }
.node-range { color: rgba(255, 255, 255, 0.53); font-size: 0.8em; }

.node-error {
  background: rgba(255, 0, 0, 0.1);
}
.node-error .node-type {
  color: var(--color-error);
  text-decoration: underline;
}

/* Drift Ghosting */
.drift-missing {
  border: 1px dashed var(--color-error);
  color: var(--color-error);
  opacity: 0.8;
}
.drift-missing .node-type { color: var(--color-error); }

.drift-extra {
  border: 1px dashed var(--color-warning);
  color: var(--color-warning);
}

.drift-mismatch {
  background: rgba(255, 0, 0, 0.2);
}

.bottom-panels {
  display: grid;
  /* Three panels: verdict | metrics | logs. Metrics gets a bit more width
     because the histogram bars need room. */
  grid-template-columns: 1fr 1.2fr 1fr;
  height: 280px;
  border-top: 2px solid var(--color-border);
  min-height: 0;
}

.verdict-section, .log-section, .metrics-section {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-height: 0;
}

.verdict-section { border-right: 1px solid var(--color-border); background: rgba(255, 255, 255, 0.03); }

.verdict-container {
  flex: 1;
  padding: 12px;
  display: flex;
  gap: 16px;
  overflow-y: auto;
}

.verdict-card {
  width: 140px;
  min-height: 80px;
  border: 1px solid var(--color-border);
  padding: 8px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
  position: relative;
}

.verdict-label { font-size: 0.7em; opacity: 0.6; margin-bottom: 4px; }
.verdict-value { font-weight: bold; font-size: 0.9em; letter-spacing: 1px; }

.status-exact_clone { border-color: var(--color-accent); color: var(--color-accent); }
.status-optimized_clone { 
  border-color: var(--color-accent); 
  background: rgba(0,255,0,0.1); 
  color: var(--color-accent); 
  box-shadow: 0 0 15px var(--color-accent); 
  animation: pulse-glow 2s infinite;
}

@keyframes pulse-glow {
  0% { box-shadow: 0 0 5px var(--color-accent); }
  50% { box-shadow: 0 0 20px var(--color-accent); }
  100% { box-shadow: 0 0 5px var(--color-accent); }
}

.golden-sparkle {
  position: absolute;
  top: -2px;
  right: -2px;
  width: 12px;
  height: 12px;
  background: var(--color-foreground);
  clip-path: polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%);
  animation: rotate-sparkle 1.5s infinite linear;
}

@keyframes rotate-sparkle {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.fidelity-badge {
  background: var(--color-accent);
  color: var(--color-background);
  padding: 0 6px;
  font-size: 0.7em;
  font-weight: bold;
}

.verdict-details { flex: 1; display: flex; flex-direction: column; gap: 4px; justify-content: flex-start; }
.detail-row { display: flex; justify-content: space-between; font-size: 0.8em; border-bottom: 1px dashed rgba(255, 255, 255, 0.13); padding-bottom: 2px; }
.d-label { opacity: 0.6; }
.d-value { font-family: var(--ide-font); font-weight: bold; }

.highlight-row {
  background: rgba(0, 255, 0, 0.15);
  border: 1px solid var(--color-accent);
  margin: 2px 0;
  padding: 2px 4px;
}

.advisory-divider {
  border-top: 1px dashed rgba(255, 255, 255, 0.27);
  margin-top: 6px;
  padding-top: 6px;
}
.advisory-label { color: var(--color-warning); opacity: 0.9; font-weight: bold; }
.advisory-note { color: var(--color-warning); opacity: 0.7; font-style: italic; font-weight: normal; font-size: 0.85em; }

.text-accent { color: var(--color-accent); }
.text-error { color: var(--color-error); }

.log-section {
  background: rgba(255, 255, 255, 0.02);
}

.log-container {
  flex: 1;
  overflow-y: auto;
  padding: 4px 12px;
  font-size: 0.8em;
  line-height: 1.2;
}

.log-entry {
  display: flex; gap: 8px; margin-bottom: 2px; white-space: pre-wrap; font-family: var(--ide-font);
}

.log-time { opacity: 0.5; min-width: 80px; }
.log-level { font-weight: bold; min-width: 50px; }

.log-info .log-level { color: var(--color-accent); }
.log-warn .log-level { color: var(--color-warning); }
.log-error .log-level { color: var(--color-error); }
.log-error .log-msg { color: var(--color-error); font-weight: bold; }

.log-empty {
  height: 100%; display: flex; align-items: center; justify-content: center; opacity: 0.3; letter-spacing: 2px;
}

.lab-footer {
  display: flex; justify-content: space-between; padding: 4px 12px; background: var(--color-surface); border-top: 1px solid var(--color-border); font-size: 0.85em; align-items: center;
}

.process-stages { display: flex; gap: 8px; }

.stage { padding: 1px 6px; border: 1px solid var(--color-border); font-size: 0.75em; opacity: 0.4; color: var(--color-foreground); }

.stage.active { opacity: 1; border-color: var(--color-accent); color: var(--color-accent); background: rgba(0, 255, 0, 0.1); box-shadow: 0 0 4px var(--color-accent); }

.budget-meter { display: flex; align-items: center; gap: 12px; }

.progress-bar { width: 100px; height: 8px; border: 1px solid var(--color-border); }

.progress-bar .fill { height: 100%; background: var(--color-accent); transition: width 0.1s linear; }

.timer { color: var(--color-foreground); }
.timer-warn { color: var(--color-warning); }
.timer-error { color: var(--color-error); font-weight: bold; }

/* --- Heat-map overlay + toggle --- */
.heat-overlay {
  position: absolute;
  inset: 0;
  margin: 0;
  padding: 8px;
  font-family: var(--ide-font);
  font-size: 0.85em;
  line-height: 1.4;
  white-space: pre-wrap;
  word-break: break-all;
  overflow: auto;
  background: var(--color-background);
  color: var(--color-foreground);
  pointer-events: auto;
}
.heat-overlay span { display: inline; }

.heat-toggle { margin-left: 12px; display: inline-flex; gap: 4px; align-items: center; }
.heat-toggle button {
  font-family: var(--ide-font);
  font-size: 0.7em;
  padding: 2px 6px;
  background: rgba(255, 255, 255, 0.04);
  color: var(--color-foreground);
  border: 1px solid var(--color-border);
  cursor: pointer;
}
.heat-toggle button.active { background: var(--color-accent); color: var(--color-background); border-color: var(--color-accent); }
.heat-toggle button:disabled { opacity: 0.4; cursor: not-allowed; }

/* --- OPTIMIZATION_METRICS panel --- */
.metrics-section {
  border-right: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.025);
  /* Layout is governed by .bottom-panels (display: flex, min-height: 0,
     overflow: hidden). Section-title stays pinned at the top; the body
     scrolls so the histogram cannot push the footer off the page. */
}
.metrics-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px;
}
.metric-cell {
  border: 1px solid var(--color-border);
  padding: 6px 8px;
  background: rgba(255, 255, 255, 0.03);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.metric-cell-wide { grid-column: 1 / -1; }
.metric-label {
  font-size: 0.7em;
  opacity: 0.65;
  letter-spacing: 1px;
}
.metric-caveat {
  font-size: 0.85em;
  opacity: 0.55;
  font-style: italic;
  margin-left: 6px;
}
.metric-value {
  font-family: var(--ide-font);
  font-size: 1.1em;
  font-weight: bold;
  color: var(--color-accent);
}

.histogram { display: flex; flex-direction: column; gap: 4px; }
.histogram-title { font-size: 0.75em; opacity: 0.7; letter-spacing: 1px; }
.histogram-rows { display: flex; flex-direction: column; gap: 2px; }
.histogram-row {
  display: grid;
  grid-template-columns: 100px 1fr 60px;
  align-items: center;
  gap: 6px;
  font-size: 0.8em;
}
.hg-type { font-family: var(--ide-font); opacity: 0.85; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hg-bar { background: var(--color-accent); height: 8px; min-width: 2px; opacity: 0.7; }
.hg-count { font-family: var(--ide-font); text-align: right; opacity: 0.85; }
</style>
