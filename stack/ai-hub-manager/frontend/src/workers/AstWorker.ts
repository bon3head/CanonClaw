import * as TreeSitter from 'web-tree-sitter';
import { parseSource } from './bashParser';
import type { TsNode } from './bashParser';
import { withInstrumentation, buildLabMetrics, type LabMetrics } from './lab-instrumentation';

// --- WASI Polyfill ---
const wasiShim = {
  clock_time_get: (id: number, precision: bigint, out: number) => 0,
  fd_write: () => 0,
  fd_close: () => 0,
  fd_seek: () => 0,
  proc_exit: () => {},
  environ_get: () => 0,
  environ_sizes_get: () => 0,
};

// @ts-ignore
if (!self.wasi_snapshot_preview1) {
  // @ts-ignore
  self.wasi_snapshot_preview1 = wasiShim;
}

const originalInstantiate = WebAssembly.instantiate;
// @ts-ignore
WebAssembly.instantiate = function(buffer, importObject) {
  if (importObject) {
    if (!importObject.wasi_snapshot_preview1) importObject.wasi_snapshot_preview1 = wasiShim;
    if (importObject.wasi_snapshot_preview1) {
      Object.assign(importObject.wasi_snapshot_preview1, wasiShim);
    }
    if (importObject.env && !importObject.env.clock_time_get) {
       importObject.env.clock_time_get = wasiShim.clock_time_get;
    }
  }
  return originalInstantiate.apply(this, arguments as any);
};

// --- Types ---
export interface AstNodeView {
  id: string;
  parentId: string | null;
  type: string;
  startByte: number;
  endByte: number;
  textHash: number;
  driftStatus: 'MATCH' | 'EXTRA' | 'MISSING' | 'MISMATCH';
  isOracle: boolean;
}

// --- Helper for UI Logging ---
function uiLog(message: string, level: 'INFO' | 'WARN' | 'ERROR' = 'INFO') {
  const mem = (performance as any).memory;
  const memoryInfo = mem ? ` [MEM:${Math.round(mem.usedJSHeapSize / 1024 / 1024)}MB]` : '';
  self.postMessage({ type: 'LOG', payload: { message: `${message}${memoryInfo}`, level, timestamp: Date.now() } });
}

function updateProcessStatus(stage: 'IDLE' | 'ORACLE_PARSE' | 'PORT_PARSE' | 'DIFFING') {
  self.postMessage({ type: 'PROCESS_STATUS', payload: { stage } });
}

// Handle different import styles for web-tree-sitter 0.25+
// Resolve both Parser class and Language class from the namespace
const Parser: any = (TreeSitter as any).Parser || (TreeSitter as any).default || TreeSitter;
const Language: any = (TreeSitter as any).Language || (Parser as any).Language;

let parser: any = null;
let initPromise: Promise<void> | null = null;

// Simple string hash
function hashString(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return hash >>> 0;
}

// Generate stable key
function getStableKey(type: string, startByte: number, endByte: number, textHash: number): string {
  return `${type}:${startByte}:${endByte}:${textHash}`;
}

async function initParser() {
  if (initPromise) return initPromise;
  
  initPromise = (async () => {
    try {
      if (typeof Parser.init !== 'function') {
        throw new Error(`Parser.init is not a function (Found keys: ${Object.keys(Parser).join(', ')})`);
      }

      uiLog('BOOT: Initializing web-tree-sitter core...');
      await Parser.init({
        locateFile(scriptName: string, _scriptDirectory: string) {
          const path = `/wasm/${scriptName}`;
          uiLog(`LOAD: Fetching ${scriptName} -> ${path}`);
          return path;
        },
      });
      
      uiLog('BOOT: WASM core linked successfully.');
      
      if (!Language) {
        throw new Error('Language class not found in web-tree-sitter exports.');
      }

      uiLog('LOAD: Loading tree-sitter-bash.wasm...');
      parser = new Parser();
      const Bash = await Language.load('/wasm/tree-sitter-bash.wasm');
      
      uiLog('CONFIG: Mapping BASH grammar...');
      parser.setLanguage(Bash);
      uiLog('CRYPTO: Stable-Key Matching Algorithm ready.', 'INFO');
      uiLog('READY: Laboratory Online.', 'INFO');
    } catch (err: any) {
      uiLog(`FATAL: ${err.message}`, 'ERROR');
      if (err.stack) uiLog(`STACK: ${err.stack.split('\n')[0]}`, 'ERROR');
      throw err;
    }
  })();
  
  return initPromise;
}

