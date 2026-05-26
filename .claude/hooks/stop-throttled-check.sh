#!/usr/bin/env bash
# .claude/hooks/stop-throttled-check.sh
# Stop hook: run facts:check + facts:tests at session end, throttled (60s) and bypassable.

if [[ "${SKIP_STOP_HOOK:-}" == "1" ]]; then
  exit 0
fi

STAMP=".claude/last-stop-check.timestamp"
NOW=$(date +%s)

if [[ -f "$STAMP" ]]; then
  LAST=$(cat "$STAMP" 2>/dev/null || echo "0")
  if (( NOW - LAST < 60 )); then
    exit 0
  fi
fi

if bun run facts:check && bun run facts:tests; then
  echo "$NOW" > "$STAMP"
else
  echo "WARNING: facts-CI gate not clean at session end — do not push until resolved" >&2
fi

exit 0
