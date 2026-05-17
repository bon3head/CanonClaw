# RESUME PRIMER — ASH tier build in progress

**Read this first to resume.** Branch `stage3-hub-manager`.
Working dir: `/var/home/justin/PROJECTS/Misc/LinkedInAntonio`.

## Where we are (2026-05-17)

- **Baseline (Phases 8–11 + e2e): COMPLETE & verified.** Hub Manager
  (`stack/ai-hub-manager/`) — backend 54 pytest, frontend 28 vitest, e2e 17
  pytest, torch absent.
- **ASH tier build: IN PROGRESS** — the `bun`/TypeScript Antonio Sovereign
  Harness. Design: `docs/superpowers/specs/2026-05-17-ash-tier-design.md`.
  Crypto spec review: `docs/ASH_CRYPTO_SPEC_REVIEW.md`.

## ASH build — done so far (42 facts @implemented, all green)

Foundation + stages: 1.1 elasticity, 2.1 identity anchor, 2.2 boundary guard,
2.3 memory flywheel, 2.4 payload binding, 2.5 OOB HITL, 2.6 watchdog,
2.7 isolation, 2.8 claims. `bun test tests/ash` → all pass.

## ASH build — remaining

Stages 2.9 KO compiler · 2.10 DWM hashing · 2.11 soft-landing · 2.12 state
integrity · 3 repo obscuration · 4 isolation protocols · 5 vaults · 6 audit ·
7 swarm · 8 UI · 9 modular · `## e2e_harness_gates` (7 bun facts) · then the
**final gate**: `## ash categorical superiority — e2e` (8 facts) — the e2e
mandate, must be fully green before declaring superiority over OpenClaw.

## The build rhythm (per stage — Agentic Contract)

1. `src/ash-core/<area>/` modules; tests `tests/ash/<area>/<name>.test.ts`.
2. Path alias `@ash/*` → `src/ash-core/*` (tsconfig). Runtime: bun, zero deps,
   `node:crypto` only. Each file < 1500 lines (§9 modular limit).
3. TDD: write tests → `bun test tests/ash/<area>` RED → implement → GREEN.
4. Promote: `facts edit <ids> --remove-tag spec --add-tag implemented`
   (`facts list | grep 'stage X —'` for IDs). Verify with `facts check`.
5. Infra-bound facts (Docker, keychain, mount ns) → test at the policy/config
   boundary via an injected effect interface (DI). Never a stub.

## Key facts ledger state

`.facts` = 234 facts. ASH `@spec` facts run `bun test tests/ash/...`. Crypto
evolution facts added: `ik1` (Ed25519 JWS nested token), `s3v` (CVE-2026-44118),
`wej` (HMAC length-prefixed binding). E2e mandate section `## ash categorical
superiority — e2e` (yem yz9 8zq jf7 49h gqb h8g w6q) — the final completion gate
(also appended to `AGENTIC_CONTRACT.md`).

## Hard rules / contract

- **TDD** RED-first. **`facts check`** is the oracle; never remove a fact.
- ASH must categorically beat OpenClaw — facts encode CVE mitigations.
- **e2e is the final mandate** — `## ash categorical superiority — e2e` green.
- **User commits in batches** — stage files, NEVER run `git commit`.
- After a stage: `Continue Work: PASS - <stage> complete.`

## NotebookLM

`cross_notebook_query` by ID. Notebook Alpha `2b85de97-...` (OpenClaw Research,
300 src), Beta `e0ff9194-...` (121 src). Cookies `docs/AGENTcookiesFILE.txt`
expire ~20min — re-auth `nlm login --manual --file docs/AGENTcookiesFILE.txt`
then MCP `refresh_auth`.

## Key pointers

- `docs/MASTER_SPEC.md` — ASH blueprint (§1.1–§9). `AGENTIC_CONTRACT.md` — loop.
- `.facts` — executable oracle. Memory `project_hub_manager.md` — current state.
