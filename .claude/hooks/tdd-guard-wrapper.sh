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

# Judge model (operator-authorized settings adjustment 2026-07-04): tdd-guard's
# default judge is claude-sonnet-4-0, which intermittently answers the verdict
# prompt in prose; upstream validator.js then fails closed with
# "Error during validation: ...". Pin the judge to current Sonnet unless the
# operator overrides. This changes WHO judges, never WHETHER judging happens.
export TDD_GUARD_MODEL_VERSION="${TDD_GUARD_MODEL_VERSION:-claude-sonnet-5}"

# Payload must be captured (not streamed) so a judge-crash retry can replay it.
PAYLOAD="$(cat)"

run_guard() {
  if [[ -f "$TDD_GUARD_ENTRY" ]]; then
    printf '%s' "$PAYLOAD" | bun "$TDD_GUARD_ENTRY" "$@"
  else
    printf '%s' "$PAYLOAD" | bunx tdd-guard "$@"
  fi
}

# Emit the LAST line that is a JSON object — the CLI prints its decision as the
# final one-line JSON document; anything else on stdout is leaked child noise.
extract_json_line() {
  local raw="$1" line out=""
  while IFS= read -r line; do
    [[ -z "${line//[[:space:]]/}" ]] && continue
    if printf '%s' "$line" | jq -e 'type == "object"' >/dev/null 2>&1; then
      out="$line"
    fi
  done <<< "$raw"
  printf '%s' "$out"
}

# Upstream reserves these reason prefixes for judge FAILURE (validator.js:14-16),
# never for a real TDD verdict — retrying them once does not weaken policy.
is_judge_crash() {
  printf '%s' "$1" | jq -e \
    '(.reason // "") | startswith("Error during validation:") or startswith("No response from model")' \
    >/dev/null 2>&1
}

RAW="$(run_guard "$@")"

# No output = no decision (allow). Stay silent like the raw CLI.
if [[ -z "${RAW//[[:space:]]/}" ]]; then
  exit 0
fi

JSON_LINE="$(extract_json_line "$RAW")"

# One bounded retry when the judge itself crashed. A real verdict (allow or
# deny) is never retried; a second crash — or silence on retry — surfaces the
# original fail-closed deny.
if [[ -n "$JSON_LINE" ]] && is_judge_crash "$JSON_LINE"; then
  RAW2="$(run_guard "$@")"
  JSON_LINE2="$(extract_json_line "$RAW2")"
  if [[ -n "$JSON_LINE2" ]]; then
    JSON_LINE="$JSON_LINE2"
  fi
fi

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
