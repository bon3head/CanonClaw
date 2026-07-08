# Solo Model Selection — Design Spec (SPEC ONLY)

**Date:** 2026-07-08 · **Status:** DESIGN APPROVED, implementation DEFERRED (blocked behind the frozen
rotation-guard main task, Tasks 6-9). · **Method:** sequential-thinking → grounded-architecture-validation → brainstorming.
**No code, no config edit, no `facts:stage` in this session.** First production change is gated on completing the
main macro task and explicit operator go.

**Backing docs:** [`PROVIDER-ROUTING-REFERENCE.md`](../../agent-docs/PROVIDER-ROUTING-REFERENCE.md) (OR/NIM/LiteLLM raw-doc encoding) ·
[`LITELLM-VERBATIM-ROTATION-REFERENCE.md`](../../agent-docs/LITELLM-VERBATIM-ROTATION-REFERENCE.md) (pinned source) ·
[`2026-07-07-OPUS-HANDOFF-ROTATION-GUARD.md`](../../agent-docs/2026-07-07-OPUS-HANDOFF-ROTATION-GUARD.md) (guard state).

---

## 1. Problem & intent

Operator friction from the FCC dry-run (15-min single generation, zero rate-limit hits, fallback visibly working):
the LiteLLM **category** groups (`free-coder`, `free-chat`, …) are a *black box* — you ask for a capability class and
the gateway picks whichever of N heterogeneous models is least busy. For most work that's ideal. But for **large,
deliberate tasks** the operator wants to **pick ONE concrete model** and still get key-rotation underneath it —
without giving up the "just works" categories.

**Constraint (operator):** singular-selection pool = **OpenRouter + NIM only** — OR has an always-on free pool and the
most keys; NIM has the best overlap with OR's free list (nemotron 120b super, 550b ultra, …) with a different key shape
(`nvapi-`). Other providers (Groq/Cerebras/SambaNova/Mistral) stay category-only.

**Target taxonomy (operator's words):** `(Nemotron free, NVIDIA-exclusive)`, `(Venice free, OpenRouter-exclusive)`,
`(<model> free, NIM+OpenRouter)`, `<pooled models>`, `<categories>` — all coexisting.

---

## 2. Core insight — why this is config-only (zero gateway code)

A LiteLLM `model_name` is a **group alias**; the deployments under it are what rotation runs over. Today `free-coder`
lists **7 different models × 7 keys**. A **solo group** is the *same primitive* with a homogeneity constraint:

> **solo group = one `model_name` = ONE underlying `model:` × N `api_key:`.** Rotation runs over **keys**, not models.

This is purely **additive config** in `infra/litellm/litellm-config.yaml`. No change to `rotation_guard.py`, no change to
the router, no new service. The category groups list heterogeneous models; solo groups list one model across many keys.

---

## 3. Architecture — the two-axis model

| Axis | Groups | Character | When |
|---|---|---|---|
| **POOLED** (existing, unchanged) | `free-coder`, `free-chat`, `free-util`, `free-any` | heterogeneous, black-box, max resilience | "just code/chat well" |
| **SOLO** (new) | `solo-<model>` | ONE model, keys rotate under it | "use exactly this model for a big task" |

Solo pool = **OpenRouter + NIM only**. Both axes hit the same gateway, same rotation-guard, same routing strategy.

### 3.1 Solo group kinds (3)
1. **NIM-exclusive** — e.g. `solo-nemotron-ultra` → `nvidia_nim/nvidia/nemotron-3-ultra-550b-a55b` × `NIM_KEY_1..2`.
2. **OR-exclusive** — e.g. `solo-venice` → `openrouter/<venice-slug>:free` × `OPENROUTER_KEY_*`.
3. **Dual-provider** — e.g. `solo-nemotron-super` → OR `:free` **and** NIM entries of the **same** model → intra-group
   failover across providers, still one model. This is exactly why the pool is OR+NIM (nemotron overlap).

### 3.2 Naming (DECISION)
Prefix **`solo-`** (approved). Short, visually distinct from `free-*`, reads as "solo model." Front-end selects via
`MODEL=litellm/solo-<x>` (FCC) or `lite claude --model litellm/solo-<x>` (§7).

### 3.3 Key allocation (DECISION)
**Shared keys** (approved) for MVP: solo groups reuse `OPENROUTER_KEY_1..6` / `NIM_KEY_1..2` already in the category
groups. Rotation + cooldown still work; a key's daily free quota is *shared* between its pooled and solo uses (acceptable —
finite keys). **Upgrade path (documented, not built):** reserve a dedicated key subset for solo to isolate quota.
NIM caveat: 1-2 keys → thin rotation; 550b solo is best-effort (acquire `NIM_KEY_2` into rotation — memory says spare exists).

