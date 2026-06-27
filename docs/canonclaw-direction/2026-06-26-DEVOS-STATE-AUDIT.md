# Developer-OS State Audit — what exists, what doesn't, what was overclaimed

**Date:** 2026-06-26 · **Auditor:** Claude Opus 4.8 (independent re-verification, not self-report) ·
**Branch:** `feature/tier5-agent-integration` · **Method:** read every deliverable on disk, re-ran
the baseline suites, traced each of the 7 audit amendments to its actual implementation with
file:line evidence. This supersedes the self-reported verification table in `docs/CONTEXT.md` §
"Solo Dev OS integration — DONE" by independently confirming (or refuting) each claim.

> **Headline.** The Solo Dev OS framework (Phases 1–5 + all 7 critique amendments) is **genuinely
> and correctly implemented. No material overclaims were found.** The one real gap is not in the
> framework — it is that the **free-inference rotation system the framework documents is not live**:
> no `.env`, `litellm` is not installed in this checkout, and only 4 of 7 providers are wired.
> That gap is exactly the next work item and is the subject of two companion docs (see §7).

---

## 1. Verdict at a glance

| Area | Status | Note |
|---|---|---|
| Phase 1 — anti-drift external-memory docs | ✅ DONE | all 7 docs exist + substantive |
| Phase 2 — Biome + commitlint via native hook installer | ✅ DONE | hook ordering correct |
| Phase 3 — KAME routing doc + `.env.example` | ✅ DONE | maps real `litellm-config.yaml` |
| Phase 4 — composed CI gates + Groq adversarial review | ✅ DONE (files) · ⏳ NOT APPLIED (GitHub) | workflows exist; not yet required checks |
| Phase 5 — branch ADR + gh-apply runbook + verification | ✅ DONE | runbook is operator-action-gated |
| 7 critique amendments | ✅ ALL 7 implemented | see §3 |
| No-regression claim | ✅ VERIFIED | 554/1 broad · 197/0 scoped (re-run 2026-06-26) |
| **Free-inference rotation actually running** | ❌ **NOT LIVE** | no `.env`, no `litellm`, 3 providers dormant |
| GitHub-side enforcement (labels/board/secrets/checks) | ⏳ PENDING | requires `gh` auth — `docs/framework/GITHUB-APPLY.md` |

**Bottom line:** the *developer environment* is tight and robust. The *rotation system* is documented
but unproven. "Tight dev env so I can begin making the rotation good" → the first half is true; the
rotation work starts from zero-proven, not from a working baseline.

---

## 2. Deliverables ledger (independently verified)

Every file in the plan's Deliverables Checklist exists on disk. Quality spot-checks below.

| Deliverable | Exists | Verified quality | Evidence |
|---|---|---|---|
| `docs/CONTEXT.md` | ✅ | Phase-0 baseline block present + verbatim; Active Blocker + Known Issues + Dormant-keys note | `docs/CONTEXT.md:10-44, 61-105` |
| `docs/ARCHITECTURE.md` | ✅ | pointer-style + invariant list (consumed by adversarial reviewer) | injected at `adversarial_review.py:34-43` |
| `docs/CHANGELOG-AGENT.md` | ✅ | present | — |
| `docs/SOLO-DEV-OS.md` | ✅ | Sprint Atom loop, hard/soft table, routing tree, **Blocked Atom Protocol** | `docs/SOLO-DEV-OS.md:9-86` |
| `docs/KAME-ROUTING.md` | ✅ | maps tiers→real groups; **explicit KEY NOTE on dormant providers** | `docs/KAME-ROUTING.md:39-72` |
| `docs/STALE-COPIES-REGISTER.md` | ✅ | present | — |
| `docs/decisions/ADR-0001` / `ADR-0002` | ✅ | adoption + branch strategy | `docs/decisions/` |
| `docs/framework/GITHUB-APPLY.md` | ✅ | runbook; **CRITICAL bot-bypass warning present** | `GITHUB-APPLY.md:35-63` |
| `biome.json` | ✅ | **linter scoped `src/**` + override disables linter on `tests/**`** | `biome.json:25-39` |
| `commitlint.config.mjs` | ✅ | present | — |
| `.env.example` | ✅ | key-array template; dormant providers commented out | `.env.example:39-43` |
| `.github/workflows/quality-gate.yml` | ✅ | `pull_request`-only; Biome on changed files; tsc advisory | `quality-gate.yml:5-7, 44-47` |
| `.github/workflows/test-gate.yml` | ✅ | `pull_request`-only; scoped HARD, broad advisory | `test-gate.yml:4-7, 27-36` |
| `.github/workflows/adversarial-review.yml` | ✅ | SHA-pinned, least-priv, **deterministic protected-zone gate** | `adversarial-review.yml:19, 23-46` |
| `.github/scripts/adversarial_review.py` | ✅ | injects repo invariants; codebase-specific drift; fails-soft | `adversarial_review.py:34-70, 146-154` |
| `.github/ISSUE_TEMPLATE/{sprint-atom,bug}.md`, `labels.yml` | ✅ | present | — |
| `scripts/install_hooks.ts` extended | ✅ | **commitlint→hotfix order correct; lint-staged blocking** | `install_hooks.ts:62, 77-78` |

