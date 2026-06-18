# Agentic Fact Sheet — SP1 Phase 1: Deterministic Gate — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the deterministic core of the Agentic Fact Sheet verification pipeline — the verdict-aggregation engine plus the four no-LLM layers (A spec-provenance, B test-first, C execution-grounding, D symbol/API-verify) behind a single `LayerVerifier` port — so a hallucinated symbol or an unverifiable claim is mechanically rejected before any LLM spend.

**Architecture:** A pure domain pipeline in `src/ash-core/factsheet/`. `verifyFact()` runs ordered `LayerVerifier`s (cheap/deterministic first, short-circuit on hard fail) and aggregates their `LayerResult`s into a `VerificationRecord` with an `overall` verdict of `pass | fail | needs-human-review`. All I/O (filesystem, shell, type-checker) is injected via a `VerifyCtx`, so every layer is unit-testable with fakes; one real `TypeChecker` adapter wraps `tsc`. This is SP1 Phase 1; layers E/F/G/H (round-trip, confidence, judge+mutation, tamper-evidence) follow in Phase 2 and plug into the same port.

**Tech Stack:** TypeScript (strict, ESNext, `moduleResolution: bundler`), `bun:test`, path alias `@ash/* → src/ash-core/*`, local `tsc 6.0.3` (`./node_modules/.bin/tsc`), tdd-guard strict.

## Global Constraints

- Test framework is `bun:test` only — `import { test, expect } from "bun:test"`. NOT Jest/Vitest.
- Imports use the `@ash/*` alias (e.g. `@ash/factsheet/types`), matching existing modules.
- TypeScript strict mode; no `any` in domain code; pure domain (`types.ts`, `pipeline.ts`, `layers/*`) does NO direct I/O — all I/O via injected `VerifyCtx` adapters.
- tdd-guard stays strict (`{"guardEnabled":true}`); failing-test-first always; watch each test fail for the right reason before implementing.
- One task = one commit, prefix `feat(fact-sheet-<layer>): …` or `test(fact-sheet): …`; `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`; no `--no-verify`; stage explicit file lists (no `git add -A`).
- Never hand-edit `.facts`/`.facts.staging`; never edit `*.py`/KAME; no `git push` without explicit authorization.
- New domain module path: `src/ash-core/factsheet/`; tests: `tests/ash/factsheet/` (auto-covered by the `test` script `bun test tests/ash tests/ui`).
- Implements `docs/CANONCLAW_MASTER_TIMELINE.md` items FS-0, FS-A.*, FS-B.*, FS-C.*, FS-D.* and design `docs/superpowers/specs/2026-06-18-agentic-fact-sheet-design.md` §2–§4. Tick the corresponding master-timeline checkbox at each task's commit.

---

### Task 1: Domain types + verdict aggregation

**Files:**
- Create: `src/ash-core/factsheet/types.ts`
- Create: `src/ash-core/factsheet/pipeline.ts`
- Test: `tests/ash/factsheet/aggregate.test.ts`

**Interfaces:**
- Produces: `Verdict`, `Fact`, `ChangedFile`, `Diff`, `LayerResult`, `LayerVerifier`, `VerifyCtx`, `TypeChecker`, `TypeDiag`, `VerificationRecord` (in `types.ts`); `aggregate(results: LayerResult[], layers: LayerVerifier[]): Verdict` (in `pipeline.ts`).

- [ ] **Step 1: Write the failing test**

```ts
// tests/ash/factsheet/aggregate.test.ts
import { test, expect } from "bun:test";
import { aggregate } from "@ash/factsheet/pipeline";
import type { LayerResult, LayerVerifier } from "@ash/factsheet/types";

const stubLayer = (layer: LayerResult["layer"], required: boolean): LayerVerifier => ({
  layer,
  required,
  verify: async () => ({ layer, verdict: "pass", reason: "" }),
});

const res = (layer: LayerResult["layer"], verdict: LayerResult["verdict"]): LayerResult => ({
  layer,
  verdict,
  reason: "",
});

test("all required layers pass => overall pass", () => {
  const layers = [stubLayer("A", true), stubLayer("B", true)];
  expect(aggregate([res("A", "pass"), res("B", "pass")], layers)).toBe("pass");
});

test("any required fail => overall fail (even if others pass)", () => {
  const layers = [stubLayer("A", true), stubLayer("B", true)];
  expect(aggregate([res("A", "pass"), res("B", "fail")], layers)).toBe("fail");
});

test("no fail but a required needs-human-review => overall needs-human-review", () => {
  const layers = [stubLayer("A", true), stubLayer("B", true)];
  expect(aggregate([res("A", "pass"), res("B", "needs-human-review")], layers)).toBe(
    "needs-human-review",
  );
});

test("a required layer with no result => needs-human-review (cannot claim pass unrun)", () => {
  const layers = [stubLayer("A", true), stubLayer("B", true)];
  expect(aggregate([res("A", "pass")], layers)).toBe("needs-human-review");
});

test("an optional layer's fail does NOT fail the overall verdict", () => {
  const layers = [stubLayer("A", true), stubLayer("E", false)];
  expect(aggregate([res("A", "pass"), res("E", "fail")], layers)).toBe("pass");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/ash/factsheet/aggregate.test.ts`
