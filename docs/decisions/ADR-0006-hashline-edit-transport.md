# ADR-0006 — Deterministic hashline edit transport (AUGMENT, spike-gated)

- **Status:** ❌ **Rejected (as written)** at OC-2 2026-06-28 (operator-validated) — inherits ADR-0005's FATAL (lives
  behind the unbuildable H3); token math regresses at 32k; zero local-Qwen evidence. **Folded into the future owned-runtime
  (SP4) ADR**; blocked on an owned editor + R-A/R-1 on a local Qwen. See
  [`RATIFICATION-2026-06-28-ADR-0005-0006-0007.md`](RATIFICATION-2026-06-28-ADR-0005-0006-0007.md).
- **Date:** 2026-06-27
- **Deciders:** Claude Opus 4.8 (proposing) · Justin Poli (ratification pending)
- **Evidence:** The Harness Problem (`blog.can.ac/2026/02/12/the-harness-problem`, WebFetch 2026-06-27) + reference impl
  `github.com/can1357/oh-my-pi` (`packages/react-edit-benchmark`); independent corroboration Self-Edit (ACL2023) /
  QiMeng-PRepair (minimal-edit precision). Ledger `…-LITTLE-CODER-EXTRACTION-LEDGER.md` §1 Q2, §13.1 (SA-1).

## Context
Exact-string `str_replace` editing fails for small/mid models: they cannot reliably reproduce the surrounding text a patch
must match, so edits fail to apply. **Hashline** reframes editing as **optimistic concurrency control**: each readable line
is tagged `<line>:<hash>|<content>` (2–3 char content hash); the model edits by *referencing tags* ("replace `2:f1`",
"range `1:a3`→`3:0e`", "insert after `3:0e`") and never reproduces text; if the file changed since last read, hashes
mismatch and the edit is **rejected before corruption**. Reported gains: Grok Code Fast 1 6.7%→68.3%, ~20% median output-
token reduction. **Failure modes are undocumented** by the source. little-coder does NOT ship this — it is an EXTEND target.

## Decision
Add hashline as an **opt-in edit transport behind a per-adapter flag**, with guarded `str_replace` remaining the
**default/fallback**. Promote hashline to default **only after the R-A spike** passes on CanonClaw's own corpus. The
read-before-edit guard (ADR-0005 H3) is a precondition; on hash mismatch the edit fails closed.

**R-A spike must clear, before Accept:** (1) truncated-hash **collisions**; (2) **line-drift** across multi-edit batches;
(3) **multi-file** tag namespacing; (4) **tag-token overhead** vs. the claimed ~20% saving *on small-context (32k)
executors*; (5) **precedence** between hash-mismatch reject and the read-before-edit guard.

## Consequences
- **Positive:** large reliability + token win where it holds (Q2); per-edit content hashes are cheap **tamper-evidence**
  that composes with the factsheet (provenance bonus); reversible (a flag).
- **Negative / accepted:** a second edit path to maintain until/unless hashline becomes default; spike effort up front.
- **Rejected alternatives:** (a) **replace `str_replace` wholesale** — premature given undocumented failure modes;
  (b) **diff/patch apply** — brittle for small models (the very problem hashline solves).

## Depends on / gate
Depends on **ADR-0005** (edits run through the middleware's H3 guards). **Gate: R-A spike** (needs a local model + the
oh-my-pi benchmark → EXTERNAL/RESEARCH_DEPENDENCY in EXECUTION-FRONTIER.md). Status stays Proposed until the spike + R-1
baseline justify it on CanonClaw's models.

## Amendments
- **2026-06-28 — Ratification review (DENY/CONDITIONAL, blocked).** (1) Inherits ADR-0005's FATAL: it "lives behind H3,"
  but H3 fires inside the external executor and is not buildable on the current substrate. (2) **Performance (O5):** the
  `<line>:<hash>\|` tag is an *input* cost on every line read; the claimed ~20% is an *output* saving — on read-heavy
  coding at 32k the **net token budget regresses** and read-inflation eats the scarce context window. The R-A spike must be
  redefined to measure **net input+output tokens + 32k window occupancy + pass-rate on a local Qwen**, not only the 5
  modes. (3) **Evidence (O6):** every reliability number is frontier/cloud T1; zero local-target evidence ⇒ **R-1 must gate
  Accept, not trail it.** (4) **Ops (O7):** the per-adapter flag does not exist; a mid-session flip corrupts in-flight
  edits (no session-immutability); no drift alarm for tag-grammar rot. See the ratification record.
