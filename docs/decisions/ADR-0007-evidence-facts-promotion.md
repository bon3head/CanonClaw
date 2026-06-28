# ADR-0007 — Evidence→.facts promotion bridge

- **Status:** Proposed (operator-gated for code; the sanctioned path it relies on already exists)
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
