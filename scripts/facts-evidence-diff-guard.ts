#!/usr/bin/env bun
/**
 * D6 merge-time diff-guard (spec 2026-07-04, closes O9's identity gap at the
 * merge boundary): any evidence entry ADDED or CHANGED relative to the base
 * ref must carry promoted_by: facts-bot[bot]. Runs in promote-facts.yml
 * before the bot commit. Unchanged historical entries are not re-litigated.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse as parseYaml } from "yaml";

export interface DiffGuardViolation {
  id: string;
  promoted_by: string;
}

interface SidecarDoc {
  evidence?: Record<string, Record<string, unknown>>;
}

const BOT_IDENTITY = "facts-bot[bot]";

export function diffGuard(
  baseContent: string | null,
  headContent: string,
): { ok: boolean; violations: DiffGuardViolation[] } {
  const base = baseContent === null ? {} : ((parseYaml(baseContent) as SidecarDoc)?.evidence ?? {});
  const head = (parseYaml(headContent) as SidecarDoc)?.evidence ?? {};
  const violations: DiffGuardViolation[] = [];
  for (const [id, bundle] of Object.entries(head)) {
    const unchanged = id in base && JSON.stringify(base[id]) === JSON.stringify(bundle);
    if (!unchanged && bundle.promoted_by !== BOT_IDENTITY) {
      violations.push({ id, promoted_by: String(bundle.promoted_by) });
    }
  }
  return { ok: violations.length === 0, violations };
}

if (import.meta.main) {
  const sidecar = resolve(process.cwd(), ".facts.evidence");
  if (!existsSync(sidecar)) {
    console.log("[diff-guard] no .facts.evidence in the working tree — nothing to check");
    process.exit(0);
  }
  let baseContent: string | null = null;
  try {
    baseContent = execFileSync("git", ["show", "HEAD:.facts.evidence"], {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    baseContent = null; // no sidecar at HEAD — every head entry is "added"
  }
  const result = diffGuard(baseContent, readFileSync(sidecar, "utf-8"));
  if (!result.ok) {
    for (const v of result.violations) {
      console.error(`[diff-guard] ${v.id}: promoted_by=${v.promoted_by} — must be ${BOT_IDENTITY}`);
    }
    process.exit(1);
  }
  console.log("[diff-guard] OK — all added/changed evidence entries are bot-promoted");
}
