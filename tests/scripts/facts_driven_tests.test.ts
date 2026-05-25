import { test, expect, describe } from "bun:test";
import {
  CLUSTERS,
  isInScope,
  shapeLint,
  extractTestPath,
  brokenPointerScan,
  spawnRunner,
  runCanonicalCluster,
  runPerFactCluster,
  transitionGate,
  emitAnnotations,
  renderStepSummary,
  runAllChecks,
  type CommandRunner,
  type CommandResult,
  type ClusterResult,
} from "../../scripts/facts_driven_tests";
import { readFileSync as readFileSyncOrch } from "node:fs";
import { resolve as resolveOrch } from "node:path";
import type { Fact } from "../../scripts/lib/parseFacts";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function fact(partial: Partial<Fact>): Fact {
  return {
    section: partial.section ?? "test-section",
    label: partial.label ?? "test-label",
    id: partial.id,
    command: partial.command,
    tags: partial.tags ?? [],
    shape: partial.shape ?? "A",
    line: partial.line ?? 1,
    file: partial.file ?? "/tmp/test.facts",
  };
}

describe("cluster registry", () => {
  test("registers exactly three Phase 1 clusters", () => {
    expect(CLUSTERS.length).toBe(3);
    expect(CLUSTERS.map((c) => c.name).sort()).toEqual(["approval-gate", "bash-parser", "bridge"]);
  });

  test("bash-parser cluster uses canonical mode and excludes whole-subtree fact at line 845", () => {
    const bp = CLUSTERS.find((c) => c.name === "bash-parser")!;
    expect(bp.mode).toBe("canonical");
    expect(bp.canonicalCommand).toBe("bun test tests/ash/safety/bash-parser");
    // Fact.line is the `- label:` line. Whole-subtree fact's label is at
    // .facts line 845 (post ci-guide-fix maintenance edit). Line numbers
    // are fragile — Phase 2 should switch to a durable identifier.
    expect(bp.excludeLines).toEqual([845]);
  });

  test("approval-gate cluster uses per-fact mode with no exclusions", () => {
    const ag = CLUSTERS.find((c) => c.name === "approval-gate")!;
    expect(ag.mode).toBe("per-fact");
    expect(ag.canonicalCommand).toBeUndefined();
    expect(ag.excludeLines ?? []).toEqual([]);
  });

  test("bridge cluster uses per-fact mode and excludes Playwright-chain fact at line 876", () => {
    const br = CLUSTERS.find((c) => c.name === "bridge")!;
    expect(br.mode).toBe("per-fact");
    // Playwright-chain fact's label is at .facts line 876 (post ci-guide-fix).
    expect(br.excludeLines).toEqual([876]);
  });
});

describe("isInScope", () => {
  test("returns the matching cluster for an @implemented bash-parser fact", () => {
    const f = fact({ tags: ["implemented", "safety", "bash-parser"], line: 828 });
    const cluster = isInScope(f);
    expect(cluster?.name).toBe("bash-parser");
  });

  test("excludes line 845 from bash-parser even if tags match (whole-subtree fact)", () => {
    const f = fact({ tags: ["implemented", "safety", "bash-parser"], line: 845 });
    expect(isInScope(f)).toBeUndefined();
  });

  test("returns approval-gate for the right fact", () => {
    const f = fact({ tags: ["implemented", "safety", "approval-gate"], line: 857 });
    expect(isInScope(f)?.name).toBe("approval-gate");
  });

  test("returns bridge for an @implemented bridge fact", () => {
    const f = fact({ tags: ["implemented", "safety", "bridge"], line: 868 });
    expect(isInScope(f)?.name).toBe("bridge");
  });

  test("excludes line 876 from bridge (Playwright-chain fact)", () => {
    const f = fact({ tags: ["implemented", "safety", "bridge"], line: 876 });
    expect(isInScope(f)).toBeUndefined();
  });

  test("returns undefined for an @implemented vault fact (not in scope)", () => {
    const f = fact({ tags: ["implemented", "vault"], line: 863 });
    expect(isInScope(f)).toBeUndefined();
  });

  test("returns undefined for a @spec bash-parser fact", () => {
    const f = fact({ tags: ["spec", "safety", "bash-parser"], line: 700 });
    expect(isInScope(f)).toBeUndefined();
  });
});

