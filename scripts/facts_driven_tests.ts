/**
 * Facts-Driven Tests CI Layer (Phase 1)
 *
 * Spec: docs/superpowers/specs/2026-05-24-facts-driven-tests.md
 *
 * Local invocation: bun run scripts/facts_driven_tests.ts
 * CI invocation:    .github/workflows/facts-driven-tests.yml
 *
 * Exits non-zero if any in-scope @implemented fact's backing test fails, or
 * if shape-lint / broken-pointer / transition-gate violations are detected.
 */

import { parseFacts, lifecycleOf, type Fact } from "./lib/parseFacts";
import { existsSync, readFileSync, appendFileSync } from "node:fs";
import { resolve, isAbsolute } from "node:path";
import { spawn, execSync } from "node:child_process";

// -----------------------------------------------------------------------------
// Cluster registry — spec §5.3
// -----------------------------------------------------------------------------

export type ClusterMode = "canonical" | "per-fact";

export interface Cluster {
  /** Stable identifier; used in annotations and step summary. */
  name: string;
  /** Selector over Fact.tags; receives the lifecycle-aware tag list. */
  tagPredicate: (tags: string[]) => boolean;
  /** Execution model — canonical = one shared command; per-fact = each fact's command. */
  mode: ClusterMode;
  /** Required if mode === "canonical". */
  canonicalCommand?: string;
  /** Fact lines to skip even if tagPredicate matches (e.g., whole-subtree outliers). */
  excludeLines?: number[];
}

export const CLUSTERS: Cluster[] = [
  {
    name: "bash-parser",
    tagPredicate: (tags) =>
      tags.includes("implemented") && tags.includes("safety") && tags.includes("bash-parser"),
    mode: "canonical",
    canonicalCommand: "bun test tests/ash/safety/bash-parser",
    // Exclude the whole-subtree fact (`bun test tests/ash`) at its `- label:`
    // line in .facts. NOTE: line-number excludes are fragile — adding any fact
    // above this one shifts the line and this exclude must be updated. Phase 2
    // should migrate to a more durable identifier (command-string match or an
    // explicit `id:` on the fact). Current value reflects .facts state as of
    // commit b3e... (post ci-guide-fix maintenance edit).
    excludeLines: [845],
  },
  {
    name: "approval-gate",
    tagPredicate: (tags) =>
      tags.includes("implemented") && tags.includes("safety") && tags.includes("approval-gate"),
    mode: "per-fact",
  },
  {
    name: "bridge",
    tagPredicate: (tags) => tags.includes("implemented") && tags.includes("bridge"),
    mode: "per-fact",
    // Exclude the Playwright-chain fact at its `- label:` line. Same
    // line-fragility caveat as bash-parser above — Phase 2 should migrate to
    // command-string or explicit id-based excludes.
    excludeLines: [876],
  },
];

/** Returns the cluster a fact belongs to (per Phase 1 registry), or undefined. */
export function isInScope(fact: Fact): Cluster | undefined {
  for (const c of CLUSTERS) {
    if (!c.tagPredicate(fact.tags)) continue;
    if (c.excludeLines?.includes(fact.line)) continue;
    return c;
  }
  return undefined;
}

// -----------------------------------------------------------------------------
// Violations and notices — emitted by every check stage
// -----------------------------------------------------------------------------

export type Severity = "error" | "warning" | "notice";

export interface Violation {
  /** Line in .facts where the annotation should land (1-based). */
  line: number;
  /** Stable identifier for the violation class (used in test assertions). */
  kind: string;
  /** Human-readable message for the annotation. */
  message: string;
  /** Annotation severity. */
  severity: Severity;
  /** The fact this violation is about (for step-summary correlation). */
  fact: Fact;
}

// -----------------------------------------------------------------------------
// Shape lint (F3) — spec §4.1 F3
// -----------------------------------------------------------------------------

export interface ShapeLintOptions {
  /** If true, also emit informational ::notice:: for Shape B @implemented without command. */
  includeShapeBNotices?: boolean;
}

export function shapeLint(facts: Fact[], opts: ShapeLintOptions = {}): Violation[] {
  const out: Violation[] = [];
  for (const f of facts) {
    const lc = lifecycleOf(f);
    if (lc !== "implemented") continue;
    const missingCommand = f.command === undefined || f.command.trim().length === 0;
    if (!missingCommand) continue;

    if (f.shape === "A") {
      out.push({
        line: f.line,
        kind: "shape-a-missing-command",
        message:
          "Shape A @implemented fact is missing command: (executable claims require executable evidence)",
        severity: "error",
        fact: f,
      });
    } else if (f.shape === "B" && opts.includeShapeBNotices) {
      out.push({
        line: f.line,
        kind: "shape-b-implemented-no-command",
        message:
          "Shape B @implemented fact has no command: (allowed by FACT_AUTHORING_GUIDE; informational)",
        severity: "notice",
        fact: f,
      });
    }
  }
  return out;
}