Expected: FAIL — `Cannot find module '@ash/factsheet/pipeline'` (and types).

- [ ] **Step 3: Write minimal implementation**

```ts
// src/ash-core/factsheet/types.ts
/**
 * Agentic Fact Sheet — domain types (SP1).
 * Pure: no I/O. All adapters are injected via VerifyCtx.
 * See docs/superpowers/specs/2026-06-18-agentic-fact-sheet-design.md §2-§4.
 */
export type Lifecycle = "draft" | "spec" | "implemented";
export type Verdict = "pass" | "fail" | "needs-human-review";
export type LayerId = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H";

export interface Fact {
  id: string;
  label: string;
  command?: string;
  specRef?: string;
  lifecycle: Lifecycle;
  tags: string[];
}

export interface ChangedFile {
  path: string;
  lang: "ts" | "go" | "rust" | "other";
}

export interface Diff {
  implHash: string;
  testHash: string;
  changedFiles: ChangedFile[];
  testCommittedAt?: number;
  implCommittedAt?: number;
}

export interface LayerResult {
  layer: LayerId;
  verdict: Verdict;
  score?: number;
  reason: string;
  evidence?: string;
}

export interface TypeDiag {
  file: string;
  line: number;
  code: string;
  message: string;
  missingSymbol: boolean;
}

export interface TypeChecker {
  check(files: ChangedFile[]): TypeDiag[];
}

export interface VerifyCtx {
  now(): number;
  fs: { exists(path: string): boolean };
  cmd: { run(command: string): { code: number; stdout: string; stderr: string } };
  typeChecker: TypeChecker;
}

export interface LayerVerifier {
  layer: LayerId;
  required: boolean;
  verify(fact: Fact, diff: Diff, ctx: VerifyCtx): Promise<LayerResult>;
}

export interface VerificationRecord {
  factId: string;
  implHash: string;
  testHash: string;
  results: LayerResult[];
  overall: Verdict;
  promotedBy?: string;
  at: number;
}
```

```ts
// src/ash-core/factsheet/pipeline.ts
/**
 * Verification pipeline (SP1) — verdict aggregation + ordered execution.
 * See design spec §3. Pure: orchestration only.
 */
import type { LayerResult, LayerVerifier, Verdict } from "./types";

export function aggregate(results: LayerResult[], layers: LayerVerifier[]): Verdict {
  const required = layers.filter((l) => l.required).map((l) => l.layer);
  const byLayer = new Map(results.map((r) => [r.layer, r]));

  for (const layer of required) {
    if (byLayer.get(layer)?.verdict === "fail") return "fail";
  }
  for (const layer of required) {
    const r = byLayer.get(layer);
    // A missing or non-pass required layer cannot yield "pass".
    if (!r || r.verdict !== "pass") return "needs-human-review";
  }
  return "pass";
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/ash/factsheet/aggregate.test.ts`
Expected: PASS (5 tests). Then `./node_modules/.bin/tsc --noEmit 2>&1 | grep factsheet` → no output.

- [ ] **Step 5: Commit**

```bash
git add src/ash-core/factsheet/types.ts src/ash-core/factsheet/pipeline.ts tests/ash/factsheet/aggregate.test.ts
git commit -m "feat(fact-sheet-core): domain types + verdict aggregation

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: `verifyFact` orchestration + short-circuit

**Files:**
- Modify: `src/ash-core/factsheet/pipeline.ts` (add `verifyFact`)
- Test: `tests/ash/factsheet/verifyFact.test.ts`

**Interfaces:**
- Consumes: `aggregate`, all `types.ts` types.
- Produces: `verifyFact(fact: Fact, diff: Diff, ctx: VerifyCtx, layers: LayerVerifier[]): Promise<VerificationRecord>`. Runs layers in array order; on the first `required` layer returning `fail`, stops (does NOT call later layers); aggregates all collected results.

- [ ] **Step 1: Write the failing test**

```ts
// tests/ash/factsheet/verifyFact.test.ts
import { test, expect } from "bun:test";
import { verifyFact } from "@ash/factsheet/pipeline";
import type { Diff, Fact, LayerResult, LayerVerifier, VerifyCtx } from "@ash/factsheet/types";

const fact: Fact = { id: "f1", label: "x", lifecycle: "spec", tags: [] };
const diff: Diff = { implHash: "ih", testHash: "th", changedFiles: [] };
const ctx = { now: () => 42 } as unknown as VerifyCtx;