describe("shapeLint (F3)", () => {
  test("flags a Shape A @implemented fact missing command:", () => {
    const f = fact({ shape: "A", tags: ["implemented", "vault"], command: undefined, line: 100 });
    const violations = shapeLint([f]);
    expect(violations).toHaveLength(1);
    expect(violations[0]!.line).toBe(100);
    expect(violations[0]!.kind).toBe("shape-a-missing-command");
  });

  test("does NOT flag a Shape A @implemented fact with command:", () => {
    const f = fact({ shape: "A", tags: ["implemented", "safety"], command: "bun test x.test.ts" });
    expect(shapeLint([f])).toHaveLength(0);
  });

  test("does NOT flag a Shape A @spec fact missing command (only @implemented is enforced)", () => {
    const f = fact({ shape: "A", tags: ["spec", "safety"], command: undefined });
    expect(shapeLint([f])).toHaveLength(0);
  });

  test("does NOT flag a Shape B @implemented fact missing command (allowed by spec NG3)", () => {
    const f = fact({ shape: "B", tags: ["implemented"], command: undefined });
    expect(shapeLint([f])).toHaveLength(0);
  });

  test("emits one Shape B notice per Shape B @implemented without command (informational)", () => {
    const f = fact({ shape: "B", tags: ["implemented"], command: undefined, line: 200 });
    const notices = shapeLint([f], { includeShapeBNotices: true });
    expect(notices).toHaveLength(1);
    expect(notices[0]!.kind).toBe("shape-b-implemented-no-command");
    expect(notices[0]!.severity).toBe("notice");
  });
});

describe("extractTestPath (F4 supported shapes)", () => {
  test("extracts path from `bun test <path>`", () => {
    expect(extractTestPath("bun test tests/ash/foo.test.ts")).toEqual({
      path: "tests/ash/foo.test.ts",
      cwd: undefined,
      supported: true,
    });
  });

  test("extracts path from `uv run pytest <path> -q`", () => {
    expect(extractTestPath("uv run pytest tests/backend/test_foo.py -q")).toEqual({
      path: "tests/backend/test_foo.py",
      cwd: undefined,
      supported: true,
    });
  });

  test("extracts path from `cd <dir> && bun test <path>`", () => {
    expect(extractTestPath("cd stack/ai-hub-manager && bun test tests/foo.test.ts")).toEqual({
      path: "tests/foo.test.ts",
      cwd: "stack/ai-hub-manager",
      supported: true,
    });
  });

  test("extracts path from `cd <dir> && uv run pytest ../../<path>`", () => {
    expect(extractTestPath("cd stack/ai-hub-manager && uv run pytest ../../tests/integration -q")).toEqual({
      path: "../../tests/integration",
      cwd: "stack/ai-hub-manager",
      supported: true,
    });
  });

  test("returns supported:false for `npx vitest run <path>` (Phase 2)", () => {
    const r = extractTestPath("cd stack/ai-hub-manager/frontend && npx vitest run tests/foo.spec.js");
    expect(r.supported).toBe(false);
  });

  test("returns supported:false for `npx playwright test` (Phase 2)", () => {
    const r = extractTestPath("cd stack/ai-hub-manager/frontend && npx playwright test");
    expect(r.supported).toBe(false);
  });

  test("returns supported:false for `grep -q ...` (Phase 2)", () => {
    expect(extractTestPath("grep -q \"FOO\" file.md").supported).toBe(false);
  });

  test("returns supported:false for deferred placeholder strings", () => {
    expect(extractTestPath("(deferred — see tests/e2e/test_categorical_superiority.py)").supported).toBe(false);
  });
});