**Untouched invariants (confirmed):** `.facts`, `.facts.staging`, `promote-facts.yml`,
`.claude/hooks/*`, `scripts/eslint-rules/no-trivial-literal-expect.cjs` — none modified across the 5
commits (`git log` shows only `docs/`, `.github/`, `biome.json`, `commitlint.config.mjs`,
`.env.example`, `scripts/install_hooks.ts`, and a 1-line `CLAUDE.md` pointer).

---

## 3. The 7 critique amendments — traced to implementation

| # | Amendment | Status | Evidence |
|---|---|---|---|
| 1 | Biome linter scoped to `src/**`, `tests/tier5` + `tests/scripts` excluded | ✅ | `biome.json:27` (`"includes":["src/**"]`) + `:34-38` override `linter.enabled:false` on `tests/**` |
| 2a | **Deterministic** protected-zone BLOCK (not LLM-trusted) | ✅ | `adversarial-review.yml:26-46` greps changed files for protected paths, requires `[approved-invariant-change]` in PR body, else `exit 1` |
| 2b | Codebase-specific drift def injected into reviewer prompt | ✅ | `adversarial_review.py:34-43` loads `ARCHITECTURE.md`+`AGENTIC_CONTRACT.md`; `:54-65` hard-codes domain-LLM-call + hardcoded-model-id + protected-zone as BLOCK |
| 3 | Phase-0 baseline as verbatim block in `CONTEXT.md` | ✅ | `docs/CONTEXT.md:10-44` (fenced, "sole ground truth") |
| 4 | Gates `pull_request`-only + bot-bypass CRITICAL warning | ✅ | `quality-gate.yml:5-7`, `test-gate.yml:4-7`, `adversarial-review.yml:6-9` all PR-only; warning at `GITHUB-APPLY.md:37-51` |
| 5 | Blocked Atom Protocol + worked example | ✅ | `docs/SOLO-DEV-OS.md:61-71` + `docs/CONTEXT.md:61-65` (TDD-Guard shim as live example) |
| 6 | Routing reservation (Claude Pro = architecture only) | ✅ | `docs/SOLO-DEV-OS.md:35-57` routing tree + `CLAUDE.md` §0.5 advisory routing block |
| 7 | Verification steps 8 (Biome scope) + 9 (promote-facts non-interference) | ✅ | recorded `docs/CONTEXT.md:88-89`; independently re-confirmed here |

