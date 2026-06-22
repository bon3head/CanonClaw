# TDD-Guard Deterministic Layer — ZERO-TRUST ADVERSARIAL CODE REVIEW (ledger + work-status)

> **Started 2026-06-22.** Phase that follows the T1–T7 build + the §8 safe-wiring research. Append-only, dated.
> **Naming siblings:** `2026-06-22-TDD-GUARD-CLEANROOM-STUDY.md` (the build), `2026-06-22-TDD-GUARD-REVIEW-PACKAGE.md`
> (the reviewer input), `2026-06-22-INGEST-RESEARCH-SPEC-LOOP.md` (the loop→skill doc). Skill invoked:
> `superpowers:receiving-code-review`.

---

## 0. MISSION + the sacred invariant

Subject the deterministic TDD-corralling layer (10 files, 507 LOC) to a **zero-trust** review: *assume every line is
wrong or sub-optimal until proven otherwise.* The code's reason to exist is to keep weak/free executor models inside a
TDD box **deterministically**. Therefore the review's #1 lens:

> **A false-ALLOW is the catastrophe.** Any input path that yields `allow` when it should `block`/escalate is a gate
> bypass — the exact failure the whole arc exists to prevent. Fail-closed is not a nicety; it is the product.

This review does **not** edit code. It produces a triaged findings ledger; fixes are gated on operator approval (and
would themselves pass through tdd-guard). External-reviewer output is treated per `receiving-code-review`: **verify
each finding against the codebase before accepting; push back on anything wrong-for-this-stack; no performative
agreement; one fix at a time when authorized.**

## 1. FILES UNDER REVIEW (full content in the REVIEW-PACKAGE doc)
`scripts/lib/tddTestCounter.ts` (91) · `tddRules.ts` (53) · `tddPreCheck.ts` (40) · `tddContracts.ts` (66) ·
`tests/scripts/{tddTestCounter,tddRules,tddPreCheck,tddBypassGuard,tddContracts}.test.ts` (45/31/41/69/46) ·
`.claude/hookify.block-tdd-bypass.local.md` (25). **Baseline:** review range `11e9bbe..c577ef6`; current HEAD `bbd3819`.

## 2. BOM — tools / MCPs / pinned stack
- **Stack (by name+version):** ast-grep **0.43.0** (CLI, shelled via Node `spawnSync` — NOT `@ast-grep/napi`),
  Bun **1.3.14** (`bun:test`), Zod **^4.4.3**, TypeScript, Python `re` (hookify rule engine), Claude Code PreToolUse
  hook contract (`permissionDecision ∈ {allow,deny,ask}`).
- **MCPs/tools used this phase:** `perplexity_ask` ×2 (spawnSync gate edge-cases; ReDoS/Zod/bun:test hardening),
  `gentleman-book__search_book` (clean-arch adapter error-handling), `sequentialthinking` ×5 (pillar synthesis),
  Read/Bash/Write, Agent (adversarial reviewer subagent), CronCreate (auditor loop).

## 3. GROUNDING (real-world, cited — pulled into docs for reference going forward)

### 3a. spawnSync security-gate edge cases (Perplexity, 2026-06-22)
- **`maxBuffer` default = 1 MB** in Node `child_process` synchronous spawn. A very large test file → ast-grep JSON
  output can exceed it → `spawnSync` returns a **`res.error`** (code `ERR_CHILD_PROCESS_STDIO_MAXBUFFER`), *not* ENOENT.
  Review probe: does the gate fail-closed on this, or does it throw/undercount? (See P2.)
- **Exit-code vs no-match conflation:** ast-grep returns **1 with empty stdout** on a clean no-match — but a *genuine*
  failure (bad pattern, unparseable input language) can ALSO be non-zero with empty stdout + a stderr message. A gate
  that branches only on stdout treats both as "0 matches" → silent **undercount → false-ALLOW**. Probe P2/P3.