describe("brokenPointerScan (F4)", () => {
  test("emits ::error:: for in-scope @implemented fact whose path does not exist", () => {
    const tmp = mkdtempSync(join(tmpdir(), "bps-"));
    const f = fact({
      tags: ["implemented", "safety", "bash-parser"],
      command: "bun test tests/ash/safety/bash-parser/does-not-exist.test.ts",
      line: 100,
    });
    const result = brokenPointerScan([f], { repoRoot: tmp });
    const errors = result.filter((v) => v.severity === "error");
    expect(errors).toHaveLength(1);
    expect(errors[0]!.kind).toBe("broken-pointer-missing-file");
  });

  test("emits ::notice:: for in-scope @implemented fact with unsupported command shape", () => {
    const tmp = mkdtempSync(join(tmpdir(), "bps-"));
    const f = fact({
      tags: ["implemented", "safety", "bridge"],
      command: "cd frontend && npx playwright test",
      line: 200,
    });
    const result = brokenPointerScan([f], { repoRoot: tmp });
    expect(result).toHaveLength(1);
    expect(result[0]!.severity).toBe("notice");
    expect(result[0]!.kind).toBe("broken-pointer-deferred");
  });

  test("does NOT emit anything for in-scope @implemented fact whose path exists", () => {
    const tmp = mkdtempSync(join(tmpdir(), "bps-"));
    mkdirSync(join(tmp, "tests"), { recursive: true });
    writeFileSync(join(tmp, "tests/foo.test.ts"), "// stub\n");
    const f = fact({
      tags: ["implemented", "safety", "bash-parser"],
      command: "bun test tests/foo.test.ts",
      line: 300,
    });
    expect(brokenPointerScan([f], { repoRoot: tmp })).toHaveLength(0);
  });

  test("ignores out-of-scope facts entirely (no errors, no notices)", () => {
    const tmp = mkdtempSync(join(tmpdir(), "bps-"));
    const f = fact({
      tags: ["implemented", "vault"],
      command: "bun test tests/ash/vault/missing.test.ts",
      line: 400,
    });
    expect(brokenPointerScan([f], { repoRoot: tmp })).toHaveLength(0);
  });

  test("resolves `cd <dir> && pytest ../../<path>` relative to cwd", () => {
    const tmp = mkdtempSync(join(tmpdir(), "bps-"));
    mkdirSync(join(tmp, "tests/integration"), { recursive: true });
    writeFileSync(join(tmp, "tests/integration/test_x.py"), "");
    const f = fact({
      tags: ["implemented", "safety", "bridge"],
      command: "cd stack/ai-hub-manager && uv run pytest ../../tests/integration -q",
      line: 500,
    });
    expect(brokenPointerScan([f], { repoRoot: tmp })).toHaveLength(0);
  });
});