---

## 4. Free-only enforcement — defense in depth (hard invariant #2)

Threat: a solo group accidentally serves a **paid** model → violates "FREE models only" + could bill an OR key with credits.
Layers, each independently meaningful; the design does **not** rely on the uncertain one (L5):

| Layer | Mechanism | Strength |
|---|---|---|
| **L1 structural (OR)** | every solo OR slug carries `:free` (zero-cost variant, no billing path) | primary |
| **L2 structural (NIM)** | `integrate.api.nvidia.com` dev tier free by construction | primary |
| **L3 config linter (NEW)** | deterministic check: every `solo-*` deployment is free-form (`:free` for `openrouter/*`, or `nvidia_nim/*`), **homogeneous** (all deployments share one `model:`), and **absent from `fallbacks:`** | **keystone TDD artifact** |
| **L4 runtime (TS)** | `freeOnlyGuard.isFreeModelId()` recognizes solo ids | existing guard, extend if needed |
| **L5 bonus (OR body)** | `provider.max_price:{prompt:0, completion:0}` rejects nonzero-price endpoints | viable (drop_params passes non-openai params through — [PROVIDER-ROUTING-REFERENCE §1.1](../../agent-docs/PROVIDER-ROUTING-REFERENCE.md)); belt-and-suspenders, not relied on |

L1-L4 are structural/deterministic → the free-only story holds even if L5 is skipped.

---

## 5. Fallback purity (DECISION)

**Pure** (approved): solo groups are **never** entries in `router_settings.fallbacks`. When all of a solo model's keys
are cooled/rate-limited → **honest 429** to the caller ("this model is exhausted"). Dual-provider solos still rotate
OR↔NIM (**same model**, different provider/key) — that resilience lives *inside* the group, not via cross-model fallback.
Rationale (operator): choosing a specific model means "I want exactly this model"; silently substituting another defeats
the point. A suggestion in the 429 body is fine; an automatic different-model swap is not.

---

## 6. Guard orthogonality (keeps this decoupled from the main task)

Solo deployments are just additional deployment ids (sha of model+key). The rotation-guard classifies/blocks/filters them
**identically** — **zero guard code change**. Guard fail-open ("all blocked → serve anyway") still serves the *same* model's
cooled deployment, consistent with §5. Therefore solo selection is a pure **config layer** change and does **not** entangle
with rotation-guard **Tasks 6-9** (callback layer). They can ship independently, in either order.

---

## 7. Front-end (DECISION)

**Primary: `lite claude --model litellm/solo-<x>`** — LiteLLM's first-party CLI runs Claude Code through the proxy
(`ANTHROPIC_BASE_URL`=proxy root, pre-launch key verification, model-pin built in), dropping the third-party FCC
dependency. **Legacy: FCC** (`docs/claw-research/free-claude-code`) documented for its niche — local **UI + built-in
smoke tests** — and to preserve history for future agents. Both recorded ([PROVIDER-ROUTING-REFERENCE §6](../../agent-docs/PROVIDER-ROUTING-REFERENCE.md)).
FCC-retirement is a **separate decision deferred to impl** — FCC works today (proven dry-run); no rush to rip it out.

---

## 8. Risks & mitigations

| # | Risk | Mitigation |
|---|---|---|
| R1 | OR `:free` models heavily rate-limited ("429 under load") → OR-exclusive solos 429 fast | prefer dual-provider solos for endurance; document OR-exclusive solos as best-effort |
| R2 | `drop_params:true` behavior misread → L5 absent | L5 is bonus; L1-L4 structural. drop_params confirmed to pass non-openai params through |
| R3 | shared-key quota competition | accepted for MVP; dedicated-subset upgrade path documented |
| R4 | NIM thin rotation (1-2 keys) | acquire `NIM_KEY_2`; 550b solo = best-effort |
| R5 | discoverability of solo groups | `solo-` prefix + catalog doc |