// -----------------------------------------------------------------------------
// Broken-pointer scan (F4) — spec §4.1 F4, §5.5
// -----------------------------------------------------------------------------

export interface ExtractResult {
  /** Extracted path string, possibly relative to cwd. Undefined if unsupported. */
  path?: string;
  /** Working directory from a leading `cd <dir> &&`, if present. */
  cwd?: string;
  /** Whether Phase 1 supports this command shape for path extraction. */
  supported: boolean;
}

/** Extract a test file path from a `command:` string per spec §5.5 Phase 1 table. */
export function extractTestPath(command: string): ExtractResult {
  // Reject quoted placeholders like '(deferred — ...)'.
  if (/^\(deferred/i.test(command.trim())) {
    return { supported: false };
  }

  // Strip a leading `cd <dir> && ` if present and capture the cwd.
  let cwd: string | undefined;
  const cdMatch = /^cd\s+(\S+)\s*&&\s*(.+)$/s.exec(command);
  const inner = cdMatch ? cdMatch[2]! : command;
  if (cdMatch) cwd = cdMatch[1];

  const tokens = inner.split(/\s+/).filter((t) => t.length > 0);

  // Phase 1: `bun test <path>`
  if (tokens[0] === "bun" && tokens[1] === "test" && tokens[2]) {
    const path = nextNonFlag(tokens, 2);
    if (path) return { path, cwd, supported: true };
  }

  // Phase 1: `<runtime> pytest <path> [...]` — runtime is anything (uv, .venv/bin/python, etc.)
  const pytestIdx = tokens.indexOf("pytest");
  if (pytestIdx !== -1 && pytestIdx + 1 < tokens.length) {
    const path = nextNonFlag(tokens, pytestIdx + 1);
    if (path) return { path, cwd, supported: true };
  }

  // Phase 2: npx, grep, anything else — degrade gracefully
  return { supported: false };
}

function nextNonFlag(tokens: string[], start: number): string | undefined {
  for (let i = start; i < tokens.length; i++) {
    const t = tokens[i]!;
    if (t.startsWith("-")) continue;
    return t;
  }
  return undefined;
}

export interface BrokenPointerOptions {
  /** Absolute path to the repo root used for file existence checks. */
  repoRoot: string;
}

export function brokenPointerScan(facts: Fact[], opts: BrokenPointerOptions): Violation[] {
  const out: Violation[] = [];
  for (const f of facts) {
    if (lifecycleOf(f) !== "implemented") continue;
    if (!isInScope(f)) continue;
    if (!f.command) continue; // shape-lint owns this

    const ex = extractTestPath(f.command);
    if (!ex.supported) {
      out.push({
        line: f.line,
        kind: "broken-pointer-deferred",
        message: `broken-pointer check deferred — unrecognized command shape: ${truncate(f.command, 80)}`,
        severity: "notice",
        fact: f,
      });
      continue;
    }

    const base = ex.cwd ? resolve(opts.repoRoot, ex.cwd) : opts.repoRoot;
    const absolute = isAbsolute(ex.path!) ? ex.path! : resolve(base, ex.path!);
    if (!existsSync(absolute)) {
      out.push({
        line: f.line,
        kind: "broken-pointer-missing-file",
        message: `command references missing file: ${ex.path} (resolved to ${absolute})`,
        severity: "error",
        fact: f,
      });
    }
  }
  return out;
}

function truncate(s: string, n: number): string {
  return s.length <= n ? s : s.slice(0, n - 1) + "…";
}

// -----------------------------------------------------------------------------
// Command runner — pluggable so tests can swap in a fake
// -----------------------------------------------------------------------------

export interface CommandRequest {
  command: string;
  cwd: string;
  timeoutMs: number;
  env?: NodeJS.ProcessEnv;
}

export interface CommandResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  durationMs: number;
  timedOut: boolean;
}

export type CommandRunner = (req: CommandRequest) => Promise<CommandResult>;