describe("spawnRunner", () => {
  test("runs `bun --version` and returns exit 0 with version string", async () => {
    const result = await spawnRunner({ command: "bun --version", cwd: process.cwd(), timeoutMs: 5000 });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toMatch(/^\d+\.\d+\.\d+/);
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  test("returns non-zero exit and captured output for a failing command", async () => {
    const result = await spawnRunner({
      command: 'node -e "process.exit(3)"',
      cwd: process.cwd(),
      timeoutMs: 5000,
    });
    expect(result.exitCode).toBe(3);
  });

  test("captures stderr alongside stdout", async () => {
    const result = await spawnRunner({
      command: 'node -e "console.error(\\"to-stderr\\")"',
      cwd: process.cwd(),
      timeoutMs: 5000,
    });
    expect(result.stderr).toContain("to-stderr");
  });
});

function fakeRunner(exitCode: number, stdout = "", stderr = ""): CommandRunner {
  return async () => ({ exitCode, stdout, stderr, durationMs: 5, timedOut: false });
}

describe("runCanonicalCluster (F5)", () => {
  test("returns a result and emits NO violations when the canonical command exits 0", async () => {
    const bp = CLUSTERS.find((c) => c.name === "bash-parser")!;
    const facts = [
      fact({ tags: ["implemented", "safety", "bash-parser"], line: 100 }),
      fact({ tags: ["implemented", "safety", "bash-parser"], line: 200 }),
    ];
    const result = await runCanonicalCluster(bp, facts, {
      repoRoot: process.cwd(),
      runner: fakeRunner(0),
      timeoutMs: 60000,
    });
    expect(result.exitCode).toBe(0);
    expect(result.violations).toHaveLength(0);
    expect(result.coveredFacts.map((f) => f.line)).toEqual([100, 200]);
  });

  test("emits ONE ::error:: per in-scope fact line when the canonical command fails", async () => {
    const bp = CLUSTERS.find((c) => c.name === "bash-parser")!;
    const facts = [
      fact({ tags: ["implemented", "safety", "bash-parser"], line: 100 }),
      fact({ tags: ["implemented", "safety", "bash-parser"], line: 200 }),
      fact({ tags: ["implemented", "safety", "bash-parser"], line: 845 }), // excluded
    ];
    const result = await runCanonicalCluster(bp, facts, {
      repoRoot: process.cwd(),
      runner: fakeRunner(1, "", "1 fail"),
      timeoutMs: 60000,
    });
    expect(result.exitCode).toBe(1);
    expect(result.violations).toHaveLength(2);
    expect(result.violations.map((v) => v.line).sort()).toEqual([100, 200]);
    for (const v of result.violations) {
      expect(v.severity).toBe("error");
      expect(v.kind).toBe("cluster-failed");
    }
  });

  test("does NOT cover out-of-scope or excluded facts", async () => {
    const bp = CLUSTERS.find((c) => c.name === "bash-parser")!;
    const facts = [
      fact({ tags: ["implemented", "safety", "bash-parser"], line: 100 }),
      fact({ tags: ["spec", "safety", "bash-parser"], line: 150 }), // @spec, not @implemented
      fact({ tags: ["implemented", "safety", "bash-parser"], line: 845 }), // excluded
    ];
    const result = await runCanonicalCluster(bp, facts, {
      repoRoot: process.cwd(),
      runner: fakeRunner(0),
      timeoutMs: 60000,
    });
    expect(result.coveredFacts.map((f) => f.line)).toEqual([100]);
  });
});

describe("runPerFactCluster (F6/F7)", () => {
  test("runs each in-scope fact's command and aggregates results", async () => {
    const bridge = CLUSTERS.find((c) => c.name === "bridge")!;
    const facts = [
      fact({ tags: ["implemented", "safety", "bridge"], command: "echo a", line: 100 }),
      fact({ tags: ["implemented", "safety", "bridge"], command: "echo b", line: 200 }),
    ];
    const result = await runPerFactCluster(bridge, facts, {
      repoRoot: process.cwd(),
      runner: fakeRunner(0),
      timeoutMs: 60000,
    });
    expect(result.exitCode).toBe(0);
    expect(result.perFact).toHaveLength(2);
    expect(result.violations).toHaveLength(0);
  });

  test("emits ::error:: only on the failing fact's line, not others", async () => {
    const bridge = CLUSTERS.find((c) => c.name === "bridge")!;
    const facts = [
      fact({ tags: ["implemented", "safety", "bridge"], command: "echo ok", line: 100 }),
      fact({ tags: ["implemented", "safety", "bridge"], command: "echo bad", line: 200 }),
    ];
    let call = 0;
    const runner: CommandRunner = async (req) => {
      call++;
      const isBad = req.command.includes("bad");
      return { exitCode: isBad ? 1 : 0, stdout: "", stderr: "", durationMs: 5, timedOut: false };
    };
    const result = await runPerFactCluster(bridge, facts, {
      repoRoot: process.cwd(),
      runner,
      timeoutMs: 60000,
    });
    expect(call).toBe(2);
    expect(result.exitCode).toBe(1);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0]!.line).toBe(200);
    expect(result.violations[0]!.kind).toBe("fact-failed");
  });

  test("skips facts with missing command (shape-lint owns those)", async () => {
    const bridge = CLUSTERS.find((c) => c.name === "bridge")!;
    const facts = [
      fact({ tags: ["implemented", "safety", "bridge"], command: undefined, line: 100 }),
      fact({ tags: ["implemented", "safety", "bridge"], command: "echo ok", line: 200 }),
    ];
    let call = 0;
    const runner: CommandRunner = async () => {
      call++;
      return { exitCode: 0, stdout: "", stderr: "", durationMs: 5, timedOut: false };
    };
    const result = await runPerFactCluster(bridge, facts, {
      repoRoot: process.cwd(),
      runner,
      timeoutMs: 60000,
    });
    expect(call).toBe(1);
    expect(result.coveredFacts.map((f) => f.line)).toEqual([200]);
  });
});

