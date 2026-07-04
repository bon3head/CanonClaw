#!/usr/bin/env bash
# .claude/hooks/tdd-guard-wrapper.sh
# Wraps tdd-guard for our settings.json. Respects [skip-tdd] commit-msg marker.
#
# Platform note: `bunx tdd-guard` shells through Node which on Windows + Node 20
# hits an ERR_REQUIRE_ESM bug (tdd-guard@1.6.8 imports @anthropic-ai/claude-agent-sdk
# as ESM but is required as CJS). We invoke via `bun` (which loads ESM natively)
# pointing at the package's cli entry directly. Equivalent to `bunx tdd-guard` on
# *nix where this bug does not manifest.
#
# Output contract (FP-2, docs/agent-docs/HOOK-FALSE-POSITIVE-REGISTER.md): the
# model-judge child process can leak prose onto stdout ahead of the CLI's one-line
# JSON decision, and the harness JSON-parses this hook's stdout. We therefore emit
# exactly one JSON document or nothing. Verdict logic is untouched — this wrapper
# never overrides a guard decision; it only isolates or (fail-closed) surfaces it.

# If the most recent commit message starts with [skip-tdd], skip TDD enforcement.
# This is a soft check; the commit-msg hook (audited) is the source of truth.
if git log -1 --format=%B 2>/dev/null | head -1 | grep -qiE '^\[skip-tdd\]'; then
  exit 0
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
# TDD_GUARD_ENTRY_OVERRIDE is a test seam (tests/tier5/hooks/tdd-guard-wrapper.test.ts).
TDD_GUARD_ENTRY="${TDD_GUARD_ENTRY_OVERRIDE:-$REPO_ROOT/node_modules/tdd-guard/dist/cli/tdd-guard.js}"

# Delegate to tdd-guard via bun (ESM-safe), capturing stdout for normalization.
# Command substitution inherits our stdin, so the hook payload flows through.
if [[ -f "$TDD_GUARD_ENTRY" ]]; then
  RAW="$(bun "$TDD_GUARD_ENTRY" "$@")"
else
  RAW="$(bunx tdd-guard "$@")"
fi

# No output = no decision (allow). Stay silent like the raw CLI.
if [[ -z "${RAW//[[:space:]]/}" ]]; then
  exit 0
fi

# Emit the LAST line that is a JSON object — the CLI prints its decision as the
# final one-line JSON document; anything else on stdout is leaked child noise.
JSON_LINE=""
while IFS= read -r line; do
  [[ -z "${line//[[:space:]]/}" ]] && continue
  if printf '%s' "$line" | jq -e 'type == "object"' >/dev/null 2>&1; then
    JSON_LINE="$line"
  fi
done <<< "$RAW"

if [[ -n "$JSON_LINE" ]]; then
  printf '%s\n' "$JSON_LINE"
  exit 0
fi

# Fail-closed: non-empty guard output with no parseable decision — deny and carry
# the captured text so the reason is never silently swallowed. Never upgrade
# uncertainty to a pass.
jq -nc --arg r "tdd-guard produced non-JSON output; raw (truncated): $(printf '%s' "$RAW" | head -c 600)" \
  '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: $r}}'
exit 0