**Secret-name consistency check (a thing that *looks* like a bug but isn't):** the Python reads
`GROQ_API_KEY{,_2,_3}` (`adversarial_review.py:76`) while the rest of the stack uses `GROQ_KEY_1..3`.
The workflow bridges them explicitly — `adversarial-review.yml:64-66` maps `secrets.GROQ_KEY_1 →
env GROQ_API_KEY`, etc. — and `GITHUB-APPLY.md:29-33` tells the operator to set `GROQ_KEY_1..3`. So
the naming is internally consistent. ✅ (Worth a one-line comment in the script, but not a defect.)

---

## 4. No-regression — independently re-measured (2026-06-26)

```
$ bun test tests/ash tests/ui            →  554 pass / 1 fail   (18529 expect, 555 tests/114 files)
    (fail) tests/ash/safety/bash-parser/mirror.test.ts  — known, deferred, predates framework work
$ bun test tests/scripts/ tests/tier5/hooks/  →  197 pass / 0 fail   (487 expect, 197 tests/34 files)
```

**Identical to the Phase-0 baseline** recorded at `docs/CONTEXT.md:16-27`. The framework changed
zero test outcomes. The one broad-suite failure is the pre-existing `bash-parser/mirror` test,
correctly logged as Known Issue and gated `continue-on-error` in `test-gate.yml:34-36`.

---

## 5. The real gap — the inference / rotation system is NOT live

This is the part the operator most needs to know before "making the rotation system good." The
docs describe a working LiteLLM rotation port; **the runtime does not exist in this checkout.**

| Check | Result | Implication |
|---|---|---|
| `.env` present? | ❌ **MISSING** | proxy cannot consume any `os.environ/<VAR>` key → cannot boot with real keys here |
| `litellm` on PATH / in `.venv`? | ❌ **not installed** | the boot command in `KAME-ROUTING.md:16-19` will fail as-is |
| Providers wired into `model_list` | `GEMINI`, `OPENROUTER`, `GROQ`, `CEREBRAS` only | `litellm-config.yaml:15-41` |
| Providers with live keys but **dormant** | `SambaNova`, `Mistral`, `NVIDIA NIM` | `keys:check` sees them; not in `model_list` → never routed (`KAME-ROUTING.md:60-72`) |
| Master key material | `/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt` (98 lines) | Windows-side; never committed |
| Rotation ever live-verified in this checkout? | ❌ No evidence | every model-id "✅ verified" note in `litellm-config.yaml` dates to 2026-06-21, not reproduced here |

**Interpretation.** "Keys exist" (`keys:check` green) ≠ "the executor can rotate across them." The
rotation system is **aspirational/unproven** at the level that matters (a running endpoint that
actually rotates 25+ keys across providers under load). This is recorded in memory as
`inference_rotation_not_wired` and is the launch point for the rotation-gateway research (§7).

---

## 6. "DONE WHEN" assessment

The plan's DONE-WHEN = the Deliverables Checklist (Phases 1–5) + Verification Steps 1–9.

- **In-repo framework DONE-WHEN: MET.** All artifacts exist, correct, committed; baseline unchanged;
  amendments all implemented; invariants untouched.
- **Operationally DONE-WHEN: NOT YET.** Two things remain that the framework deliberately deferred:
  1. **GitHub-side application** (`GITHUB-APPLY.md`): labels, Sprint-Atom board, `GROQ_KEY_*` secrets,
     and PR-only required status checks + facts-bot bypass are **authored but not applied** — they
     need `gh auth` (operator action; agent is push/settings-restricted). Until then the CI gates
     are *files*, not *enforced gates*.
  2. **Advisory→hard promotions** (`GITHUB-APPLY.md:74-79`): `tsc` and the broad test suite are
     `continue-on-error` until (a) `@types/bun` + TS6 `baseUrl` cleanup and (b) the `bash-parser/
     mirror` failure are fixed. Both are tracked, neither done.

Neither of these is a framework defect — they are the explicitly-scoped "operator applies it later"
boundary. But they mean the CI half of the dev-OS is **not yet protecting the branch**.

---

## 7. What this audit hands off (companion docs)

Two questions the operator raised are answered in dedicated companion documents produced in the
same session (they require deep source ingestion + research and are kept separate to stay focused):

- **Which free-inference runtime does the plan operate under (OpenCode vs Agent Zero vs Crush)?**
  → `2026-06-26-INFERENCE-RUNTIME-DECISION.md` (pending background ingestion of the OpenCode/Crush
  integration docs + OpenCode docs MCP). Early signal: the *proxy* layer is provider-agnostic
  (LiteLLM), and `CLAUDE.md` §0.5 / SP3 reference an installed `.opencode/bin/opencode` — OpenCode
  is the favored host. Confirmed verdict lands in that doc.
- **How does KAME actually rotate keys, and what's the best port architecture?**
  → `2026-06-26-KAME-ROTATION-EXTRACTION.md` (precise engine extraction) +
  `2026-06-26-KAME-PORT-ARCHITECTURE-OPTIONS.md` (research-grounded gateway options with tradeoffs).

## 8. Remaining tasks / blockers (prioritized)

1. **[rotation, P0]** Stand up a *provably running* rotation endpoint: create `.env` from the master
   keys file, install `litellm` into `.venv`, boot the proxy, and hit each group alias once. Until
   this passes, treat the rotation system as 0%-proven. (This is the "make the rotation good" work.)
2. **[rotation, P0]** Decide the port target (KAME→OpenCode tool vs LiteLLM-native vs other gateway)
   — see the two companion docs; do NOT build until the architecture is chosen.
3. **[CI, P1]** Apply `GITHUB-APPLY.md` (operator + `gh`) so the gates actually enforce.
4. **[blocked, out-of-scope]** TDD-Guard bun-shim WSL2 path resolution — Tier-5 Phase-5 unblocker,
   parked per Blocked Atom Protocol; do NOT rabbit-hole (`docs/CONTEXT.md:61-65`).
5. **[debt, P2]** `bash-parser/mirror.test.ts` failure + standalone-`tsc` cleanup → promote the two
   advisory CI gates to hard.
