---
name: block-tdd-bypass
enabled: true
event: bash
pattern: (sed\s+(-\S*i|--in-place)|perl\s+-\S*i)\b.*\.(ts|tsx|js|jsx|py|go|rs|rb|php|java|c|cpp|h)\b|(echo|printf|awk|cat)\b.*>>?\|?\s*\S*\.(ts|tsx|js|jsx|py|go|rs|rb|php|java|c|cpp|h)\b|\btee\b\s+(-\S+\s+)*\S*\.(ts|tsx|js|jsx|py|go|rs|rb|php|java|c|cpp|h)\b|\bdd\b.*\bof=\S*\.(ts|tsx|js|jsx|py|go|rs|rb|php|java|c|cpp|h)\b|\b(cp|mv)\b\s+\S+\s+\S*\.(ts|tsx|js|jsx|py|go|rs|rb|php|java|c|cpp|h)\b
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

> **Honest scope (master-audit I1):** this is a regex **denylist** — defense-in-depth, NOT
> the primary guarantee. It covers `sed -i`/`perl -i`/`tee`/`dd of=`/`cp`/`mv`/`echo|printf|awk|cat`
> redirects to source files. It CANNOT reliably catch interpreter writes (`python3 -c "open(...,'w')"`,
> `node -e "fs.writeFileSync(...)"`) or variable-indirect targets. The real total-coverage fix is a
> Claude Code **permissions allowlist**; the deterministic guarantee lives in the Edit/Write hook +
> the test-counter gate, not in this pattern.