const layer = (
  id: LayerResult["layer"],
  required: boolean,
  verdict: LayerResult["verdict"],
  calls: string[],
): LayerVerifier => ({
  layer: id,
  required,
  verify: async () => {
    calls.push(id);
    return { layer: id, verdict, reason: "" };
  },
});

test("verifyFact runs all layers and records overall pass + hashes + timestamp", async () => {
  const calls: string[] = [];
  const rec = await verifyFact(fact, diff, ctx, [
    layer("A", true, "pass", calls),
    layer("C", true, "pass", calls),
  ]);
  expect(calls).toEqual(["A", "C"]);
  expect(rec.overall).toBe("pass");
  expect(rec.factId).toBe("f1");
  expect(rec.implHash).toBe("ih");
  expect(rec.testHash).toBe("th");
  expect(rec.at).toBe(42);
  expect(rec.results).toHaveLength(2);
});

test("verifyFact short-circuits: a required fail stops later layers from running", async () => {
  const calls: string[] = [];
  const rec = await verifyFact(fact, diff, ctx, [
    layer("A", true, "fail", calls),
    layer("D", true, "pass", calls),
  ]);
  expect(calls).toEqual(["A"]); // D never ran
  expect(rec.overall).toBe("fail");
  expect(rec.results).toHaveLength(1);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/ash/factsheet/verifyFact.test.ts`
Expected: FAIL — `verifyFact is not a function` / not exported.

- [ ] **Step 3: Write minimal implementation**

```ts
// append to src/ash-core/factsheet/pipeline.ts
import type { Diff, Fact, LayerResult, VerifyCtx, VerificationRecord } from "./types";

export async function verifyFact(
  fact: Fact,
  diff: Diff,
  ctx: VerifyCtx,
  layers: LayerVerifier[],
): Promise<VerificationRecord> {
  const results: LayerResult[] = [];
  for (const layer of layers) {
    const r = await layer.verify(fact, diff, ctx);
    results.push(r);
    if (layer.required && r.verdict === "fail") break;
  }
  return {
    factId: fact.id,
    implHash: diff.implHash,
    testHash: diff.testHash,
    results,
    overall: aggregate(results, layers),
    at: ctx.now(),
  };
}
```

(Merge the `import type` line into the existing one at the top of `pipeline.ts` to avoid a duplicate import.)

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/ash/factsheet/verifyFact.test.ts`
Expected: PASS (2 tests). `./node_modules/.bin/tsc --noEmit 2>&1 | grep factsheet` → no output.

- [ ] **Step 5: Commit**

```bash
git add src/ash-core/factsheet/pipeline.ts tests/ash/factsheet/verifyFact.test.ts
git commit -m "feat(fact-sheet-core): verifyFact orchestration with short-circuit

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: Layer A — spec-provenance

**Files:**
- Create: `src/ash-core/factsheet/layers/specProvenance.ts`
- Test: `tests/ash/factsheet/layers/specProvenance.test.ts`

**Interfaces:**
- Consumes: `Fact`, `VerifyCtx` (`ctx.fs.exists`).
- Produces: `specProvenanceLayer: LayerVerifier` (layer `"A"`, required). Rejects a fact with no `specRef`, or whose `specRef` (path portion before any `#anchor`) does not exist on disk.

- [ ] **Step 1: Write the failing test**

```ts
// tests/ash/factsheet/layers/specProvenance.test.ts
import { test, expect } from "bun:test";
import { specProvenanceLayer } from "@ash/factsheet/layers/specProvenance";
import type { Diff, Fact, VerifyCtx } from "@ash/factsheet/types";

const diff: Diff = { implHash: "i", testHash: "t", changedFiles: [] };
const ctxWith = (existing: string[]): VerifyCtx =>
  ({ fs: { exists: (p: string) => existing.includes(p) } }) as unknown as VerifyCtx;

const fact = (specRef?: string): Fact => ({
  id: "f",
  label: "x",
  lifecycle: "spec",
  tags: [],
  specRef,
});

test("fact with no specRef fails layer A", async () => {
  const r = await specProvenanceLayer.verify(fact(undefined), diff, ctxWith([]));
  expect(r.verdict).toBe("fail");
  expect(r.reason).toMatch(/no specRef/i);
});

test("fact whose specRef file is missing fails with a precise reason", async () => {
  const r = await specProvenanceLayer.verify(
    fact("openspec/specs/factsheet/spec.md#x"),
    diff,
    ctxWith([]),
  );
  expect(r.verdict).toBe("fail");
  expect(r.reason).toMatch(/openspec\/specs\/factsheet\/spec\.md/);
});

test("fact whose specRef file exists passes layer A (anchor stripped)", async () => {
  const r = await specProvenanceLayer.verify(
    fact("openspec/specs/factsheet/spec.md#clause-1"),
    diff,
    ctxWith(["openspec/specs/factsheet/spec.md"]),
  );
  expect(r.verdict).toBe("pass");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/ash/factsheet/layers/specProvenance.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

```ts
// src/ash-core/factsheet/layers/specProvenance.ts
/** Layer A — spec-provenance: every @implemented fact must reference a real spec clause. */
import type { LayerVerifier } from "../types";

export const specProvenanceLayer: LayerVerifier = {
  layer: "A",
  required: true,
  async verify(fact, _diff, ctx) {
    if (!fact.specRef) {
      return { layer: "A", verdict: "fail", reason: "no specRef: fact does not cite a spec clause" };
    }
    const path = fact.specRef.split("#")[0];
    if (!ctx.fs.exists(path)) {
      return { layer: "A", verdict: "fail", reason: `specRef target not found: ${path}` };
    }
    return { layer: "A", verdict: "pass", reason: `spec clause resolved: ${fact.specRef}` };
  },
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/ash/factsheet/layers/specProvenance.test.ts`
Expected: PASS (3 tests). tsc clean on the file.

- [ ] **Step 5: Commit**

```bash
git add src/ash-core/factsheet/layers/specProvenance.ts tests/ash/factsheet/layers/specProvenance.test.ts
git commit -m "feat(fact-sheet-A): spec-provenance layer (orphan code fails the gate)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4: Layer B — test-first ordering

**Files:**
- Create: `src/ash-core/factsheet/layers/testFirst.ts`
- Test: `tests/ash/factsheet/layers/testFirst.test.ts`

**Interfaces:**
- Consumes: `Diff` (`testCommittedAt`, `implCommittedAt`).
- Produces: `testFirstLayer: LayerVerifier` (layer `"B"`, required). `pass` iff `testCommittedAt <= implCommittedAt`; `fail` if impl preceded test; `needs-human-review` if either ordinal is undefined (ordering unknown — never silently pass).

- [ ] **Step 1: Write the failing test**

```ts
// tests/ash/factsheet/layers/testFirst.test.ts
import { test, expect } from "bun:test";
import { testFirstLayer } from "@ash/factsheet/layers/testFirst";
import type { Diff, Fact, VerifyCtx } from "@ash/factsheet/types";

const fact: Fact = { id: "f", label: "x", lifecycle: "spec", tags: [] };
const ctx = {} as VerifyCtx;
const diff = (testAt?: number, implAt?: number): Diff => ({
  implHash: "i",
  testHash: "t",
  changedFiles: [],
  testCommittedAt: testAt,
  implCommittedAt: implAt,
});

test("test committed before impl passes layer B", async () => {
  expect((await testFirstLayer.verify(fact, diff(1, 2), ctx)).verdict).toBe("pass");
});

test("test committed at same ordinal as impl passes (same commit, red-then-green)", async () => {
  expect((await testFirstLayer.verify(fact, diff(5, 5), ctx)).verdict).toBe("pass");
});

test("impl committed before test fails layer B", async () => {
  const r = await testFirstLayer.verify(fact, diff(3, 1), ctx);
  expect(r.verdict).toBe("fail");
  expect(r.reason).toMatch(/impl preceded test/i);
});

test("unknown ordering => needs-human-review (never a silent pass)", async () => {
  expect((await testFirstLayer.verify(fact, diff(undefined, 2), ctx)).verdict).toBe(
    "needs-human-review",
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/ash/factsheet/layers/testFirst.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

```ts
// src/ash-core/factsheet/layers/testFirst.ts
/** Layer B — test-first: the covering test must not be committed after the impl. */
import type { LayerVerifier } from "../types";

export const testFirstLayer: LayerVerifier = {
  layer: "B",
  required: true,
  async verify(_fact, diff) {
    const { testCommittedAt: t, implCommittedAt: i } = diff;
    if (t === undefined || i === undefined) {
      return { layer: "B", verdict: "needs-human-review", reason: "commit ordering unknown" };
    }
    if (t <= i) {
      return { layer: "B", verdict: "pass", reason: "test committed at or before impl" };
    }
    return { layer: "B", verdict: "fail", reason: "impl preceded test (TDD order violated)" };
  },
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/ash/factsheet/layers/testFirst.test.ts`
Expected: PASS (4 tests). tsc clean.

- [ ] **Step 5: Commit**

```bash
git add src/ash-core/factsheet/layers/testFirst.ts tests/ash/factsheet/layers/testFirst.test.ts
git commit -m "feat(fact-sheet-B): test-first ordering layer

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 5: Layer C — execution-grounding

**Files:**
- Create: `src/ash-core/factsheet/layers/executionGrounding.ts`
- Test: `tests/ash/factsheet/layers/executionGrounding.test.ts`

**Interfaces:**
- Consumes: `Fact` (`command`), `VerifyCtx` (`ctx.cmd.run`).
- Produces: `executionGroundingLayer: LayerVerifier` (layer `"C"`, required). Command-backed fact: run it, exit 0 → `pass`, non-zero → `fail` (reason includes stderr). Command-less fact → `needs-human-review` (manual fact, deferred to judge layer G).

- [ ] **Step 1: Write the failing test**

```ts
// tests/ash/factsheet/layers/executionGrounding.test.ts
import { test, expect } from "bun:test";
import { executionGroundingLayer } from "@ash/factsheet/layers/executionGrounding";
import type { Diff, Fact, VerifyCtx } from "@ash/factsheet/types";

const diff: Diff = { implHash: "i", testHash: "t", changedFiles: [] };
const fact = (command?: string): Fact => ({ id: "f", label: "x", lifecycle: "spec", tags: [], command });
const ctxRun = (code: number, stderr = ""): VerifyCtx =>
  ({ cmd: { run: () => ({ code, stdout: "", stderr }) } }) as unknown as VerifyCtx;

test("command exits 0 => pass", async () => {
  expect((await executionGroundingLayer.verify(fact("bun test x"), diff, ctxRun(0))).verdict).toBe("pass");
});

test("command exits non-zero => fail with stderr in reason", async () => {
  const r = await executionGroundingLayer.verify(fact("bun test x"), diff, ctxRun(1, "boom"));
  expect(r.verdict).toBe("fail");
  expect(r.reason).toMatch(/boom/);
});

test("command-less (manual) fact => needs-human-review", async () => {
  expect((await executionGroundingLayer.verify(fact(undefined), diff, ctxRun(0))).verdict).toBe(
    "needs-human-review",
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/ash/factsheet/layers/executionGrounding.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

```ts
// src/ash-core/factsheet/layers/executionGrounding.ts
/** Layer C — execution-grounding: a command-backed claim must run and exit 0 (strongest signal). */
import type { LayerVerifier } from "../types";

export const executionGroundingLayer: LayerVerifier = {
  layer: "C",
  required: true,
  async verify(fact, _diff, ctx) {
    if (!fact.command) {
      return { layer: "C", verdict: "needs-human-review", reason: "manual fact: no command to execute" };
    }
    const { code, stderr } = ctx.cmd.run(fact.command);
    if (code === 0) {
      return { layer: "C", verdict: "pass", reason: `command exited 0: ${fact.command}` };
    }
    return {
      layer: "C",
      verdict: "fail",
      reason: `command exited ${code}: ${stderr.slice(0, 200)}`,
      evidence: stderr,
    };
  },
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/ash/factsheet/layers/executionGrounding.test.ts`
Expected: PASS (3 tests). tsc clean.

- [ ] **Step 5: Commit**

```bash
git add src/ash-core/factsheet/layers/executionGrounding.ts tests/ash/factsheet/layers/executionGrounding.test.ts
git commit -m "feat(fact-sheet-C): execution-grounding layer

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 6: Layer D — symbol/API verification (pure logic)

**Files:**
- Create: `src/ash-core/factsheet/layers/symbolVerify.ts`
- Test: `tests/ash/factsheet/layers/symbolVerify.test.ts`

**Interfaces:**
- Consumes: `Diff` (`changedFiles`), `VerifyCtx` (`ctx.typeChecker.check`), `TypeDiag`.
- Produces: `symbolVerifyLayer: LayerVerifier` (layer `"D"`, required). Runs the injected type-checker over `changedFiles`; if any diag has `missingSymbol: true` → `fail` (the headline anti-hallucination rejection); other (non-missing-symbol) diags → `needs-human-review`; no diags → `pass`.

- [ ] **Step 1: Write the failing test**

```ts
// tests/ash/factsheet/layers/symbolVerify.test.ts
import { test, expect } from "bun:test";
import { symbolVerifyLayer } from "@ash/factsheet/layers/symbolVerify";
import type { ChangedFile, Diff, Fact, TypeDiag, VerifyCtx } from "@ash/factsheet/types";

const fact: Fact = { id: "f", label: "x", lifecycle: "spec", tags: [] };
const files: ChangedFile[] = [{ path: "src/a.ts", lang: "ts" }];
const diff: Diff = { implHash: "i", testHash: "t", changedFiles: files };
const ctxDiags = (diags: TypeDiag[]): VerifyCtx =>
  ({ typeChecker: { check: () => diags } }) as unknown as VerifyCtx;

test("no diagnostics => pass", async () => {
  expect((await symbolVerifyLayer.verify(fact, diff, ctxDiags([]))).verdict).toBe("pass");
});

test("a missing-symbol diagnostic => fail naming the symbol (hallucinated identifier caught)", async () => {
  const r = await symbolVerifyLayer.verify(
    fact,
    diff,
    ctxDiags([
      { file: "src/a.ts", line: 7, code: "TS2304", message: "Cannot find name 'frobnicate'.", missingSymbol: true },
    ]),
  );
  expect(r.verdict).toBe("fail");
  expect(r.reason).toMatch(/frobnicate/);
});

test("a non-missing-symbol diagnostic => needs-human-review", async () => {
  const r = await symbolVerifyLayer.verify(
    fact,
    diff,
    ctxDiags([{ file: "src/a.ts", line: 3, code: "TS2322", message: "Type mismatch.", missingSymbol: false }]),
  );
  expect(r.verdict).toBe("needs-human-review");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/ash/factsheet/layers/symbolVerify.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

```ts
// src/ash-core/factsheet/layers/symbolVerify.ts
/** Layer D — symbol/API verify: changed code must reference only symbols that really exist. */
import type { LayerVerifier } from "../types";

export const symbolVerifyLayer: LayerVerifier = {
  layer: "D",
  required: true,
  async verify(_fact, diff, ctx) {
    const diags = ctx.typeChecker.check(diff.changedFiles);
    const missing = diags.filter((d) => d.missingSymbol);
    if (missing.length > 0) {
      const names = missing.map((d) => `${d.file}:${d.line} ${d.message}`).join("; ");
      return { layer: "D", verdict: "fail", reason: `unresolved symbol(s): ${names}`, evidence: names };
    }
    if (diags.length > 0) {
      return {
        layer: "D",
        verdict: "needs-human-review",
        reason: `type diagnostics present (non-missing-symbol): ${diags.length}`,
      };
    }
    return { layer: "D", verdict: "pass", reason: "all changed symbols resolve" };
  },
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/ash/factsheet/layers/symbolVerify.test.ts`
Expected: PASS (3 tests). tsc clean.

- [ ] **Step 5: Commit**

```bash
git add src/ash-core/factsheet/layers/symbolVerify.ts tests/ash/factsheet/layers/symbolVerify.test.ts
git commit -m "feat(fact-sheet-D): symbol/API verification layer (rejects invented identifiers)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 7: Real `TypeChecker` adapter (tsc)

**Files:**
- Create: `src/ash-core/factsheet/adapters/tscTypeChecker.ts`
- Create (fixtures): `tests/ash/factsheet/fixtures/missing-symbol.ts.txt`, `tests/ash/factsheet/fixtures/clean.ts.txt`
- Test: `tests/ash/factsheet/adapters/tscTypeChecker.test.ts`

**Interfaces:**
- Consumes: `ChangedFile`, `TypeDiag`, `VerifyCtx.cmd.run` (to invoke `tsc`).
- Produces: `makeTscTypeChecker(run): TypeChecker`. Runs `./node_modules/.bin/tsc --noEmit` over the given TS files, parses diagnostic lines, and sets `missingSymbol: true` for codes TS2304 (cannot find name), TS2305/TS2307 (module/export not found), TS2339 (property does not exist). Injecting `run` keeps it unit-testable with a fake tsc output.

- [ ] **Step 1: Write the failing test**

```ts
// tests/ash/factsheet/adapters/tscTypeChecker.test.ts
import { test, expect } from "bun:test";
import { makeTscTypeChecker } from "@ash/factsheet/adapters/tscTypeChecker";
import type { ChangedFile } from "@ash/factsheet/types";

const files: ChangedFile[] = [{ path: "src/a.ts", lang: "ts" }];

// Real tsc stderr/stdout line format: "src/a.ts(7,1): error TS2304: Cannot find name 'frobnicate'."
const fakeRun = (stdout: string) => () => ({ code: stdout ? 2 : 0, stdout, stderr: "" });

test("parses a TS2304 line into a missing-symbol diagnostic", () => {
  const tc = makeTscTypeChecker(fakeRun("src/a.ts(7,1): error TS2304: Cannot find name 'frobnicate'."));
  const diags = tc.check(files);
  expect(diags).toHaveLength(1);
  expect(diags[0]).toMatchObject({ file: "src/a.ts", line: 7, code: "TS2304", missingSymbol: true });
  expect(diags[0].message).toMatch(/frobnicate/);
});

test("a TS2322 type-mismatch is reported but NOT a missing symbol", () => {
  const tc = makeTscTypeChecker(fakeRun("src/a.ts(3,5): error TS2322: Type 'string' is not assignable to type 'number'."));
  const diags = tc.check(files);
  expect(diags[0]).toMatchObject({ code: "TS2322", missingSymbol: false });
});

test("clean tsc output (exit 0) => no diagnostics", () => {
  const tc = makeTscTypeChecker(fakeRun(""));
  expect(tc.check(files)).toEqual([]);
});

test("only TS files are passed to tsc (non-ts changed files are ignored here)", () => {
  let received = "";
  const tc = makeTscTypeChecker((cmd: string) => {
    received = cmd;
    return { code: 0, stdout: "", stderr: "" };
  });
  tc.check([{ path: "src/a.ts", lang: "ts" }, { path: "main.go", lang: "go" }]);
  expect(received).toContain("src/a.ts");
  expect(received).not.toContain("main.go");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/ash/factsheet/adapters/tscTypeChecker.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

```ts
// src/ash-core/factsheet/adapters/tscTypeChecker.ts
/** Real TypeChecker adapter: wraps `tsc --noEmit` and classifies missing-symbol diagnostics. */
import type { ChangedFile, TypeChecker, TypeDiag } from "../types";

type Run = (command: string) => { code: number; stdout: string; stderr: string };

const MISSING_SYMBOL_CODES = new Set(["TS2304", "TS2305", "TS2307", "TS2339"]);
const LINE_RE = /^(.+?)\((\d+),\d+\):\s+error\s+(TS\d+):\s+(.*)$/;

export function makeTscTypeChecker(run: Run): TypeChecker {
  return {
    check(files: ChangedFile[]): TypeDiag[] {
      const tsFiles = files.filter((f) => f.lang === "ts").map((f) => f.path);
      if (tsFiles.length === 0) return [];
      const { stdout, stderr } = run(`./node_modules/.bin/tsc --noEmit ${tsFiles.join(" ")}`);
      const out = `${stdout}\n${stderr}`;
      const diags: TypeDiag[] = [];
      for (const raw of out.split("\n")) {
        const m = LINE_RE.exec(raw.trim());
        if (!m) continue;
        const [, file, line, code, message] = m;
        diags.push({
          file,
          line: Number(line),
          code,
          message,
          missingSymbol: MISSING_SYMBOL_CODES.has(code),
        });
      }
      return diags;
    },
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/ash/factsheet/adapters/tscTypeChecker.test.ts`
Expected: PASS (4 tests). tsc clean on the adapter file.

- [ ] **Step 5: Commit**

```bash
git add src/ash-core/factsheet/adapters/tscTypeChecker.ts tests/ash/factsheet/adapters/tscTypeChecker.test.ts
git commit -m "feat(fact-sheet-D): tsc TypeChecker adapter (parse + classify diagnostics)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 8: Deterministic-gate composition + barrel export

**Files:**
- Create: `src/ash-core/factsheet/index.ts`
- Create: `src/ash-core/factsheet/deterministicGate.ts`
- Test: `tests/ash/factsheet/deterministicGate.test.ts`

**Interfaces:**
- Consumes: `verifyFact`, all four layers, all types.
- Produces: `DETERMINISTIC_LAYERS: LayerVerifier[]` (= `[A, B, C, D]` in order); `runDeterministicGate(fact, diff, ctx): Promise<VerificationRecord>` (= `verifyFact` bound to `DETERMINISTIC_LAYERS`). `index.ts` re-exports the public surface (`types`, `verifyFact`, `aggregate`, the four layers, `makeTscTypeChecker`, `runDeterministicGate`, `DETERMINISTIC_LAYERS`).

- [ ] **Step 1: Write the failing test**

```ts
// tests/ash/factsheet/deterministicGate.test.ts
import { test, expect } from "bun:test";
import { runDeterministicGate, DETERMINISTIC_LAYERS } from "@ash/factsheet/deterministicGate";
import type { Diff, Fact, VerifyCtx } from "@ash/factsheet/types";

const okCtx: VerifyCtx = {
  now: () => 1,
  fs: { exists: () => true },
  cmd: { run: () => ({ code: 0, stdout: "", stderr: "" }) },
  typeChecker: { check: () => [] },
};

const fact: Fact = {
  id: "f",
  label: "x",
  lifecycle: "spec",
  tags: [],
  specRef: "openspec/specs/factsheet/spec.md#c1",
  command: "bun test x",
};
const goodDiff: Diff = {
  implHash: "i",
  testHash: "t",
  changedFiles: [{ path: "src/a.ts", lang: "ts" }],
  testCommittedAt: 1,
  implCommittedAt: 1,
};

test("the four deterministic layers run in order A,B,C,D", () => {
  expect(DETERMINISTIC_LAYERS.map((l) => l.layer)).toEqual(["A", "B", "C", "D"]);
});

test("a fully-grounded fact passes the deterministic gate", async () => {
  const rec = await runDeterministicGate(fact, goodDiff, okCtx);
  expect(rec.overall).toBe("pass");
});

test("a hallucinated symbol fails the gate end-to-end (DOD-1 regression)", async () => {
  const halluCtx: VerifyCtx = {
    ...okCtx,
    typeChecker: {
      check: () => [
        { file: "src/a.ts", line: 9, code: "TS2304", message: "Cannot find name 'wibble'.", missingSymbol: true },
      ],
    },
  };
  const rec = await runDeterministicGate(fact, goodDiff, halluCtx);
  expect(rec.overall).toBe("fail");
  expect(rec.results.find((r) => r.layer === "D")?.reason).toMatch(/wibble/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/ash/factsheet/deterministicGate.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

```ts
// src/ash-core/factsheet/deterministicGate.ts
/** Composes the four no-LLM layers (A,B,C,D) into the deterministic gate. */
import { verifyFact } from "./pipeline";
import { specProvenanceLayer } from "./layers/specProvenance";
import { testFirstLayer } from "./layers/testFirst";
import { executionGroundingLayer } from "./layers/executionGrounding";
import { symbolVerifyLayer } from "./layers/symbolVerify";
import type { Diff, Fact, LayerVerifier, VerifyCtx, VerificationRecord } from "./types";

export const DETERMINISTIC_LAYERS: LayerVerifier[] = [
  specProvenanceLayer,
  testFirstLayer,
  executionGroundingLayer,
  symbolVerifyLayer,
];

export function runDeterministicGate(fact: Fact, diff: Diff, ctx: VerifyCtx): Promise<VerificationRecord> {
  return verifyFact(fact, diff, ctx, DETERMINISTIC_LAYERS);
}
```

```ts
// src/ash-core/factsheet/index.ts
/** Agentic Fact Sheet — public surface (SP1 Phase 1). */
export * from "./types";
export { aggregate, verifyFact } from "./pipeline";
export { specProvenanceLayer } from "./layers/specProvenance";
export { testFirstLayer } from "./layers/testFirst";
export { executionGroundingLayer } from "./layers/executionGrounding";
export { symbolVerifyLayer } from "./layers/symbolVerify";
export { makeTscTypeChecker } from "./adapters/tscTypeChecker";
export { DETERMINISTIC_LAYERS, runDeterministicGate } from "./deterministicGate";
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/ash/factsheet/` (the whole module)
Expected: PASS (all suites green). Then full regression: `bun test tests/ash tests/scripts tests/tier5/hooks 2>&1 | tail -3` → no new failures. `./node_modules/.bin/tsc --noEmit 2>&1 | grep factsheet` → no output.

- [ ] **Step 5: Commit**

```bash
git add src/ash-core/factsheet/deterministicGate.ts src/ash-core/factsheet/index.ts tests/ash/factsheet/deterministicGate.test.ts
git commit -m "feat(fact-sheet-core): compose deterministic gate (A,B,C,D) + barrel export

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Post-plan: update the master timeline

After Task 8 passes, tick FS-0.*, FS-A.*, FS-B.1/B.2, FS-C.1/C.2, and FS-D.1/D.4 in
`docs/CANONCLAW_MASTER_TIMELINE.md` (FS-D.2 package-registry check and FS-D.3 RAG doc-verify
remain open — see "Deferred" below), and commit that doc update separately as
`docs(fact-sheet): tick deterministic-gate checkboxes`.

## Deferred to SP1 Phase 2 (next plan)

- Layer D extras: explicit package-existence/slopsquat registry check (FS-D.2); RAG signature
  confirmation via context7/docs-rs/narsil (FS-D.3); Go/Rust `TypeChecker` adapters.
- Layer E (round-trip/IdentityChain), F (confidence/abstention), G (judge + mutation testing),
  H (bind impl/test hash + bot-signed promotion), each behind the existing `LayerVerifier` port.
- The `Git` adapter that populates `Diff.testCommittedAt`/`implCommittedAt`/hashes from real
  history, and wiring the full gate (A–H) into `facts:promote` (local advisory) +
  `ci-promote-facts.ts` (authoritative).

## Self-Review

- **Spec coverage:** design §2 types → Task 1; §3 pipeline/port → Tasks 1–2; §4 layers A/B/C/D →
  Tasks 3–6; §7 adapters (real tsc) → Task 7; composition → Task 8. Layers E–H and §8 stub paths
  are explicitly deferred to Phase 2 (noted above) — intentional scope split, not a gap.
- **Placeholder scan:** none — every step has complete, runnable code.
- **Type consistency:** `LayerVerifier`/`LayerResult`/`Verdict`/`VerifyCtx`/`TypeChecker`/`TypeDiag`/
  `Diff`/`Fact`/`VerificationRecord` are defined once in Task 1 and used verbatim in Tasks 2–8.
  Layer exports (`specProvenanceLayer`, `testFirstLayer`, `executionGroundingLayer`,
  `symbolVerifyLayer`, `makeTscTypeChecker`, `runDeterministicGate`, `DETERMINISTIC_LAYERS`) are
  consistent across definition and barrel/composition.
