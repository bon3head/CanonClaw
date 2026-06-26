#!/usr/bin/env bun
/**
 * scripts/install_hooks.ts
 *
 * Installs the repo's git hooks into `.git/hooks/`:
 *   - pre-commit: Fact-Driven CI baseline-drift warning.
 *   - commit-msg: Tier 5 [skip-tdd] hotfix-log auditor (Phase 1).
 *
 * Hooks delegate to the source-of-truth scripts under `.claude/hooks/` so the
 * installed git-hook files are thin shims. Re-running this script is idempotent
 * — existing hooks are overwritten with the current shim content.
 *
 * Usage: bun run scripts/install_hooks.ts
 */

import { chmodSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const REPO_ROOT = resolve(import.meta.dirname, "..");
const GIT_HOOKS_DIR = resolve(REPO_ROOT, ".git", "hooks");

function ensureDir(p: string): void {
  if (!existsSync(p)) {
    mkdirSync(p, { recursive: true });
  }
}

function writeHook(name: string, content: string): void {
  const target = resolve(GIT_HOOKS_DIR, name);
  writeFileSync(target, content, { encoding: "utf-8" });
  try {
    chmodSync(target, 0o755);
  } catch {
    // Windows filesystems may not support chmod; the hook still runs via git's invocation.
  }
  console.log(`[install_hooks] installed: ${target}`);
}

function installPreCommitHook(): void {
  // Preserves pre-existing pre-commit behavior (facts staging-drift warn), then
  // adds the Solo Dev OS (ADR-0001) Biome gate via lint-staged.
  const content = `#!/bin/sh
# Auto-installed by scripts/install_hooks.ts
# Pre-commit hook for Fact-Driven CI
# Warns if .facts is staged but baseline docs are out of sync.

if git diff --cached --name-only | grep -q "^.facts$"; then
  echo "[FACTS-CI] .facts change detected. Checking baseline consistency..."
  if ! bun run scripts/recompute_facts_baselines.ts --check; then
    echo "FACTS DRIFT DETECTED"
    echo "Your .facts changes are not yet reflected in the baseline docs."
    echo "Run: bun run scripts/recompute_facts_baselines.ts to sync."
    echo "This is a non-blocking warning for now."
  else
    echo "Baselines are in sync."
  fi
fi

# Solo Dev OS (ADR-0001): Biome format/lint on staged files (BLOCKING).
# Runs after the non-blocking facts-baseline warn above. lint-staged re-stages
# any files Biome rewrites. .facts/.facts.staging never match the lint-staged globs.
exec bun x lint-staged
`;
  writeHook("pre-commit", content);
}

function installCommitMsgHook(): void {
  // Two-stage commit-msg: (1) commitlint conventional-commit gate (BLOCKING),
  // then (2) delegate to the source-of-truth Tier 5 [skip-tdd] auditor under
  // .claude/hooks/. commitlint runs FIRST so a malformed message is rejected
  // before the auditor's side-effects (HOTFIX_LOG append) run.
  // git invokes the hook via sh; on Windows this is git-bash's sh.
  const content = `#!/bin/sh
# Auto-installed by scripts/install_hooks.ts
# (1) Solo Dev OS (ADR-0001): conventional-commit gate. (2) Tier 5 [skip-tdd] auditor.

bun x commitlint --edit "$1" || exit 1
exec bash "$(git rev-parse --show-toplevel)/.claude/hooks/commit-msg-hotfix-audit.sh" "$@"
`;
  writeHook("commit-msg", content);
}

function main(): void {
  ensureDir(GIT_HOOKS_DIR);
  installPreCommitHook();
  installCommitMsgHook();
  console.log("[install_hooks] done");
}

main();
