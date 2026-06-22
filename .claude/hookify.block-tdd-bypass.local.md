---
name: block-tdd-bypass
enabled: true
event: bash
pattern: ((sed\s+(-\S*i|--in-place)|perl\s+-\S*i)\b[^|]*\.(ts|tsx|js|jsx|py|go|rs|rb|php|java|c|cpp|h)\b)|(\b(echo|printf|awk)\b[^|]*>>?\s*\S*\.(ts|tsx|js|jsx|py|go|rs|rb|php|java|c|cpp|h)\b)
action: block
---
🚫 **Shell file-write bypass blocked — deterministic TDD corralling**

This Bash command writes a **source/test file** via a shell tool (`sed -i`, `perl -i`,
or an `echo`/`printf`/`awk` redirect). That **skips the Edit/Write `PreToolUse` hook** —
and therefore the deterministic TDD pre-check (one-new-test-at-a-time) — letting an agent
mutate code without validation.

**Use the `Edit` or `Write` tool instead** so the change passes through the gate.

(T4 of the TDD-Guard clean-room spec. Grounded in `tools/tdd-guard/docs/enforcement.md`.
Declarative + **model-agnostic**: a hookify rule, not a model-coupled AI judge.)