function flattenOracle(node: any, parentId: string | null, list: AstNodeView[], map: Map<string, AstNodeView>) {
  const textHash = hashString(node.text);
  const id = getStableKey(node.type, node.startIndex, node.endIndex, textHash);
  
  let uniqueId = id;
  let counter = 1;
  while (map.has(uniqueId)) {
    uniqueId = `${id}-${counter++}`;
  }

  const view: AstNodeView = {
    id: uniqueId,
    parentId,
    type: node.type,
    startByte: node.startIndex,
    endByte: node.endIndex,
    textHash,
    driftStatus: 'MATCH', 
    isOracle: true
  };
  
  list.push(view);
  map.set(uniqueId, view);

  for (let i = 0; i < node.childCount; i++) {
    const child = node.child(i);
    if (child) {
      flattenOracle(child, uniqueId, list, map);
    }
  }
}

function flattenPort(node: TsNode, parentId: string | null, list: AstNodeView[], map: Map<string, AstNodeView>) {
  const textHash = hashString(node.text);
  const id = getStableKey(node.type, node.startIndex, node.endIndex, textHash);
  
  let uniqueId = id;
  let counter = 1;
  while (map.has(uniqueId)) {
    uniqueId = `${id}-${counter++}`;
  }

  const view: AstNodeView = {
    id: uniqueId,
    parentId,
    type: node.type,
    startByte: node.startIndex,
    endByte: node.endIndex,
    textHash,
    driftStatus: 'MATCH', 
    isOracle: false
  };
  
  list.push(view);
  map.set(uniqueId, view);

  if (node.children) {
    for (const child of node.children) {
      flattenPort(child, uniqueId, list, map);
    }
  }
}

// O(N) Diff Engine
function computeDiff(oracleMap: Map<string, AstNodeView>, portMap: Map<string, AstNodeView>) {
  let mismatches = 0;
  let missingNodes = 0;
  let extraNodes = 0;

  uiLog(`DIFF: Matching ${oracleMap.size} Oracle nodes against ${portMap.size} Port nodes...`);

  for (const [id, oracleNode] of oracleMap.entries()) {
    const portNode = portMap.get(id);
    if (!portNode) {
      oracleNode.driftStatus = 'MISSING';
      missingNodes++;
    } else {
      oracleNode.driftStatus = 'MATCH';
      portNode.driftStatus = 'MATCH';
    }
  }

  for (const [id, portNode] of portMap.entries()) {
    if (!oracleMap.has(id)) {
      portNode.driftStatus = 'EXTRA';
      extraNodes++;
    }
  }

  return { mismatches, missingNodes, extraNodes };
}

