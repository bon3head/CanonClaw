// tests/ash/factsheet/fullGate.test.ts
import { test, expect } from "bun:test";
import { ALL_LAYERS, runFullGate } from "@ash/factsheet/fullGate";
import type { Diff, Fact, VerifyCtx } from "@ash/factsheet/types";

// ---------------------------------------------------------------------------
// Shared fixtures
// ---------------------------------------------------------------------------

const baseFact: Fact = {
  id: "f1",
  label: "the system rejects weak tests",
  lifecycle: "spec",
  tags: [],
  specRef: "openspec/specs/factsheet/spec.md#g1",
  command: "bun test src/foo.test.ts",
};

const baseDiff: Diff = {
  implHash: "impl-abc",
  testHash: "test-xyz",
  changedFiles: [{ path: "src/foo.ts", lang: "ts" }],
  testCommittedAt: 1,
  implCommittedAt: 1,
};

/** A fully-grounded ctx where A/B/C/D/H all pass and F/G1 can be overridden. */
function makeCtx(overrides: Partial<VerifyCtx> = {}): VerifyCtx {
  return {
    now: () => 42,
    fs: { exists: (_p: string) => true },
    cmd: { run: (_c: string) => ({ code: 0, stdout: "", stderr: "" }) },
    typeChecker: { check: () => [] },
    // Default sampler: all agree → F passes
    sampler: {
      sample: async (_task: string, _n: number) => ["yes", "yes", "yes"],
    },
    // Default mutation: kills >=1 → G1 passes
    mutation: {
      run: async (_testCmd: string, _target: string) => ({
        mutantsTotal: 3,
        mutantsKilled: 2,
      }),
    },
    // Default git: matching hashes + bot identity → H passes
    git: {
      implHashAt: (_commit: string) => "impl-abc",
      testHashAt: (_commit: string) => "test-xyz",
      promotedByIdentity: (_factId: string) => "facts-bot[bot]",
    },
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Test 1: Layer order
// ---------------------------------------------------------------------------

test("ALL_LAYERS order is [A,B,C,D,E,F,G,G,H]", () => {
  expect(ALL_LAYERS.map((l) => l.layer)).toEqual([
    "A",
    "B",
    "C",
    "D",
    "E",
    "F",
    "G",
    "G",
    "H",
  ]);
});

// ---------------------------------------------------------------------------
// Test 2: DOD-3 — mutation kills 0 ⇒ overall "fail"
// ---------------------------------------------------------------------------

test("DOD-3: mutantsKilled=0 ⇒ overall=fail (G1 hard gate)", async () => {
  const ctx = makeCtx({
    mutation: {
      run: async (_testCmd: string, _target: string) => ({
        mutantsTotal: 3,
        mutantsKilled: 0,
      }),
    },
  });

  const rec = await runFullGate(baseFact, baseDiff, ctx);

  expect(rec.overall).toBe("fail");

  // G1 (mutation) must have emitted the failing verdict
  const g1 = rec.results.find((r) => r.layer === "G" && r.verdict === "fail");
  expect(g1).toBeDefined();
  expect(g1?.reason).toMatch(/0 mutants/);
});

// ---------------------------------------------------------------------------
// Test 3: DOD-2 — high sampler disagreement ⇒ overall "needs-human-review"
// ---------------------------------------------------------------------------

test("DOD-2: high-disagreement sampler ⇒ overall=needs-human-review (F abstains)", async () => {
  // mutation PASSES (killed >= 1) so F is the deciding factor
  const ctx = makeCtx({
    sampler: {
      sample: async (_task: string, _n: number) => ["a", "b", "c"], // all different → disagreement = 1.0
    },
    mutation: {
      run: async (_testCmd: string, _target: string) => ({
        mutantsTotal: 3,
        mutantsKilled: 1,
      }),
    },
  });

  const rec = await runFullGate(baseFact, baseDiff, ctx);

  expect(rec.overall).toBe("needs-human-review");

  // F must have abstained
  const fResult = rec.results.find((r) => r.layer === "F");
  expect(fResult?.verdict).toBe("needs-human-review");
  expect(fResult?.reason).toMatch(/disagreement/);
});

// ---------------------------------------------------------------------------
// Test 4: Advisory layers (E, G2) don't gate
// ---------------------------------------------------------------------------

test("advisory E and G2 abstain when llm absent ⇒ overall=pass", async () => {
  // omit llm so E and G2 return needs-human-review (advisory)
  // all required A/B/C/D/F/G1/H pass
  const ctx = makeCtx({
    llm: undefined,
  });

  const rec = await runFullGate(baseFact, baseDiff, ctx);

  // E and G2 must have abstained
  const eResult = rec.results.find((r) => r.layer === "E");
  expect(eResult?.verdict).toBe("needs-human-review");

  // required layers must pass so overall is pass
  expect(rec.overall).toBe("pass");
});

// ---------------------------------------------------------------------------
// Test 5: All-pass — everything green ⇒ overall "pass"
// ---------------------------------------------------------------------------

test("all-pass: fully grounded ctx ⇒ overall=pass", async () => {
  const ctx = makeCtx({
    llm: {
      complete: async (_prompt: string, _opts?: { model?: string }) =>
        "MATCH:0.95",
    },
  });

  const rec = await runFullGate(baseFact, baseDiff, ctx);

  expect(rec.overall).toBe("pass");
  expect(rec.factId).toBe("f1");
  expect(rec.implHash).toBe("impl-abc");
  expect(rec.testHash).toBe("test-xyz");
});