describe("transitionGate (F8)", () => {
  test("emits ::error:: when a fact promoted @spec→@implemented has no command", () => {
    const before = [fact({ tags: ["spec", "safety", "bash-parser"], label: "X", line: 100 })];
    const after = [fact({ tags: ["implemented", "safety", "bash-parser"], label: "X", command: undefined, line: 100 })];
    const violations = transitionGate(before, after, [], { repoRoot: process.cwd() });
    expect(violations).toHaveLength(1);
    expect(violations[0]!.kind).toBe("promotion-missing-command");
  });

  test("emits ::error:: when promotion's command points at a missing file", () => {
    const before = [fact({ tags: ["spec", "safety", "bash-parser"], label: "X", line: 100 })];
    const after = [
      fact({
        tags: ["implemented", "safety", "bash-parser"],
        label: "X",
        command: "bun test tests/never-exists.test.ts",
        line: 100,
      }),
    ];
    const violations = transitionGate(before, after, [], { repoRoot: "/tmp/nope" });
    expect(violations.map((v) => v.kind)).toContain("promotion-missing-file");
  });

  test("emits ::error:: when promotion's cluster run failed for this fact", () => {
    // Use a command whose extracted path actually exists, so step (b) passes
    // and the cluster-failed branch (c) is what the test isolates.
    const f = fact({
      tags: ["implemented", "safety", "bash-parser"],
      label: "X",
      command: "bun test tests/scripts/parseFacts.test.ts",
      line: 100,
    });
    const before = [fact({ tags: ["spec", "safety", "bash-parser"], label: "X", line: 100 })];
    const after = [f];
    const clusterResults: ClusterResult[] = [
      {
        cluster: CLUSTERS.find((c) => c.name === "bash-parser")!,
        exitCode: 1,
        perFact: [{ fact: f, passed: false, durationMs: 5, exitCode: 1 }],
        coveredFacts: [f],
        violations: [],
      },
    ];
    const violations = transitionGate(before, after, clusterResults, { repoRoot: process.cwd() });
    expect(violations.some((v) => v.kind === "promotion-cluster-failed")).toBe(true);
  });

  test("emits ::notice:: on a successful promotion", () => {
    const f = fact({
      tags: ["implemented", "safety", "approval-gate"],
      label: "X",
      command: "bun test tests/scripts/parseFacts.test.ts",
      line: 100,
    });
    const before = [fact({ tags: ["spec", "safety", "approval-gate"], label: "X", line: 100 })];
    const after = [f];
    const clusterResults: ClusterResult[] = [
      {
        cluster: CLUSTERS.find((c) => c.name === "approval-gate")!,
        exitCode: 0,
        perFact: [{ fact: f, passed: true, durationMs: 50, exitCode: 0 }],
        coveredFacts: [f],
        violations: [],
      },
    ];
    const violations = transitionGate(before, after, clusterResults, { repoRoot: process.cwd() });
    expect(violations.length).toBe(1);
    expect(violations[0]!.severity).toBe("notice");
    expect(violations[0]!.kind).toBe("promotion-validated");
  });

  test("treats a newly-added @implemented in-scope fact like a promotion", () => {
    const before: Fact[] = [];
    const after = [
      fact({
        tags: ["implemented", "safety", "bash-parser"],
        label: "BRAND-NEW",
        command: undefined,
        line: 100,
      }),
    ];
    const violations = transitionGate(before, after, [], { repoRoot: process.cwd() });
    expect(violations.some((v) => v.kind === "promotion-missing-command")).toBe(true);
  });

  test("prefers id over (section,label) when both sides have matching id", () => {
    const before = [fact({ id: "x1", tags: ["spec", "safety", "bridge"], label: "OLD", line: 100 })];
    const after = [
      fact({ id: "x1", tags: ["implemented", "safety", "bridge"], label: "RENAMED", command: undefined, line: 100 }),
    ];
    const violations = transitionGate(before, after, [], { repoRoot: process.cwd() });
    expect(violations.some((v) => v.kind === "promotion-missing-command")).toBe(true);
  });

  test("ignores out-of-scope transitions (e.g., vault)", () => {
    const before = [fact({ tags: ["spec", "vault"], label: "X", line: 100 })];
    const after = [fact({ tags: ["implemented", "vault"], label: "X", command: undefined, line: 100 })];
    const violations = transitionGate(before, after, [], { repoRoot: process.cwd() });
    expect(violations).toHaveLength(0);
  });
});

