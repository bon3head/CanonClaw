// Deterministic instrumentation toolkit for the AST Lab.
//
// Constraint: backend src/ash-core/safety/bash-parser/bashParser.ts is a
// byte-identical port of CC's ast.ts (verbatim-port discipline). The frontend
// mirror at stack/.../workers/bashParser.ts is enforced byte-equal via
// tests/ash/safety/bash-parser/mirror.test.ts. So all instrumentation must be
// applied from OUTSIDE the parser, without editing its source.
//
// Approach: temporarily patch select String.prototype and RegExp.prototype
// methods for the duration of a parse, and walk the resulting AST. The patches
// are restored in a finally so a thrown parse leaves the prototypes clean.
//
// Caveats (acknowledged honestly):
//  * Bracket access src[i] cannot be intercepted on a primitive string at the
//    prototype level. ~40 such sites exist in bashParser.ts. BYTE_READ_COUNT is
//    therefore a LOWER BOUND — it reflects charCodeAt + slice + startsWith only.
//  * The patches are global within the worker for the duration of the parse.
//    Workers are isolated; the parser is the only string-byte-reader in this
//    scope. This is documented and verified by the lab-instrumentation test.

export interface LabMetrics {
  // Tree-walk metrics (always reliable, derived from produced AST)
  totalNodes: number;
  maxDepth: number;
  avgFanout: number; // children sum / non-leaf count, 0 if no non-leaf
  nodeTypeHistogram: Record<string, number>;
  // Per-byte AST nesting depth — how many nodes span each byte.
  // Length === source.length. Useful as a "where the work concentrates" heat map.
  astNestingDepth: Uint16Array;

  // Patch-based metrics (partial; see caveats above)
  regexExecCount: number; // every RegExp.prototype.exec call during parse
  byteReadCount: number; // sum of bytes read via charCodeAt/slice/startsWith
  // Per-byte read count — same caveats; lower bound on lexer cursor visits.
  byteReadHeatmap: Uint32Array;
}

export interface InstrumentationResult<T> {
  result: T;
  metrics: LabMetrics;
}

interface AstNodeLike {
  type: string;
  startIndex?: number;
  endIndex?: number;
  children?: AstNodeLike[] | null;
  childCount?: number;
  child?: (i: number) => AstNodeLike;
}

function walkChildren(node: AstNodeLike, visit: (c: AstNodeLike) => void): void {
  if (node.children && node.children.length > 0) {
    for (const c of node.children) visit(c);
    return;
  }
  if (typeof node.childCount === 'number' && typeof node.child === 'function') {
    for (let i = 0; i < node.childCount; i++) visit(node.child(i));
  }
}

export function computeTreeMetrics(root: AstNodeLike | null, sourceLen: number): {
  totalNodes: number;
  maxDepth: number;
  avgFanout: number;
  nodeTypeHistogram: Record<string, number>;
  astNestingDepth: Uint16Array;
} {
  const histogram: Record<string, number> = {};
  const astNestingDepth = new Uint16Array(sourceLen);
  let totalNodes = 0;
  let maxDepth = 0;
  let childrenSum = 0;
  let nonLeafCount = 0;

  if (!root) {
    return { totalNodes: 0, maxDepth: 0, avgFanout: 0, nodeTypeHistogram: {}, astNestingDepth };
  }

  function visit(node: AstNodeLike, depth: number): void {
    totalNodes++;
    if (depth > maxDepth) maxDepth = depth;
    histogram[node.type] = (histogram[node.type] || 0) + 1;

    const start = node.startIndex ?? 0;
    const end = node.endIndex ?? 0;
    const clampedEnd = Math.min(end, sourceLen);
    for (let i = Math.max(0, start); i < clampedEnd; i++) {
      // Saturate at u16 max to avoid overflow on pathological inputs
      if (astNestingDepth[i] < 0xffff) astNestingDepth[i]++;
    }

    let childCount = 0;
    walkChildren(node, (c) => {
      childCount++;
      visit(c, depth + 1);
    });
    if (childCount > 0) {
      nonLeafCount++;
      childrenSum += childCount;
    }
  }

  visit(root, 0);

  const avgFanout = nonLeafCount > 0 ? Math.round((childrenSum / nonLeafCount) * 100) / 100 : 0;
  return { totalNodes, maxDepth, avgFanout, nodeTypeHistogram: histogram, astNestingDepth };
}

/**
 * Run `fn` with String/RegExp prototype patches in place to count byte reads
 * and regex executions. Patches are restored in finally even on throw.
 *
 * The byteRead counters only fire for charCodeAt/slice/startsWith calls made
 * on the specific `code` string (identified by length + first-16-char prefix
 * fingerprint, which is cheap and reliable in practice for the worker's
 * limited string population).
 */
