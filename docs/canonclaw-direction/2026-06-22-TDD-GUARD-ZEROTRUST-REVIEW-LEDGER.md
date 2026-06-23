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
- **2026-06-22 — Reviewer returned (opus bg `a2fc63fb`, ~9.5 min, 48 tool uses).** Verdict: **gate NOT sound** —
  3 Critical / 3 Important / 3 Minor. Triaged into §6; **independently re-verified C1 + I2 live** (`countTestDefinitions(5×
  test.failing)=0` → `tddPreCheck` allows; `toPermissionDecision("explode")=undefined`). All 9 ACCEPTED; **C3 severity
  pushed back** Critical→Important (no reachable trigger with valid typed lang). Reviewer also DISPROVED 6 suspicions
  (ReDoS, surrogate, byteOffset dedup, proto-poison, delta math) with live probes — those axes are sound. **NEXT
  (operator-gated):** fix Wave 1 (C1/C2/I2/C3/M2, RED-first) → Wave 2 (I3) → defer I1/M1 to the §8.6 wiring task. No
  code edited this phase. Loop→skill doc updated with the R1–R7 review choreography.

## 6. FINDINGS TRIAGE (reviewer returned 2026-06-22 — opus bg `a2fc63fb`; raw report `…-REVIEW-FINDINGS-RAW.md`)

**Reviewer verdict: gate NOT sound — confirmed false-ALLOW.** 3 Critical / 3 Important / 3 Minor. Each finding
VERIFIED against the codebase before acceptance (receiving-code-review discipline). One severity push-back (C3).

| # | Pillar | Finding | Verified? | Final severity | Verdict | Action |
|---|---|---|---|---|---|---|
| **C1** | P3/P1 | `test.failing`/`test.if`/`test.skipIf`/`test.todoIf`/jest`xit/fit`/vitest`test.for` absent from `TEST_PATTERNS` → counter returns 0 → `tddPreCheck`→**allow**. THE catastrophe. | ✅ **reproduced live** — `countTestDefinitions(5× test.failing)=0`, `tddPreCheck→{"decision":"allow"}`; `test.failing/if/skipIf/todoIf` all real `bun:test` fns | **Critical** | **ACCEPT** | ✅ **FIX DESIGNED + VERIFIED 14/14 (§7)** — single YAML regex-callee rule replaces the 12 enumerated patterns; RED-first build pending |
| **C2** | P2 | huge `newContent` → ast-grep JSON > Node `spawnSync` 1 MB `maxBuffer` → `res.error` (ENOBUFS, not ENOENT) → `throw`; `tddPreCheck` catch only handles `SgUnavailableError` → re-throws, no Verdict. | ✅ confirmed by reading `tddTestCounter.ts:68-71` + `tddPreCheck.ts:29-39` (catch is `SgUnavailableError`-only) | **Critical** | **ACCEPT** | FIX: `maxBuffer:64MB` + make `tddPreCheck` catch TOTAL → any non-clean error = `block` (fail-closed) |
| **C3** | P2/P3 | counter branches on stdout not `res.status`; a genuine sg error (nonzero exit, empty stdout, `res.error` null) is swallowed as no-match → undercount. | ✅ mechanism real; ⚠️ **no reachable trigger with valid typed `lang`** (reviewer notes invalid-lang path gated by typing) | **Important** *(down from Critical)* | **ACCEPT fix, PUSH BACK on severity** — hardening, not a demonstrated reachable bypass today; exploitability coupled to I1 | FIX: branch on status (≥2 = sg error → block); land with the wiring |
| **I1** | P5/P7 | Zod contract DORMANT — `tddPreCheck` takes the raw interface; `parsePreCheckInput`/`safeParse` have no runtime callers. "Zod forces compliance" unmet. | ✅ confirmed (I independently flagged this in synthesis) | **Important** | **ACCEPT** | FIX at wiring: hook calls `parsePreCheckInput(raw)` first, `block` on ZodError |
| **I2** | P2/P5 | `toPermissionDecision` no `default` → returns **`undefined`** for out-of-contract input (fail-OPEN with a wired hook). | ✅ **reproduced live** — `("explode")→undefined`, `(undefined)→undefined` | **Important** | **ACCEPT** | FIX: `default: return "deny"` + `assertNever`; RED-first |
| **I3** | P3 | denylist misses the bare-redirect class (`true > x.ts`, `: > x.ts`, any non-echo cmd `>` source), `.mts/.cts/.mjs/.cjs`, case (`.TS`). Beyond the rule's honest-scope note. | ✅ reviewer proved via Python `re` | **Important** | **ACCEPT (with care)** | FIX: broaden bare-redirect + add mts/cts/mjs/cjs + case-insensitive; MUST add false-positive tests; allowlist remains the real fix |
| **M1** | P1/P7 | `stubOnlyAllowed` (the `needs-human-review`→`ask` path) is dead on the runtime path — only `oneNewTestOnly` is wired. | ✅ confirmed (matches §8.4 open "ask-path-not-wired" decision) | **Minor** | **ACCEPT** | wire stub-detection OR document as aspirational; decide at wiring |
| **M2** | P7 | source-of-truth drift: `TddLang`/`Decision`/`Verdict`/`PreCheckInput` declared twice (hand-written + `z.infer`). Contradicts T5's stated intent. | ✅ confirmed (I independently flagged) | **Minor** | **ACCEPT** | FIX: single source in `tddContracts.ts`, import `z.infer` everywhere; add drift tests |
| **M3** | P6 | no tests cover the bypass classes (C1/C2/C3/I1/I2). | ✅ confirmed | **Minor** | **ACCEPT** | folds into each fix as the RED-first test |