describe("emitAnnotations (F9 + F11)", () => {
  test("emits GH workflow command syntax in CI mode", () => {
    const lines: string[] = [];
    emitAnnotations(
      [
        {
          line: 100,
          kind: "fact-failed",
          message: "boom",
          severity: "error",
          fact: fact({ line: 100, file: "/repo/.facts" }),
        },
      ],
      { factsRelPath: ".facts", isCI: true, write: (s) => lines.push(s) },
    );
    expect(lines).toEqual(["::error file=.facts,line=100,col=1::boom"]);
  });

  test("degrades to plain text in local mode", () => {
    const lines: string[] = [];
    emitAnnotations(
      [
        {
          line: 100,
          kind: "fact-failed",
          message: "boom",
          severity: "error",
          fact: fact({ line: 100, file: "/repo/.facts" }),
        },
      ],
      { factsRelPath: ".facts", isCI: false, write: (s) => lines.push(s) },
    );
    expect(lines).toEqual(["ERROR .facts:100 boom"]);
  });

  test("uses correct GH severity for each Violation.severity", () => {
    const lines: string[] = [];
    const f = fact({ line: 1, file: "/repo/.facts" });
    emitAnnotations(
      [
        { line: 1, kind: "x", message: "e", severity: "error", fact: f },
        { line: 1, kind: "x", message: "w", severity: "warning", fact: f },
        { line: 1, kind: "x", message: "n", severity: "notice", fact: f },
      ],
      { factsRelPath: ".facts", isCI: true, write: (s) => lines.push(s) },
    );
    expect(lines[0]!.startsWith("::error ")).toBe(true);
    expect(lines[1]!.startsWith("::warning ")).toBe(true);
    expect(lines[2]!.startsWith("::notice ")).toBe(true);
  });

  test("escapes commas and newlines in message per GH workflow command syntax", () => {
    const lines: string[] = [];
    emitAnnotations(
      [
        {
          line: 1,
          kind: "x",
          message: "a,b\nc%d",
          severity: "error",
          fact: fact({ line: 1, file: "/repo/.facts" }),
        },
      ],
      { factsRelPath: ".facts", isCI: true, write: (s) => lines.push(s) },
    );
    // Per GitHub docs: % → %25, \r → %0D, \n → %0A. Escaping applies to % first.
    expect(lines[0]).toBe("::error file=.facts,line=1,col=1::a,b%0Ac%25d");
  });
});