- **Injection:** safe iff `shell:true` is never used and args are passed as an array with hardcoded patterns. Verify.
- **Encoding/locale:** force `utf8`; `--json=compact` is locale-independent for the data. Low risk; verify.
- **Concurrency:** stateless per-call (local `Set`), synchronous spawn → no shared-state race. Verify.
- Sources: Node `child_process` docs (maxBuffer), ast-grep CLI reference (ast-grep.github.io/llms-full.txt), exit-code
  semantics. Pillars: correctness, edge-cases, error-handling, security, performance, maintainability, testability.

### 3b. Regex denylist + Zod + bun:test hardening (Perplexity, 2026-06-22)
- **ReDoS:** `.*` adjacent to `\S*` under alternation + `\b` is a backtracking smell (Python `re` is backtracking).
  Exponential needs nested quantifiers `(a+)+`; here it's at most quadratic, and the input (a bash command) is bounded
  → real-world risk LOW, but worth a possessive/atomic note. Sources: Snyk ReDoS, OWASP ReDoS, regular-expressions.info.
- **Denylist is defense-in-depth ONLY**, never the primary control — allowlist + least-privilege is the real fix.
  Incompleteness must be explicitly documented (it is, in the rule's "Honest scope" block — verify honesty).
- **Zod 4:** `z.object` + `safeParse` for untrusted input; `z.enum` for finite sets; decide strip-vs-strict on extra
  keys; `parse` only where a throw is wanted; avoid mutating the input object. Source: Zod docs.
- **bun:test:** table-driven/golden cases; for child-process tests assert exit code + stdout deterministically, avoid
  timing/network flakiness. Source: Bun test docs.

### 3c. Architecture (gentleman-book)
- **Clean Architecture ch15 — "Performance and Security in the Outer Layer":** *"robust error handling in adapters can
  prevent the propagation of errors that could expose vulnerabilities."* The hook + counter are **outer-layer
  adapters**; every spawn anomaly must be handled AT the adapter and resolve to fail-closed — never propagate as an
  uncaught throw. **AI Orchestration Patterns — "Error Handling: It's Not Optional"** + a testing strategy that accepts
  non-determinism. Directly motivates P2 (fail-closed on ALL spawn anomalies, not just ENOENT).

## 4. THE 7 ZERO-TRUST REVIEW PILLARS (handed to the reviewer; severities self-assigned by the reviewer)
- **P1 Correctness** — count→rule→decision yields the right allow/block/needs-human-review for every input class.
- **P2 Fail-closed / error handling** — missing sg, maxBuffer overflow, malformed JSON, killed-by-signal, bad pattern
  ALL resolve to block-or-escalate, never silent-allow (clean-arch adapter principle).
- **P3 Bypass / security** — can the counter be driven to UNDERCOUNT (false-ALLOW)? denylist evasion; argument injection.
- **P4 Edge cases** — empty file, describe-only, `test.each`→1, same-line cramming (C1 regression must stay), tsx/jsx,
  huge file, non-ASCII, CRLF, removal/refactor delta≤0.
- **P5 Zod contract integrity** — is the schema actually wired to gate untrusted input (or dormant?); parse vs safeParse;
  extra-key handling; `toPermissionDecision` totality over all 3 `Decision` variants.
- **P6 Test quality** — assertions test behavior (not tautological/trivially-passing); failure paths covered.
- **P7 Maintainability** — names/comments match code; DRY; **single source of truth** for shared types/schemas.

## 5. PHASE LOG (append-only)
- **2026-06-22 — Phase open.** Skill `receiving-code-review` invoked. Ingested all 10 files (507 LOC). Stack pinned
  (ast-grep 0.43.0 / bun 1.3.14 / zod ^4.4.3). Grounded via 2× Perplexity + gentleman-book + 5× sequentialthinking.
  Pillars P1–P7 locked. **NEXT:** write REVIEW-PACKAGE, start auditor loop, dispatch adversarial reviewer (opus, bg),
  then triage per receiving-code-review (verify-before-accept), present to operator. No code edited.

## 6. FINDINGS TRIAGE (filled after the reviewer returns)
| # | Pillar | Finding (reviewer) | Verified vs codebase | Severity | Verdict (accept/push-back) | Action |
|---|---|---|---|---|---|---|
| _pending reviewer return_ | | | | | | |