export function withInstrumentation<T>(code: string, fn: () => T): InstrumentationResult<T> {
  const byteReadHeatmap = new Uint32Array(code.length);
  let regexExecCount = 0;
  let byteReadCount = 0;

  // Capture originals BEFORE building isSourceString, because isSourceString
  // must call the ORIGINAL charCodeAt — otherwise it would recurse into the
  // patched version (which would then call isSourceString, ad infinitum).
  const origCharCodeAt = String.prototype.charCodeAt;
  const origSlice = String.prototype.slice;
  const origStartsWith = String.prototype.startsWith;
  const origExec = RegExp.prototype.exec;

  // Fast identity test for the source string. Length + first-16-char-code
  // fingerprint, computed via the *unpatched* charCodeAt. Collisions are
  // theoretically possible but the worker only handles the source code, so any
  // other string of identical length and prefix would have to be passed through
  // one of the patched methods to count — vanishingly unlikely in practice.
  const srcLen = code.length;
  const fpLen = Math.min(16, srcLen);
  const srcFp = new Array<number>(fpLen);
  for (let i = 0; i < fpLen; i++) srcFp[i] = origCharCodeAt.call(code, i);

  function isSourceString(s: unknown): boolean {
    if (typeof s !== 'string' && !(s instanceof String)) return false;
    // .length is a property access, not a patched method — safe.
    const len = (s as { length: number }).length;
    if (len !== srcLen) return false;
    for (let i = 0; i < fpLen; i++) {
      if (origCharCodeAt.call(s as string, i) !== srcFp[i]) return false;
    }
    return true;
  }

  String.prototype.charCodeAt = function (index: number): number {
    if (isSourceString(this)) {
      byteReadCount++;
      const i = index | 0;
      if (i >= 0 && i < srcLen && byteReadHeatmap[i] < 0xffffffff) byteReadHeatmap[i]++;
    }
    return origCharCodeAt.call(this, index);
  };

  String.prototype.slice = function (start?: number, end?: number): string {
    if (isSourceString(this)) {
      const s = start === undefined ? 0 : start < 0 ? Math.max(0, srcLen + start) : Math.min(srcLen, start);
      const e = end === undefined ? srcLen : end < 0 ? Math.max(0, srcLen + end) : Math.min(srcLen, end);
      const span = Math.max(0, e - s);
      byteReadCount += span;
      for (let i = s; i < e; i++) {
        if (byteReadHeatmap[i] < 0xffffffff) byteReadHeatmap[i]++;
      }
    }
    return origSlice.call(this, start, end);
  };

  String.prototype.startsWith = function (searchString: string, position?: number): boolean {
    if (isSourceString(this)) {
      const pos = position === undefined ? 0 : Math.max(0, Math.min(srcLen, position | 0));
      const span = Math.min(searchString.length, srcLen - pos);
      byteReadCount += span;
      for (let i = pos; i < pos + span; i++) {
        if (byteReadHeatmap[i] < 0xffffffff) byteReadHeatmap[i]++;
      }
    }
    return origStartsWith.call(this, searchString, position);
  };

  RegExp.prototype.exec = function (str: string): RegExpExecArray | null {
    regexExecCount++;
    return origExec.call(this, str);
  };

  try {
    const result = fn();
    return {
      result,
      metrics: {
        // Tree metrics filled in by caller (needs the AST root + source length)
        totalNodes: 0,
        maxDepth: 0,
        avgFanout: 0,
        nodeTypeHistogram: {},
        astNestingDepth: new Uint16Array(0),
        regexExecCount,
        byteReadCount,
        byteReadHeatmap,
      },
    };
  } finally {
    String.prototype.charCodeAt = origCharCodeAt;
    String.prototype.slice = origSlice;
    String.prototype.startsWith = origStartsWith;
    RegExp.prototype.exec = origExec;
  }
}

/**
 * Convenience: build a `LabMetrics` from a parsed root + the instrumentation result.
 */
export function buildLabMetrics(
  partial: InstrumentationResult<unknown>,
  root: AstNodeLike | null,
  sourceLen: number,
): LabMetrics {
  const tree = computeTreeMetrics(root, sourceLen);
  return {
    totalNodes: tree.totalNodes,
    maxDepth: tree.maxDepth,
    avgFanout: tree.avgFanout,
    nodeTypeHistogram: tree.nodeTypeHistogram,
    astNestingDepth: tree.astNestingDepth,
    regexExecCount: partial.metrics.regexExecCount,
    byteReadCount: partial.metrics.byteReadCount,
    byteReadHeatmap: partial.metrics.byteReadHeatmap,
  };
}
