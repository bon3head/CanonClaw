/**
 * facts:sync target — recompute the fact-count baseline docs.
 *
 * Callers: `bun run facts:sync` (facts-promote.ts / facts-demote.ts) and the
 * pre-commit hook (`install_hooks.ts` --check mode). The baseline-doc list is
 * an operator decision (RATIFICATION-2026-07-04-ADR-0008.md §D4): it ships
 * EMPTY, and this script is loud in every mode — never a silent no-op.
 */
import { existsSync } from "node:fs";

/** Repo-relative docs whose fact-derived tables must track `.facts`. Operator-populated. */
export const BASELINE_DOCS: string[] = [];

export function runBaselineSync(
  docs: string[],
  checkOnly: boolean,
): { code: number; message: string } {
  if (docs.length === 0) {
    return {
      code: 0,
      message: `[facts:sync] no baselines configured — nothing to ${checkOnly ? "check" : "recompute"}`,
    };
  }
  const missing = docs.filter((d) => !existsSync(d));
  if (missing.length > 0) {
    return {
      code: 1,
      message: `[facts:sync] configured baseline doc(s) missing: ${missing.join(", ")}`,
    };
  }
  // Fail-closed: recompute logic must be specified alongside the first baseline doc.
  return {
    code: 1,
    message: `[facts:sync] baseline recompute not implemented for: ${docs.join(", ")} — spec required before populating BASELINE_DOCS`,
  };
}

if (import.meta.main) {
  const checkOnly = process.argv.includes("--check");
  const { code, message } = runBaselineSync(BASELINE_DOCS, checkOnly);
  console.log(message);
  process.exit(code);
}
