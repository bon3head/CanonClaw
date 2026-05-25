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
    excludeLines: [877],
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
// main() will be filled in in later tasks; for now, just a placeholder.
// -----------------------------------------------------------------------------

async function main(): Promise<void> {
  // Suppress unused-import warning until full orchestration lands in B10.
  void parseFacts;
  void lifecycleOf;
  console.log("facts-driven-tests scaffold — main() not yet implemented");
}

if (import.meta.main) {
  void main();
}
