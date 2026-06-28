# ADR-0007 — Evidence→.facts promotion bridge

- **Status:** ⤳ **Superseded by [ADR-0008](ADR-0008-evidence-facts-promotion-callsite.md)** at OC-2 2026-06-28. The core
  idea (gated promotion via `facts:stage`) was **validated**, but as written it carried two T0 FATALs (model-authored
  command → CI `execSync` privesc; no revert path). Re-drafted as a decoupled call-site with the required controls. See
  [`RATIFICATION-2026-06-28-ADR-0005-0006-0007.md`](RATIFICATION-2026-06-28-ADR-0005-0006-0007.md).
- **Date:** 2026-06-27
- **Deciders:** Claude Opus 4.8 (proposing) · Justin Poli (ratification pending)
- **Evidence:** `…-LITTLE-CODER-EXTRACTION-LEDGER.md` §6, §9, §13.2(5) — SA-3 code-grounded: `evidence/index.ts:8-11,19`
  (per-session store), `factsStaging.ts:62-64` (staging validator forbids `implemented`), `evidenceBundle.ts` (layer-H
  bundle hash, CI-bot-only). CLAUDE.md §8A / §13 (only `facts:stage/promote/demote` may write the ledger).

## Context
little-coder's per-session **evidence** store (key→value working memory the model writes via `evidence_add`) **dies at
session end**. CanonClaw's moat is the opposite: durable, attributable, cryptographically-anchored provenance (`.facts` +
factsheet + layer-H). SA-3 confirmed, code-grounded, that an `EvidenceEntry{source,note,snippet}` maps cleanly onto a
`StagedFact{spec,label,command,tags}`, and that the **sanctioned `facts:stage` path already exists** with a validator that
refuses `@implemented`. So the bridge is buildable without inventing any new ledger writer.

## Decision
The middleware **EvidenceStore** (ADR-0005 hooks H1/H4) exposes a **gated `promote(id, {command, specRef, tags})`** that
routes **only** through `bun run facts:stage` — never a raw append, never directly writing `.facts`, never `@implemented`.
Lineage becomes: **model citation → staged fact (`promoted_by: local-promote`) → CI-ratified hash-anchored fact
(`promoted_by: facts-bot[bot]`)**. Promotion is explicit/gated (not automatic) to protect ledger hygiene; `@implemented` +
the layer-H bundle hash stay **CI-bot-only** (the Tier-5 trust boundary, unchanged).

## Consequences
- **Positive:** working memory becomes durable attributable lineage — the moat little-coder structurally cannot replicate;
  reuses the existing `facts:stage` machinery (no new writer, no new trust path); composes with Tier-5 / layer-H.
- **Negative / accepted:** promotion must be deliberately gated (auto-promoting everything would pollute the ledger) — an
  explicit policy, not a default.
- **Rejected alternatives:** (a) **ephemeral evidence** (little-coder's model) — loses the moat; (b) **auto-promote all** —
  ledger pollution; (c) **direct `.facts` write** — violates CLAUDE.md §8A and the protect-facts hook.

## Depends on / reuses
Depends on **ADR-0005** (EvidenceStore is a middleware policy). Reuses `scripts` `facts:stage` + `factsStaging.ts`
(validator) + the Phase-7 CI ratification path. No new ledger-writer is introduced.

## Amendments
- **2026-06-28 — Ratification review (DENY as written; core idea survives).** The core — gated promotion through
  `facts:stage`, whose validator really does forbid `@implemented` (`factsStaging.ts:62-63`, T0-confirmed) — is the most
  defensible of the three. But as written it has two T0 FATALs: **(O8)** the staged `command` is later `execSync`'d in CI
  under the privileged `facts-bot[bot]` identity (`ci-promote-facts.ts:111`); widening *who authors that command* to
  model/evidence output = **command-injection / privesc into CI**. **(O10)** pollution is one-directional — no
  `facts:unstage`, `facts:demote` goes the wrong way, `protect-facts.sh` blocks manual cleanup ⇒ **pollute-easy,
  clean-up-impossible.** Plus **(O11)** `facts:sync` (called by `facts-promote.ts:93`) is **undefined in package.json** —
  the reuse path is already broken; **(O9)** `promoted_by` is excluded from the layer-H bundle hash ⇒ forgeable; **(O12)**
  the `EvidenceStore` abstraction + the ADR-0005 dependency are deletable (promote() = one `facts:stage` spawn), and the
  ADR's `promoted_by: local-promote` lineage points at `facts-promote.ts`, which writes `@implemented` directly —
  contradicting "never @implemented." **Required controls** to ratify: separate cited-evidence from any CI-executed
  command (or never `execSync` a promoted command); add `facts:unstage`; fix/define `facts:sync`; hash `promoted_by` + add
  a merge diff-guard; collapse `EvidenceStore` → a decoupled call-site. See the ratification record.
