# ADR-0008 — Evidence→.facts promotion via a decoupled call-site (supersedes ADR-0007)

- **Status:** **Accepted** (2026-07-04 — ratified via operator-delegated OC-1/OC-2, `RATIFICATION-2026-07-04-ADR-0008.md`; effectivity preconditions D3 `facts:unstage` + D4 `facts:sync` both green in `tests/tier5/phase7-hardening.test.ts`). **Supersedes ADR-0007.**
- **Date:** 2026-06-28
- **Deciders:** Claude Opus 4.8 (re-drafting per the 2026-06-28 ratification) · Justin Poli (ratification pending)
- **Evidence:** [`RATIFICATION-2026-06-28-ADR-0005-0006-0007.md`](RATIFICATION-2026-06-28-ADR-0005-0006-0007.md) objections
  O8/O9/O10/O11/O12 (all T0). Direct reads: `scripts/lib/factsStaging.ts:62-63` (validator forbids `implemented`),
  `scripts/facts-stage.ts:26-64` (CLI accepts `{id,label,command,tags,spec}` + validates), `scripts/ci-promote-facts.ts:111`
  (`execSync(command)` under the `facts-bot[bot]` identity), `package.json` (**`facts:sync` absent** though
  `scripts/facts-promote.ts:93` calls it).

## Context
ADR-0007 proposed an `EvidenceStore` (a middleware policy *under ADR-0005*) exposing a gated `promote()`. The 2026-06-28
ratification (operator-validated at OC-2) found: (a) ADR-0005 is **not buildable** over CanonClaw's current black-box
executor, so the `EvidenceStore` has no home; (b) `promote()` is literally **one spawn of the existing `facts:stage` CLI** —
the store object and the ADR-0005 dependency are *manufactured* (O12); (c) two FATALs in the promotion design itself: the
staged `command` is `execSync`'d in CI under the privileged `facts-bot` identity, so widening *who authors that command* to
model/evidence output is **command-injection / privilege-escalation** (O8); and pollution is **one-directional** — no
`facts:unstage`, `facts:demote` goes the wrong way, `protect-facts.sh` blocks manual cleanup, and the `facts:sync` the reuse
path calls is undefined (O10/O11). The core idea — durable, gated provenance via the sanctioned writer — was validated; the
*shape* was not.

## Decision
Evidence→`.facts` promotion is a **decoupled call-site**, not a middleware abstraction and not dependent on ADR-0005:

1. **No new object, no new writer.** A small, explicit promote step reads a **post-run evidence artifact** (the executor's
   cited evidence) and shells `bun run facts:stage` — the only sanctioned writer. The `EvidenceStore` abstraction is deleted.
2. **Cited evidence is separated from any CI-executed command (closes O8).** A promoted fact's verification `command` is
   **never** model/evidence-authored — it is drawn from a fixed, repo-owned template/allowlist. Model output may populate
   *cited-evidence* fields (`spec`/`note`/`snippet`) but **never** reaches the string `ci-promote-facts.ts` `execSync`'s.
3. **Reversibility precondition (closes O10).** A sanctioned reverse op **`facts:unstage <id>`** must exist so a bad
   promotion is cleanly removable without defeating the `protect-facts` Layer-3 control.
4. **Fix the reuse path (closes O11).** `facts:sync` must be **defined and working** in `package.json` before Accept (it is
   currently called by `facts-promote.ts:93` and silently fails).
5. **Integrity (closes O9).** Fold `promoted_by` (and `spec_sha`/`code_sha`) into the layer-H bundle hash, and add a
   merge-time diff-guard enforcing bot-only `promoted_by` on canonical entries.
6. **Trust boundary unchanged.** `@implemented` + the layer-H bundle hash stay **CI-bot-only** (Tier-5). Lifecycle:
   *model citation → staged fact (`spec`) → CI-ratified hash-anchored fact.* The call-site only ever stages `spec`, which
   removes ADR-0007's `local-promote`→`@implemented` contradiction (O12).

## Consequences
- **Positive:** deletes an abstraction (`EvidenceStore`) and a cross-ADR dependency (ADR-0005); reuses `facts:stage`; closes
  the injection/privesc FATAL and the no-revert FATAL; **smallest ratifiable unit** of the original three.
- **Negative / accepted:** requires two small script additions (`facts:unstage`, `facts:sync`) as **build preconditions** —
  their implementation is build-gated (no source edits in the current docs-only phase).
- **Rejected alternatives:** `EvidenceStore` middleware object (manufactured, O12); promoting model-authored commands
  (injection, O8); auto-promote-everything (ledger pollution).

## Reversibility
Migration cost: none yet (no code). Rollback: an opt-in call-site — removing it leaves `facts:stage` untouched. Exit:
trivial (delete the call-site). Lock-in: none (reuses the existing CLI). Data: a bad stage is reverted via `facts:unstage`
(precondition 3). Recovery: `.facts.staging` is git-tracked behind the `protect-facts` hook.

## Depends on / supersedes
**Supersedes ADR-0007.** Depends on **nothing in ADR-0005** (fully decoupled). Build preconditions: `facts:unstage` +
`facts:sync` (build-gated). Re-enters the ratification pipeline as a `Proposed` candidate (next OC-1).