describe("renderStepSummary (F10)", () => {
  test("produces a Markdown table header + one row per covered fact", () => {
    const bp = CLUSTERS.find((c) => c.name === "bash-parser")!;
    const f = fact({
      tags: ["implemented", "safety", "bash-parser"],
      label: "a fact",
      command: "bun test x.test.ts",
      line: 100,
    });
    const md = renderStepSummary({
      clusterResults: [
        {
          cluster: bp,
          exitCode: 0,
          perFact: [{ fact: f, passed: true, durationMs: 120, exitCode: 0 }],
          coveredFacts: [f],
          violations: [],
        },
      ],
      transitions: [],
    });
    expect(md).toContain("| Line | Cluster |");
    expect(md).toContain("| 100 | bash-parser |");
    expect(md).toContain("✓");
  });

  test("includes a Transition Gate sub-section when transitions are present", () => {
    const md = renderStepSummary({
      clusterResults: [],
      transitions: [
        {
          line: 50,
          kind: "promotion-validated",
          message: "ok",
          severity: "notice",
          fact: fact({ line: 50, label: "promoted" }),
        },
      ],
    });
    expect(md).toContain("## Transition Gate");
    expect(md).toContain("promoted");
  });

  test("renders ✗ for failed facts", () => {
    const bp = CLUSTERS.find((c) => c.name === "bash-parser")!;
    const f = fact({
      tags: ["implemented", "safety", "bash-parser"],
      label: "bad",
      command: "bun test x.test.ts",
      line: 100,
    });
    const md = renderStepSummary({
      clusterResults: [
        {
          cluster: bp,
          exitCode: 1,
          perFact: [{ fact: f, passed: false, durationMs: 50, exitCode: 1 }],
          coveredFacts: [f],
          violations: [
            { line: 100, kind: "cluster-failed", message: "x", severity: "error", fact: f },
          ],
        },
      ],
      transitions: [],
    });
    expect(md).toContain("✗");
  });
});

describe("runAllChecks (orchestration smoke)", () => {
  test("returns non-zero exitCode when synthetic fixture has a Shape A @implemented missing command", async () => {
    const factsContent = readFileSyncOrch(resolveOrch(import.meta.dir, "fixtures/synthetic.facts"), "utf-8");
    const result = await runAllChecks({
      factsContent,
      factsAbsPath: "/repo/.facts",
      factsRelPath: ".facts",
      repoRoot: process.cwd(),
      runner: fakeRunner(0),
      timeoutMs: 60000,
      prDiff: undefined,
    });
    const hardFails = result.violations.filter((v) => v.severity === "error");
    expect(hardFails.length).toBeGreaterThanOrEqual(1);
    expect(result.exitCode).not.toBe(0);
  });

  test("returns exitCode 0 when synthetic facts are filtered to in-scope greens only", async () => {
    // A minimal in-scope passing fact whose command path exists in the repo.
    const minimal = `# Section X\n- label: bp ok\n  command: bun test tests/scripts/parseFacts.test.ts\n  tags: [implemented, safety, bash-parser]\n`;
    const result = await runAllChecks({
      factsContent: minimal,
      factsAbsPath: "/repo/.facts",
      factsRelPath: ".facts",
      repoRoot: process.cwd(),
      runner: fakeRunner(0),
      timeoutMs: 60000,
      prDiff: undefined,
    });
    expect(result.exitCode).toBe(0);
    expect(result.violations.filter((v) => v.severity === "error")).toHaveLength(0);
  });
});