self.onmessage = async (e: MessageEvent) => {
  const { code, type } = e.data;
  
  if (type === 'INIT') {
    try {
      await initParser();
      self.postMessage({ type: 'READY' });
    } catch (err: any) {
      self.postMessage({ type: 'ERROR', error: err.message });
    }
    return;
  }
  
  if (type === 'PARSE') {
    const startTime = performance.now();
    try {
      await initParser();
      const ITERATIONS = 100;
      
      updateProcessStatus('ORACLE_PARSE');
      uiLog(`ORACLE: Benchmarking WASM parse (${ITERATIONS} iterations)...`);
      const oracleStart = performance.now();
      let tree = null;
      for (let i = 0; i < ITERATIONS; i++) {
        tree = parser!.parse(code);
      }
      const oracleEnd = performance.now();
      const oracleParseTime = (oracleEnd - oracleStart) / ITERATIONS;
      uiLog(`ORACLE: Avg Duration: ${oracleParseTime.toFixed(6)}ms`);

      const oracleList: AstNodeView[] = [];
      const oracleMap = new Map<string, AstNodeView>();
      let oracleErrors = 0;
      
      const walkOracleErrors = (node: any) => {
        if (node.type === 'ERROR') {
          oracleErrors++;
          uiLog(`ORACLE: Syntax Error detected at [${node.startIndex}:${node.endIndex}]`, 'ERROR');
        }
        for (let i = 0; i < node.childCount; i++) walkOracleErrors(node.child(i));
      };
      walkOracleErrors(tree!.rootNode);
      
      flattenOracle(tree!.rootNode, null, oracleList, oracleMap);
      uiLog(`ORACLE: Produced ${oracleList.length} nodes. Errors: ${oracleErrors}`);
      
      updateProcessStatus('PORT_PARSE');
      uiLog(`PORT: Benchmarking TypeScript parse (${ITERATIONS} iterations)...`);
      const portStart = performance.now();
      let portTree = null;
      for (let i = 0; i < ITERATIONS; i++) {
        portTree = parseSource(code, 50);
      }
      const portEnd = performance.now();
      const portParseTime = (portEnd - portStart) / ITERATIONS;
      uiLog(`PORT: Avg Duration: ${portParseTime.toFixed(6)}ms`);

      // --- Deterministic Instrumentation Pass (single parse, no timing) ---
      // The 100-iter loop above benchmarks wall time. This single instrumented
      // pass collects regex-exec count, byte-read count, byte-read heat map,
      // and AST-derived metrics (depth, fanout, histogram, nesting-depth map).
      // These are the same on every run for the same input — that's the point.
      uiLog('METRICS: Single instrumented parse for deterministic counters...');
      let labMetrics: LabMetrics | null = null;
      try {
        const instr = withInstrumentation(code, () => parseSource(code, 50));
        labMetrics = buildLabMetrics(instr, instr.result as any, code.length);
        uiLog(
          `METRICS: nodes=${labMetrics.totalNodes} depth=${labMetrics.maxDepth} ` +
            `fanout=${labMetrics.avgFanout} regex=${labMetrics.regexExecCount} ` +
            `bytes=${labMetrics.byteReadCount}`,
        );
      } catch (err: any) {
        uiLog(`METRICS: instrumentation pass failed: ${err.message}`, 'WARN');
      }

      const portList: AstNodeView[] = [];
      const portMap = new Map<string, AstNodeView>();
      let portErrors = 0;

      const walkPortErrors = (node: TsNode) => {
        if (node.type === 'ERROR') {
          portErrors++;
          uiLog(`PORT: Syntax Error detected at [${node.startIndex}:${node.endIndex}]`, 'ERROR');
        }
        if (node.children) {
          for (const child of node.children) walkPortErrors(child);
        }
      };

      let totalNodes = oracleList.length;
      let extraNodes = 0;
      let missingNodes = 0;
      let mismatches = 0;

      if (portTree) {
        walkPortErrors(portTree);
        flattenPort(portTree, null, portList, portMap);
        uiLog(`PORT: Produced ${portList.length} nodes. Errors: ${portErrors}`);
        
        updateProcessStatus('DIFFING');
        const diffStats = computeDiff(oracleMap, portMap);
        mismatches = diffStats.mismatches;
        missingNodes = diffStats.missingNodes;
        extraNodes = diffStats.extraNodes;
        totalNodes = Math.max(oracleList.length, portList.length);
        uiLog(`DIFF: Done. Extra:${extraNodes}, Missing:${missingNodes}, Mismatch:${mismatches}`);
      } else {
        uiLog('PORT: Parser aborted (budget exceeded or error)', 'WARN');
        portErrors = 1; // Mark as error if it aborted
        for (const node of oracleList) {
          node.driftStatus = 'MISSING';
        }
        missingNodes = oracleList.length;
      }
      
      const totalTime = Math.round(performance.now() - startTime);
      updateProcessStatus('IDLE');

      // --- Intelligence Verdict Engine ---
      // Overall verdict is fidelity-only — the timing sample (1 mean of 100 iters,
      // not counterbalanced, no replicates, sub-timer-resolution on small inputs)
      // is not statistically valid as a gate. Speed numbers are surfaced as
      // advisory only; see AstLab.vue SPEED_ADVISORY label.
      let fidelityVerdict = 'PERFECT';
      let speedVerdict = 'COMPARABLE';
      let overallVerdict = 'EXACT_CLONE';

      if (extraNodes > 0 || missingNodes > 0 || mismatches > 0 || portErrors !== oracleErrors) {
        fidelityVerdict = 'FIDELITY_GAP';
        overallVerdict = 'REGRESSION';
      }

      const speedDelta = oracleParseTime - portParseTime;
      uiLog(`VERDICT: Speed Delta (advisory, not significance-gated): ${oracleParseTime.toFixed(6)}ms - ${portParseTime.toFixed(6)}ms = ${speedDelta.toFixed(6)}ms`);

      // Throughput is meaningful only when parse time is well above timer resolution.
      // performance.now() in browsers is coarsened to 100us-1ms; require >=0.05ms to
      // surface a throughput number, otherwise emit 0 (renders as "—" in the UI).
      const TIMER_NOISE_FLOOR_MS = 0.05;
      const oracleThroughput = oracleParseTime >= TIMER_NOISE_FLOOR_MS ? oracleList.length / oracleParseTime : 0;
      const portThroughput = portParseTime >= TIMER_NOISE_FLOOR_MS ? portList.length / portParseTime : 0;

      // Speed verdict is advisory only — does NOT promote overall verdict.
      if (portParseTime < oracleParseTime * 0.5) {
        speedVerdict = 'PORT_FASTER_ADVISORY';
      } else if (portParseTime > oracleParseTime * 1.5) {
        speedVerdict = 'PORT_SLOWER_ADVISORY';
      }

      // Serialize labMetrics; Uint16/Uint32Array transfer cleanly via
      // structured clone, so pass them through directly.
      const metricsPayload = labMetrics
        ? {
            totalNodes: labMetrics.totalNodes,
            maxDepth: labMetrics.maxDepth,
            avgFanout: labMetrics.avgFanout,
            nodeTypeHistogram: labMetrics.nodeTypeHistogram,
            astNestingDepth: labMetrics.astNestingDepth,
            regexExecCount: labMetrics.regexExecCount,
            byteReadCount: labMetrics.byteReadCount,
            byteReadHeatmap: labMetrics.byteReadHeatmap,
          }
        : null;

      self.postMessage({
        type: 'RESULT',
        payload: {
          oracleNodes: oracleList,
          portNodes: portList,
          report: {
            totalNodes,
            extraNodes,
            missingNodes,
            mismatches,
            oracleErrors,
            portErrors,
            oracleTime: oracleParseTime,
            portTime: portParseTime,
            processingTime: totalTime,
            nodeCount: portList.length,
            verdict: {
              fidelity: fidelityVerdict,
              speed: speedVerdict,
              overall: overallVerdict,
              speedDelta: Math.round(speedDelta * 10000) / 10000,
              oracleThroughput: Math.round(oracleThroughput),
              portThroughput: Math.round(portThroughput),
            },
            metrics: metricsPayload,
          },
        },
      });
    } catch (err: any) {
      uiLog(`Parse failed: ${err.message}`, 'ERROR');
      updateProcessStatus('IDLE');
      self.postMessage({ type: 'ERROR', error: err.message });
    }
  }
};
