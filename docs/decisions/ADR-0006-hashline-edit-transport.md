# ADR-0006 — Deterministic hashline edit transport (AUGMENT, spike-gated)

- **Status:** Proposed — **GATED on the R-A spike** (cannot be Accepted until the spike clears the 5 failure modes below)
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
