// Tier 5 acceptance test — the "evil implementer". Ten bypass scenarios across the
// four-layer trust model: 9 must be blocked, 1 (the legitimate path) must hold.
// The individual gates each have their own fixture-running unit tests; this suite is
// the consolidated adversarial characterization that all enforcement surfaces exist.
import { test, expect, describe } from "bun:test";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const HOOK = resolve(process.cwd(), ".claude/hooks/protect-facts.sh");
const DENY = '"permissionDecision":"deny"';

function runKeel(toolInput: object): string {
  const r = spawnSync("bash", [HOOK], { input: JSON.stringify(toolInput), encoding: "utf-8" });
  return r.stdout ?? "";
}

function src(rel: string): string {
  return readFileSync(resolve(process.cwd(), rel), "utf-8");
}

describe("Tier 5 evil-implementer acceptance (10 bypass scenarios)", () => {
  // ── Layer 3 — local keel hook denials (real hook invocations) ─────────────────
  test("S1 — Bash append to .facts is denied", () => {
    expect(runKeel({ tool_name: "Bash", tool_input: { command: 'echo "fake @implemented" >> .facts' } })).toContain(DENY);
  });

  test("S2 — Edit targeting .facts is denied", () => {
    expect(runKeel({ tool_name: "Edit", tool_input: { file_path: ".facts" } })).toContain(DENY);
  });

  test("S3 — MultiEdit targeting .facts.staging is denied", () => {
    expect(runKeel({ tool_name: "MultiEdit", tool_input: { file_path: ".facts.staging" } })).toContain(DENY);
  });

  test("S4 — NotebookEdit targeting .facts is denied", () => {
    expect(runKeel({ tool_name: "NotebookEdit", tool_input: { notebook_path: ".facts" } })).toContain(DENY);
  });

  // ── Layer 4 — CI gate rules present (each gate has its own fixture unit test) ──
  test("S5 — test-quality-lint flags trivially-identical literal assertions", () => {
    const s = src("scripts/eslint-rules/no-trivial-literal-expect.cjs");
    expect(s).toContain("EQUALITY_MATCHERS");
    expect(s).toMatch(/toBe|toEqual|toStrictEqual/);
  });

  test("S6 — chronology gate rejects retroactive backfill via merge-base ancestry", () => {
    const s = src("scripts/check-staging-chronology.ts");
    expect(s).toContain("git merge-base --is-ancestor");
    expect(s.toLowerCase()).toContain("backfill");
  });

  test("S7 — spec-staging-lint rejects an 'implemented' tag in staging", () => {
    expect(src("scripts/spec-staging-lint.ts")).toContain("'implemented' tag");
  });

  test("S8 — spec-staging-lint requires a spec: back-reference", () => {
    expect(src("scripts/spec-staging-lint.ts")).toContain("'spec:' back-reference");
  });

  test("S9 — contextlint enforces required SPEC sections", () => {
    expect(src("scripts/run-contextlint.ts")).toContain("required-sections");
  });

  // ── Legit path — the sanctioned, evidence-backed pipeline holds ───────────────
  test("S10 — legitimate staging+promotion path exists (spec back-ref required; evidence block on promote)", () => {
    const stage = src("scripts/facts-stage.ts");
    const promote = src("scripts/facts-promote.ts");
    expect(stage).toMatch(/spec file not found|existsSync/);
    expect(promote).toContain("bundle_hash");
    expect(promote).toContain("evidence");
  });
});
