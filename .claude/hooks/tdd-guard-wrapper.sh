#!/usr/bin/env bash
# .claude/hooks/tdd-guard-wrapper.sh
# Wraps tdd-guard for our settings.json. Respects [skip-tdd] commit-msg marker.
#
# Layer 3 (this hook) is SOFT per the Tier 5 design spec §3:
#   "Layers 1–3 give you fast local feedback and *soft* enforcement;
#    Layer 4 is the *hard* trust boundary."
# This wrapper therefore makes tdd-guard ADVISORY: violations are surfaced
# loudly to stderr, but the wrapper always exits 0 so it never blocks a tool
# call. Hard enforcement lives in CI (test-quality-lint, facts-driven-tests,
# spec-staging-lint, check-staging-chronology). Stock tdd-guard hard-blocks
# multi-test edits which contradicts the plan's authoring pattern (Phase 1
# protect-facts.test.ts shipped with 13 tests in one file; Phase 2 shipped
# multi-test factsStaging / evidenceBundle / facts-stage suites).
#
# Platform note: `bunx tdd-guard` shells through Node which on Windows + Node 20
# hits an ERR_REQUIRE_ESM bug (tdd-guard@1.6.8 imports @anthropic-ai/claude-agent-sdk
# as ESM but is required as CJS). We invoke via `bun` (which loads ESM natively)
# pointing at the package's cli entry directly. Equivalent to `bunx tdd-guard` on
# *nix where this bug does not manifest.

# If the most recent commit message starts with [skip-tdd], skip TDD enforcement.
# This is a soft check; the commit-msg hook (audited) is the source of truth.
if git log -1 --format=%B 2>/dev/null | head -1 | grep -qiE '^\[skip-tdd\]'; then
  exit 0
fi

# Hard bypass for autonomous loops or scripted runs.
if [[ "${TDD_GUARD_ADVISORY_OFF:-}" == "1" ]]; then
  exit 0
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
TDD_GUARD_ENTRY="$REPO_ROOT/node_modules/tdd-guard/dist/cli/tdd-guard.js"

# Run tdd-guard, capture stdout/stderr/exit, then re-emit as advisory.
TMP_OUT="$(mktemp 2>/dev/null || echo "/tmp/tdd-guard-$$.out")"
TMP_ERR="$(mktemp 2>/dev/null || echo "/tmp/tdd-guard-$$.err")"

if [[ -f "$TDD_GUARD_ENTRY" ]]; then
  bun "$TDD_GUARD_ENTRY" "$@" >"$TMP_OUT" 2>"$TMP_ERR"
else
  bunx tdd-guard "$@" >"$TMP_OUT" 2>"$TMP_ERR"
fi
EXIT_CODE=$?

# Always passthrough tdd-guard's stdout (it may carry hook-protocol JSON).
cat "$TMP_OUT"

if [[ $EXIT_CODE -ne 0 ]]; then
  {
    echo "----------------------------------------------------------------"
    echo "WARNING: TDD Guard reported a violation (advisory; not blocking)."
    echo "Layer 3 is soft per the Tier 5 design spec; hard gates are in CI."
    echo ""
    if [[ -s "$TMP_ERR" ]]; then
      cat "$TMP_ERR"
    else
      cat "$TMP_OUT"
    fi
    echo ""
    echo "If this surfaces repeatedly for the same change, consider splitting"
    echo "into smaller red/green cycles. Set TDD_GUARD_ADVISORY_OFF=1 to mute."
    echo "----------------------------------------------------------------"
  } >&2
fi

rm -f "$TMP_OUT" "$TMP_ERR" 2>/dev/null

exit 0
