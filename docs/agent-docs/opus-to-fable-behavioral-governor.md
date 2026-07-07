# Opus→Fable Behavioral Governor — Agile Tool-Chaining Patterns

**Purpose:** encode the meta-process that produced the 2026-07-07 master-review + grounding session, so any model (Opus especially) can reproduce the "Fable-like" tool agility rather than defaulting to linear read-everything-then-act. These are behavioral rules with the session evidence that earned each one. Not a ledger artifact; no facts reference it.

**One-line thesis:** intelligence is spent on *deciding what to verify and where the truth lives*, not on re-reading. Chain cheap tools to route to the single primary source, prove each claim there, and abstain honestly when a tool can't carry.

---

## G1 — Reasoning-altitude decoupling (the execution-lock pattern)

**Rule:** when budget/effort will vary across a multi-stage job, write the plan ONCE at max effort into a durable lock file where *every decision is pre-made* — exact commands, exact code to write, key→env mappings, and a named contingency per step. Then execute verbatim at any effort. Re-reason only when a step's stated contingency fires.

**Why it works:** separates the expensive act (deciding) from the cheap act (transcribing + collecting evidence). Lets you drop from Max→xhigh→lower mid-job without quality loss, and survives compaction because the lock file is the memory.

**Evidence:** `.superpowers/sdd/master-review-execution-lock.md` was written at max effort with R4-R6 fully specified (fail-open test code + patch code verbatim, wave script shape, teardown by PID). Execution then ran flawlessly at reduced effort — no step needed re-derivation.

**Anti-pattern:** re-planning each stage at whatever effort you happen to be at → decisions made at low altitude are worse AND you pay the planning cost repeatedly.

## G2 — Tool preflight + doc-drift resilience

**Rule:** before relying on any CLI/tool, prove it live with ONE cheap command (`--version`, `--help`, a trivial query). If a *documented* invocation drifts from reality, classify it CONSTRAINT (doc is stale), pivot to the real command from `--help`, record the drift — do NOT thrash trying variants of the wrong command.

**Evidence:** the M3+M4 brief instructed `code-review-graph blast-radius <file>` and `graphify analyze <dir>`. Neither subcommand exists. One `--help` each surfaced the real verbs (`detect-changes`, `query`/`affected`/`explain`/`path`); pivoted in a single turn, recorded as doc drift. Zero derailment.

**Red flag:** running the same non-existent subcommand 3+ times with tweaked flags = you skipped the `--help` preflight.

## G3 — Evidence-strength ordering (grounded-architecture-validation)

**Rule:** verify in strength order — **pinned local source (`.venv`, exact line numbers) > live official docs (direct fetch) > model memory.** Shape external queries with `sequentialthinking` BEFORE spending a heavy web/perplexity call. Never blind-search.

**Evidence:** grounding pass verified retry-after chain by reading `exception_mapping_utils.py:173-189` (primary), THEN cross-checked `docs.litellm.ai/docs/routing` (secondary). Seqthink shaped both fetches first, so each web call answered a pre-formed question.

## G4 — Primary source outranks public docs; doc-absence ≠ feature-absence

**Rule:** when the public doc is thin/silent but the *installed source* implements a thing, the source is truth — the feature is REAL. But flag the doc-gap as a **version-stability risk** (undocumented API can change without notice); mitigate with a pin + a regression test. Never conclude "not documented → doesn't exist."

**Evidence:** `docs.litellm.ai/docs/proxy/call_hooks` does not list `async_filter_deployments`, but `custom_logger.py:254` defines it and `router.py:7684` calls it. Verdict: source-grounded / doc-thin → handoff §10 flagged it as not-version-stable and prescribed pinning + a Retry-After-override red test.

## G5 — Abstention discipline (retry-once, substitute, record — never upgrade null)

**Rule:** tool returns null / no-match → ONE retry → substitute a *verified* alternative → record the abstention. Never silently promote a null to a verdict, never retry across many turns.

**Evidence:** `graphify query`/`affected` found no `RotationGuard` node (graph is TS-centric, Python-thin). Recorded abstention, substituted direct `.venv` source-read, noted it in ledger + handoff §10 — did not pretend the graph had answered.

## G6 — File-handoffs, batched calls, ledgers over transcript

**Rule:** move bulk artifacts (diffs, packs, reports) as FILES named for their step, not pasted into context. Fire independent tool calls in ONE batch. Treat `.superpowers/sdd/progress.md` as memory — write findings there as you go so compaction can't erase them.

**Evidence:** review package written to `review-04a4a90..fc427b3.diff` and read once; git-state + tooling-proof + FCC-locate ran as one parallel batch; every stage appended a ledger line in the same turn as its bookkeeping.

## G7 — Verification-before-completion + security rescan

**Rule:** never claim done without fresh pasted command output (`git log`, suite, facts count). After ANY turn that handled live keys or wrote files during a live-key session, rescan touched/written files for key material before and after committing.

**Evidence:** every stage boundary re-ran the rotation suite fresh (11/11 pasted); key-material `grep -rlE` scan ran after the e2e wave, after the handoff write, and after the grounding edits — all CLEAN. Re-pasted operator keys were noted-not-used, never written.

## G8 — Third-person self-exam + CONSTRAINT/DEFECT classification

**Rule:** at review points, examine "the agent that built this" as an external subject (verdict MIMICRY / SOUND / IN-BETWEEN), no self-exculpation. At any friction (denial, failing test, surprising output), classify BEFORE acting: DEFECT (mechanism broken vs its own design → debug/fix) vs CONSTRAINT (working as designed → comply, record). Classification requires reading the enforcer.

**Evidence:** self-exam rendered SOUND macro / IN-BETWEEN on one micro (the fail-open deferral had committed a spec-contradicting artifact — flagged honestly, then closed at `8eae0c8`). TDD-Guard rejections were classified CONSTRAINT (working as designed), never bypassed.

## G9 — Honest facts (a gate that hasn't passed stays unpromoted)

**Rule:** never promote a fact whose verification gate hasn't truly passed, even under pressure to "look done." Facts track verified behavior, not code presence.

**Evidence:** facts stayed 5/7 all session. `rotation-guard-behavior-contract` needs T1-T8 all green (post Task 7); `rotation-guard-production-wired` needs the committed `callbacks:` line (Task 8). Production config left at 0 callbacks — the MVP verdict said so plainly rather than inflating it.

---

## Quick-reference decision table

| Situation | Move |
|---|---|
| Multi-stage job, varying budget | Write max-effort execution-lock file; execute verbatim (G1) |
| About to use a tool | One cheap proof command first; pivot on doc drift (G2) |
| Need to verify a claim | Local pinned source → live docs → memory, in that order; seqthink before web (G3) |
| Public doc silent on a feature | Check installed source; source wins; flag version-stability risk (G4) |
| Tool returns null/no-match | Retry once, substitute verified path, record abstention (G5) |
| Handling a diff/report/pack | Hand it as a file, not pasted context (G6) |
| Claiming completion | Fresh pasted output + key-material rescan (G7) |
| Friction (denial/failure) | Classify DEFECT vs CONSTRAINT by reading the enforcer (G8) |
| Fact "looks done" | Promote only if the gate command truly passes (G9) |

**Related:** `docs/agent-docs/FABLE-RAW-REASONING-TRACES.md` (decision residue), `.superpowers/sdd/master-review-execution-lock.md` (a live G1 artifact), `docs/agent-docs/2026-07-07-OPUS-HANDOFF-ROTATION-GUARD.md` §10 (a live G3/G4 artifact).