**Disproved (valuable):** ReDoS on the denylist (linear, 2–4 ms), lone-surrogate/invalid-UTF-8 bypass, byteOffset dedup
collapsing distinct tests (the C1 same-line fix holds — 3-on-one-line still counts 3), Zod prototype-poisoning,
`oneNewTestOnly` delta math. The reviewer disproved these with live probes — the gate is correct on those axes.

### Recommended fix sequencing (operator-gated — fixes are RED-first, one logical unit each)
- **Wave 1 — LIBRARY SOUNDNESS (must-fix; do first):** C1 (structural test-match), C2 (maxBuffer + total fail-closed
  catch), I2 (default-deny), C3 (status check), M2 (type dedup). Each RED-first (the M3 tests). Makes the layer sound
  *independent of wiring*. C1 is the bug that defeats the entire "corral weak models" thesis.
- **Wave 2 — DENYLIST (I3):** broaden + case-insensitive + extra extensions, gated by new false-positive tests.
- **Deferred to the §8.6 wiring task:** I1 (parse on the runtime path) + M1 (stub path or document) — land when the
  hook is wired, since they ARE the runtime-path concerns.

---

## 7. C1 FIX — RESEARCHED + EMPIRICALLY-VERIFIED DESIGN (2026-06-22; grounded, NOT yet implemented)

The C1 fix was deliberately gap-patched (operator-directed) before coding, because ast-grep `-p` enumeration can't
cover the whole `test.*`/`it.*` surface. Grounding stack: **Perplexity** (architecture) → **context7** (live ast-grep
+ bun docs) → **empirical probe** (14-case corpus).

**Findings:**
- **Perplexity (architecture):** the robust pattern is *runner-collection authoritative + AST tripwire*, and the design
  must **over-count (false-BLOCK), never under-count (false-ALLOW)**. Static analysis inherently can't see
  dynamic/aliased/looped tests → fail-safe by over-count or `needs-human-review`, never silent allow.
- **context7 / bun docs:** `bun test` has **NO collect-only / `--list` / dry-run mode** (only `--only`, `--todo`).
  A runner-collection would also *execute* untrusted proposed edit content. → **static AST is the correct signal for a
  pre-write gate**; the runner-primary idea is out for this use case.
- **context7 / ast-grep docs:** YAML rules support `kind: call_expression` + `has: { field: function, regex: … }`.

**VERIFIED FIX (replaces the 12 enumerated `-p` patterns with ONE rule):**
```yaml
id: tc
language: typescript
rule:
  kind: call_expression
  has:
    field: function
    regex: "^(test|it)\\b"
```
Run via `sg scan --inline-rules <yaml> --stdin --json=compact`; dedup matches by `range.byteOffset.start`.
**Why it counts each test exactly once across any chain/curry:** every node in a test's call-chain
(`test.skip.each([x])(y)`, `test.if(c)(name,fn)`, `test["failing"](…)`) **shares the same start byte** — the root
`test`/`it` token — so byteOffset-dedup collapses inner+outer to 1, while distinct tests keep distinct starts.
**Empirical corpus — 14/14 OK** (ast-grep 0.43.0, run live): `test.failing×2→2` (was **0** = the catastrophe), curried
`test.if`/`skipIf`→1, deep chain `test.skip.each`→1, computed `test["failing"]`→1, `test.each`→1, two-crammed→2,
`describe`→0, commented→0, `expect(test)`→0, `testHelper()`→0, mixed plain+failing+if→3. **Strictly more robust than the
old patterns AND one spawn instead of 12** (perf win). Keeps the no-`@ast-grep/napi`-dep design (still shells to `sg`).

**Residual static limits (inherent — document + fail-safe, don't pretend coverage):** aliased import
(`import {test as t}`, `const t = test`), loop/`forEach`-generated tests, macro/codegen. These can only *under*-count.
Fail-safe: detect a test-import alias / computed-from-variable callee and escalate to `needs-human-review`, OR document
as a residual (the agent editing its own test file rarely re-aliases the `bun:test` import). Decide at implementation.

**Integration delta for the fix:** `tddTestCounter.ts` switches its internal invocation from `sg run -p` (×12) to
`sg scan --inline-rules <yaml> --stdin --json=compact` (×1); the public `countTestDefinitions(code, lang, sgBin?)`
signature is unchanged. RED-first test: `countTestDefinitions("test.failing(a)\ntest.failing(b)", "ts")` must be 2.