/** Default runner: invokes commands via a shell so `cd && ...` and `&&` chains work. */
export const spawnRunner: CommandRunner = (req) =>
  new Promise<CommandResult>((resolveResult) => {
    const start = Date.now();
    const child = spawn(req.command, {
      cwd: req.cwd,
      shell: true,
      env: req.env ?? process.env,
    });

    let stdout = "";
    let stderr = "";
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
    }, req.timeoutMs);

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf-8");
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf-8");
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      resolveResult({
        exitCode: code,
        stdout,
        stderr,
        durationMs: Date.now() - start,
        timedOut,
      });
    });
  });

// -----------------------------------------------------------------------------
// Canonical cluster execution (F5) — spec §5.7 row "canonical bash-parser run"
// -----------------------------------------------------------------------------

export interface ClusterResult {
  /** Cluster definition that ran. */
  cluster: Cluster;
  /** Aggregate exit code: 0 = green; non-zero = at least one failure. */
  exitCode: number;
  /** Per-fact pass/fail records. Coarse for canonical mode (all covered facts share the verdict). */
  perFact: Array<{ fact: Fact; passed: boolean; durationMs: number; exitCode: number | null }>;
  /** Facts the cluster execution speaks for (after scope + exclude filter). */
  coveredFacts: Fact[];
  /** Annotations to emit. */
  violations: Violation[];
}

export interface RunClusterOptions {
  repoRoot: string;
  runner: CommandRunner;
  timeoutMs: number;
}

export async function runCanonicalCluster(
  cluster: Cluster,
  allFacts: Fact[],
  opts: RunClusterOptions,
): Promise<ClusterResult> {
  if (cluster.mode !== "canonical" || !cluster.canonicalCommand) {
    throw new Error(`runCanonicalCluster called for non-canonical cluster: ${cluster.name}`);
  }

  const coveredFacts = allFacts.filter((f) => isInScope(f)?.name === cluster.name);
  const cmdResult = await opts.runner({
    command: cluster.canonicalCommand,
    cwd: opts.repoRoot,
    timeoutMs: opts.timeoutMs,
  });

  const passed = cmdResult.exitCode === 0;
  const violations: Violation[] = passed
    ? []
    : coveredFacts.map((f) => ({
        line: f.line,
        kind: "cluster-failed",
        message: `${cluster.name} cluster failed: ${cluster.canonicalCommand} exit ${cmdResult.exitCode} (see job log)`,
        severity: "error" as const,
        fact: f,
      }));

  return {
    cluster,
    exitCode: passed ? 0 : cmdResult.exitCode ?? 1,
    perFact: coveredFacts.map((f) => ({
      fact: f,
      passed,
      durationMs: cmdResult.durationMs,
      exitCode: cmdResult.exitCode,
    })),
    coveredFacts,
    violations,
  };
}

// -----------------------------------------------------------------------------
// Per-fact cluster execution (F6/F7) — spec §5.7 row "per-fact command exits non-zero"
// -----------------------------------------------------------------------------

export async function runPerFactCluster(
  cluster: Cluster,
  allFacts: Fact[],
  opts: RunClusterOptions,
): Promise<ClusterResult> {
  if (cluster.mode !== "per-fact") {
    throw new Error(`runPerFactCluster called for non-per-fact cluster: ${cluster.name}`);
  }

  const coveredFacts = allFacts.filter(
    (f) => isInScope(f)?.name === cluster.name && f.command !== undefined,
  );

  const violations: Violation[] = [];
  const perFact: ClusterResult["perFact"] = [];
  let aggregateExit = 0;

  for (const f of coveredFacts) {
    const cmd = f.command!;
    const result = await opts.runner({
      command: cmd,
      cwd: opts.repoRoot,
      timeoutMs: opts.timeoutMs,
    });
    const passed = result.exitCode === 0;
    perFact.push({ fact: f, passed, durationMs: result.durationMs, exitCode: result.exitCode });
    if (!passed) {
      aggregateExit = 1;
      violations.push({
        line: f.line,
        kind: "fact-failed",
        message: `command failed (exit ${result.exitCode}, ${result.durationMs}ms): ${truncate(cmd, 80)}`,
        severity: "error",
        fact: f,
      });
    }
  }

  return { cluster, exitCode: aggregateExit, perFact, coveredFacts, violations };
}

// -----------------------------------------------------------------------------
// Transition gate (F8) — spec §5.6
// -----------------------------------------------------------------------------

export interface TransitionGateOptions {
  repoRoot: string;
}

/** Key used to match a fact across the before/after diff. */
function matchKey(f: Fact): string {
  return f.id ? `id:${f.id}` : `sl:${f.section}::${f.label}`;
}