**No hard blockers.** Everything is config-layer + docs + one linter. Zero gateway/guard code.

---

## 9. TDD / facts lanes (named now, built at impl kickoff — NOT this session)

**Testable surface (real code, red-first):**
1. **Config linter** (L3) over `litellm-config.yaml`: RED = a `solo-*` group that is heterogeneous / has a paid slug /
   appears in `fallbacks:` must fail the linter → GREEN = linter script. Fits CanonClaw's custom-linter pattern
   (`spec:contextlint`, `test-quality:lint`). **This is the keystone deliverable.**
2. **`freeOnlyGuard.isFreeModelId()`** extension (L4): RED = solo ids (`:free`, `nvidia_nim/*`) recognized as free →
   GREEN = extend predicate if the ⬜RES-4 read shows a gap.
3. **Operator-gated e2e** (Task-9-style, needs keys): each seeded solo id returns 200 through the gateway; not CI.

**Facts to stage at impl kickoff (do NOT stage now — premature ahead of the frozen main task):**
- `solo-model-selection-config` — gate = homogeneity+no-fallback linter green + live-probe of seeded ids.
- `free-only-solo-enforcement` — gate = `isFreeModelId` covers solo ids AND config has zero paid slug (linter green).

---

## 10. Open research atoms (⬜ — resolve at impl, per grounded-arch "verify local DNA first")

| ID | Question | Method |
|---|---|---|
| RES-1 | Exact YAML placement for OR `provider` block in `litellm_params` (top-level vs `extra_body`) | read installed litellm OR handler; drop_params already confirms it forwards (PROVIDER-ROUTING-REFERENCE §1.1) |
| RES-2 | Which OR free slugs host nemotron / venice (`:free`)? | live-probe with the free OR key (`GET /v1/models` + one completion) |
| RES-3 | NIM `nvidia/nemotron-3-ultra-550b-a55b` live under `nvidia_nim/`? | probe with `NIM_KEY_1` |
| RES-4 | `freeOnlyGuard.isFreeModelId()` predicate — does it already pass `:free` + `nvidia_nim/`? | read `src/ash-core/inference/freeOnlyGuard.ts` |

---

## 11. Seed set (candidate, ⬜ live-probe before any config lands)

| Solo group (candidate) | Kind | Deployments (candidate) | Status |
|---|---|---|---|
| `solo-nemotron-super` | dual (OR+NIM) | `nvidia_nim/nvidia/nemotron-3-super-120b-a12b` (✅ live) + OR nemotron `:free` (⬜RES-2) | probe OR side |
| `solo-nemotron-ultra` | NIM-exclusive | `nvidia_nim/nvidia/nemotron-3-ultra-550b-a55b` × `NIM_KEY_1..2` | ⬜RES-3 |
| `solo-venice` | OR-exclusive | `openrouter/<venice-slug>:free` × `OPENROUTER_KEY_*` | ⬜RES-2 |

Model-id drift is REAL — the seed table is a **probe list**, not verified config.

---

## 12. Scope boundary (what this session does / does NOT do)

**DOES:** this spec + `PROVIDER-ROUTING-REFERENCE.md` (raw-doc encoding) + resume-state + memory.
**DOES NOT:** edit `litellm-config.yaml`, write the linter, touch `rotation_guard.py`, or `facts:stage`. STOP at the
build boundary (grounded-arch rule). **Next action after this spec = RETURN to the frozen main task (rotation-guard Tasks 6-9).**

---

## 13. Implementation ordering (when unblocked)

1. ⬜RES-1..4 (research, no code).
2. RED linter test → GREEN linter (L3).
3. RED `isFreeModelId` test → GREEN (L4, if RES-4 shows gap).
4. Live-probe seed ids (RES-2/3), prune dead → finalize seed table.
5. Add `solo-*` groups to `litellm-config.yaml` (config edit, linter-guarded).
6. `facts:stage` the two facts; operator e2e (keys inline) → `facts:promote`.
7. Update runbook: `lite claude --model litellm/solo-<x>` primary; FCC legacy.