export function transitionGate(
  before: Fact[],
  after: Fact[],
  clusterResults: ClusterResult[],
  opts: TransitionGateOptions,
): Violation[] {
  const beforeByKey = new Map<string, Fact>();
  for (const f of before) beforeByKey.set(matchKey(f), f);

  const out: Violation[] = [];

  for (const a of after) {
    const cluster = isInScope(a);
    if (!cluster) continue;
    const isNowImpl =
      a.tags.includes("implemented") && !a.tags.includes("spec") && lifecycleOf(a) === "implemented";
    if (!isNowImpl) continue;

    const prior = beforeByKey.get(matchKey(a));
    const wasSpec =
      prior !== undefined &&
      prior.tags.includes("spec") &&
      !prior.tags.includes("implemented") &&
      lifecycleOf(prior) === "spec";
    const newlyAdded = prior === undefined;
    if (!(wasSpec || newlyAdded)) continue;

    // (a) command non-empty?
    if (!a.command || a.command.trim().length === 0) {
      out.push({
        line: a.line,
        kind: "promotion-missing-command",
        message: `promotion blocked: ${a.label} promoted to @implemented without command:`,
        severity: "error",
        fact: a,
      });
      continue;
    }

    // (b) extracted path exists?
    const ex = extractTestPath(a.command);
    if (ex.supported && ex.path) {
      const base = ex.cwd ? resolve(opts.repoRoot, ex.cwd) : opts.repoRoot;
      const absolute = isAbsolute(ex.path) ? ex.path : resolve(base, ex.path);
      if (!existsSync(absolute)) {
        out.push({
          line: a.line,
          kind: "promotion-missing-file",
          message: `promotion blocked: command points at missing file ${ex.path}`,
          severity: "error",
          fact: a,
        });
        continue;
      }
    }

    // (c) cluster run for this fact exited 0?
    const ran = clusterResults
      .flatMap((r) => r.perFact)
      .find((pf) => matchKey(pf.fact) === matchKey(a));
    if (ran && !ran.passed) {
      out.push({
        line: a.line,
        kind: "promotion-cluster-failed",
        message: `promotion blocked: backing test failed (exit ${ran.exitCode})`,
        severity: "error",
        fact: a,
      });
      continue;
    }

    // (d) green promotion → notice
    out.push({
      line: a.line,
      kind: "promotion-validated",
      message: `promotion validated: ${a.label.slice(0, 80)}`,
      severity: "notice",
      fact: a,
    });
  }

  return out;
}

// -----------------------------------------------------------------------------
// Annotation emitter (F9 + F11) — GH workflow commands in CI, plain text locally
// -----------------------------------------------------------------------------

export interface EmitOptions {
  /** Path to .facts relative to repo root, used in the annotation `file=...` field. */
  factsRelPath: string;
  /** Whether we're running inside GitHub Actions. */
  isCI: boolean;
  /** Output sink (defaults to console.log). */
  write?: (line: string) => void;
}

/** Per https://docs.github.com/en/actions/reference/workflow-commands-for-github-actions */
function escapeMessage(s: string): string {
  return s.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}

export function emitAnnotations(violations: Violation[], opts: EmitOptions): void {
  const write = opts.write ?? ((line: string) => console.log(line));
  for (const v of violations) {
    if (opts.isCI) {
      write(`::${v.severity} file=${opts.factsRelPath},line=${v.line},col=1::${escapeMessage(v.message)}`);
    } else {
      const tag = v.severity.toUpperCase();
      write(`${tag} ${opts.factsRelPath}:${v.line} ${v.message}`);
    }
  }
}

// -----------------------------------------------------------------------------
// Step Summary emitter (F10) — spec §5.8
// -----------------------------------------------------------------------------

export interface SummaryInput {
  clusterResults: ClusterResult[];
  transitions: Violation[];
}

export function renderStepSummary(input: SummaryInput): string {
  const lines: string[] = [];
  lines.push("# Facts-Driven Tests — Step Summary");
  lines.push("");
  lines.push("| Line | Cluster | Lifecycle | Label | Command | Status | Duration |");
  lines.push("|------|---------|-----------|-------|---------|--------|----------|");

  for (const r of input.clusterResults) {
    for (const pf of r.perFact) {
      const f = pf.fact;
      const lc = lifecycleOf(f) ?? "—";
      const status = pf.passed ? "✓" : `✗ exit ${pf.exitCode}`;
      const dur = `${pf.durationMs}ms`;
      lines.push(
        `| ${f.line} | ${r.cluster.name} | ${lc} | ${truncate(f.label, 60)} | ${truncate(f.command ?? "", 60)} | ${status} | ${dur} |`,
      );
    }
  }

  if (input.transitions.length > 0) {
    lines.push("");
    lines.push("## Transition Gate");
    lines.push("");
    lines.push("| Line | Verdict | Fact |");
    lines.push("|------|---------|------|");
    for (const t of input.transitions) {
      const verdict = t.severity === "notice" ? "✓ validated" : `✗ ${t.kind}`;
      lines.push(`| ${t.line} | ${verdict} | ${truncate(t.fact.label, 80)} |`);
    }
  }

  lines.push("");
  return lines.join("\n");
}

// -----------------------------------------------------------------------------
// runAllChecks — pure orchestration; main() is the thin CLI wrapper
// -----------------------------------------------------------------------------

export interface RunAllOptions {
  factsContent: string;
  factsAbsPath: string;
  factsRelPath: string;
  repoRoot: string;
  runner: CommandRunner;
  timeoutMs: number;
  /** Optional pre-loaded before/after fact lists for the transition gate. */
  prDiff?: { before: Fact[]; after: Fact[] };
}

export interface RunAllResult {
  exitCode: number;
  violations: Violation[];
  clusterResults: ClusterResult[];
  summary: string;
}

export async function runAllChecks(opts: RunAllOptions): Promise<RunAllResult> {
  const facts = parseFacts(opts.factsContent, opts.factsAbsPath);

  // F3 shape lint + Shape B notices
  const shapeViolations = shapeLint(facts, { includeShapeBNotices: true });

  // F4 broken-pointer scan
  const pointerViolations = brokenPointerScan(facts, { repoRoot: opts.repoRoot });

  // F5/F6/F7 cluster execution
  const clusterResults: ClusterResult[] = [];
  for (const c of CLUSTERS) {
    const runOpts: RunClusterOptions = {
      repoRoot: opts.repoRoot,
      runner: opts.runner,
      timeoutMs: opts.timeoutMs,
    };
    const result =
      c.mode === "canonical"
        ? await runCanonicalCluster(c, facts, runOpts)
        : await runPerFactCluster(c, facts, runOpts);
    clusterResults.push(result);
  }

  // F8 transition gate (optional — only if prDiff supplied)
  const transitionViolations: Violation[] = opts.prDiff
    ? transitionGate(opts.prDiff.before, opts.prDiff.after, clusterResults, {
        repoRoot: opts.repoRoot,
      })
    : [];

  const allViolations = [
    ...shapeViolations,
    ...pointerViolations,
    ...clusterResults.flatMap((r) => r.violations),
    ...transitionViolations,
  ];

  const hadHardFail = allViolations.some((v) => v.severity === "error");
  const summary = renderStepSummary({ clusterResults, transitions: transitionViolations });

  return {
    exitCode: hadHardFail ? 1 : 0,
    violations: allViolations,
    clusterResults,
    summary,
  };
}

// -----------------------------------------------------------------------------
// main() — thin CLI wrapper
// -----------------------------------------------------------------------------

function loadPrDiff(repoRoot: string, baseRef: string): RunAllOptions["prDiff"] {
  // Best-effort: in CI we have a checkout with depth>1; locally we may not.
  // Use git show to read .facts at the base ref; if it fails, skip the transition gate.
  try {
    const beforeContent = execSync(`git show ${baseRef}:.facts`, {
      cwd: repoRoot,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const afterContent = readFileSync(resolve(repoRoot, ".facts"), "utf-8");
    const before = parseFacts(beforeContent, `${repoRoot}/.facts@${baseRef}`);
    const after = parseFacts(afterContent, resolve(repoRoot, ".facts"));
    return { before, after };
  } catch {
    return undefined;
  }
}

async function main(): Promise<void> {
  const repoRoot = process.cwd();
  const factsAbsPath = resolve(repoRoot, ".facts");
  const factsContent = readFileSync(factsAbsPath, "utf-8");
  const isCI = process.env.GITHUB_ACTIONS === "true";

  const baseRef = process.env.GITHUB_BASE_REF
    ? `origin/${process.env.GITHUB_BASE_REF}`
    : "origin/main";
  const prDiff = loadPrDiff(repoRoot, baseRef);

  const result = await runAllChecks({
    factsContent,
    factsAbsPath,
    factsRelPath: ".facts",
    repoRoot,
    runner: spawnRunner,
    timeoutMs: 120_000,
    prDiff,
  });

  emitAnnotations(result.violations, { factsRelPath: ".facts", isCI });

  if (isCI && process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, result.summary);
  } else {
    console.log("\n" + result.summary);
  }

  process.exit(result.exitCode);
}

if (import.meta.main) {
  void main();
}
