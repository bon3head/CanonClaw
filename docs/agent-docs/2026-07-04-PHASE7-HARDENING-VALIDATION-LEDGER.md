# 2026-07-04 — Phase 7 Facts-Ratification Hardening — Validation Ledger

Grounded-architecture-validation pass. Scope: (a) evidence-block schema mismatch vs upstream `@avcodes/facts`;
(b) ADR-0008 build-precondition shape (facts:unstage, facts:sync, command allowlist — O8/O10/O11) + O9 hash fold.

Verdict key: ✅ confirmed · ❌ refuted · 🔧 needs-build · ⬜ open

## Cluster A — evidence-schema mismatch remediation

| # | Atom (falsifiable claim) | Verdict | Crux | Source (this session) |
|---|---|---|---|---|
| A1 | A newer upstream facts version parses evidence blocks | ❌ REFUTED | v0.7.1 (latest, 2026-06-03) errors: `unknown key 'bundle_hash' in fact mapping (allowed: id, label, command, tags)` — upstream schema is CLOSED (4 keys) | Live run of v0.7.1 linux-amd64 binary against `.facts`; `npm view @avcodes/facts versions` (0.7.1 latest) |
| A2 | Evidence blocks in `.facts` are write-only — no in-repo consumer parses them back | ✅ | Only writers: `scripts/facts-promote.ts`, `scripts/ci-promote-facts.ts`. Sole test reference (`tests/tier5/evil-implementer-acceptance.test.ts:70`) asserts the promote *script source* contains `bundle_hash`, not ledger content | `grep -rln bundle_hash scripts/ tests/` + read of test line 70 |
| A3 | Vendored/forked parser is preferable | ❌ reject | Unnecessary given A2 (sidecar is consumer-safe); lock-in + maintenance; negative-knowledge adjacent | This ledger A1/A2 |
| A4 | Bundle hash survives evidence/fact file separation | ✅ | `computeBundleHash` already covers the fact's identity fields (label, id, command, tags) — binding is content-addressed, not file-position-addressed | `scripts/lib/evidenceBundle.ts:20-34` |

**Cluster A shape:** `.facts` returns to upstream-clean 4-key entries; evidence blocks move to a protected sidecar artifact keyed by fact id; one-time migration via a sanctioned script. This un-breaks `facts:check` (broken since first evidence promotion 2026-06-19) and the PostToolUse/Stop hooks that call it.

## Cluster B — ADR-0008 preconditions

| # | Atom | Verdict | Crux | Source |
|---|---|---|---|---|
| B1 | `facts:unstage` can mirror the existing sanctioned-writer pattern | ✅ 🔧 | `facts-stage.ts` shows the pattern: parse → mutate entries → atomic tmp+rename. Unstage = remove-by-id from `.facts.staging` only (never `.facts`) | `scripts/facts-stage.ts:50-62` |
| B2 | `facts:sync`'s intended job is discoverable in-repo | ✅ (intent) 🔧 (target missing) | Intent = baseline-doc recompute; BUT `scripts/recompute_facts_baselines.ts` referenced by `install_hooks.ts:49` **does not exist** — pre-commit baseline check is also dead. `facts:sync` absent from package.json while `facts-promote.ts:93` + `facts-demote.ts:76` call it | `ls` (ENOENT); `grep -n baseline scripts/*.ts` |
| B3 | Fact commands are narrow enough for a repo-owned template allowlist | ✅ | Exactly 3 families in `.facts` (212 command facts): 180× `bun test <paths>`; 21× `cd stack/ai-hub-manager && .venv/bin/python -m pytest tests/backend/<f>.py -q`; 11× `cd stack/ai-hub-manager/frontend && npx vitest run tests/<f>.spec.js`. Templates → structured `{cwd, argv[]}` → `execFileSync` (no shell) — closes O8 AND complies with negative-knowledge "no shell:true" | `grep command: .facts \| cut -d' ' -f1-2 \| sort \| uniq -c`; `.facts:278,305` samples |
| B4 | `computeBundleHash` omits `promoted_by`/`spec_sha`/`code_sha` (O9 fold required) | ✅ 🔧 | Canonical input = label,id,command,tags,test_file_shas,red/green shas only. Fold requires a `bundle_schema: 2` marker; v1 hashes on already-promoted facts stay valid (no fact removed / no retro-rewrite) | `scripts/lib/evidenceBundle.ts:3-11,20-34` |

## Collateral defects found (not in original scope, evidence-backed)

| Defect | Evidence |
|---|---|
| `facts:check` script path is Windows-only (`bin/facts.exe`) — ENOENT on WSL | `package.json:10` + shell error |
| bun blocked the facts postinstall (no `trustedDependencies`) → stub binary until repaired this session | `node install.js` output; no trustedDependencies in package.json |
| `.facts.staging` EMPTY; no facts exist for TDD Guard cluster / reporter shim despite shipped code | greps tdd-guard/tier5/reporter (empty); staging file read |

## External grounding (recorded)

- **Prior art (perplexity_search, 2026-07-04):** SLSA/in-toto provenance is a *separate signed attestation document* that "associates metadata with an artifact" and is bound to its subject — not embedded inline in the manifest it attests. Spec: slsa.dev/spec/v1.1/provenance; overview: mikael.barbero.tech/blog/post/2023-12-28-slsa-and-in-toto. CanonClaw's evidence sidecar bound by `bundle_hash` over the fact's identity fields is the same pattern (attestation ↔ subject-by-digest).
- **Architecture theory (gentleman-book, Clean Architecture ch. 13–14):** adapters/outer layer must isolate external tools' formats so internal concerns don't leak into them; swapping or upgrading external tech should only touch the adapter. CanonClaw's evidence schema (domain concern) leaking into the upstream `facts` tool's closed file format is a textbook boundary violation; the sidecar restores it. (semantic_search unavailable — no embedding backend; keyword search used. perplexity_ask returned null once; perplexity_search succeeded.)

## Cluster RAT — ADR-0008 ratification pass (2026-07-04, operator-delegated OC-1/OC-2)

Operator instruction (verbatim intent): "Ratify or deny the outstanding ratifications agentically using
/grounded-architecture-validation and then implement when you reach that stage. Be very rigorous." Per
`docs/ADR-RATIFICATION-PROTOCOL.md:383-388`, OC-1 = scope, OC-2 = commitment authorizing code. This instruction
sets scope (ADR-0008, sole outstanding candidate) AND delegates the OC-2 commitment to this pass. **Mechanism
deviation (called out):** the operator specified the grounded-architecture-validation loop, not the five-isolated-
reviewer dispatch used 2026-06-28 — the 06-28 five-lens objection ledger (O8–O12) is carried forward as the
adversarial input ADR-0008 was redrafted against, and every objection was re-verified live today.

| # | Atom (falsifiable claim) | Verdict | Crux | Source (fresh, 2026-07-04) |
|---|---|---|---|---|
| RAT-1 | The four T0 objections ADR-0008 exists to close are still live in source | ✅ | O8: `runCommand` → `execSync(command)`; O9: canonical hash input omits `promoted_by`/`spec_sha`/`code_sha`; O10: package.json facts scripts = check/stage/promote/demote only; O11: `facts:sync` undefined yet called (swallowed warn), `install_hooks.ts:49` baseline check dead | `ci-promote-facts.ts:24,68,111`; `evidenceBundle.ts:20-34`; `package.json:10-13`; `facts-promote.ts:93-95`, `facts-demote.ts:76-78` |
| RAT-2 | ADR-0008 conflicts with the decision ledger or negative knowledge | ❌ refuted | Decoupled from rejected ADR-0005; D2/D3 scripts JOIN the sanctioned `facts:*` family (neg-knowledge rule 5); D5 argv/`execFileSync` satisfies the no-shell doctrine | `NEGATIVE-KNOWLEDGE.md:5,9`; ADR-0008 §Decision |
| RAT-3 | Objection→design mapping is total and minimal | ✅ | D5→O8, D6→O9, D3→O10, D4→O11, D1/D2→A1 toolchain defect; O12 closed by the decoupled shape itself; no design atom without a defect | This ledger clusters A/B; ADR-0008 §Decision 1-6 |
| RAT-4a | GitHub rulesets natively enforce "only App X may modify path Y" (would demote D6 diff-guard) | ✅ nuanced | Rulesets support file-path push restrictions + bypass actors, but NOT a first-class per-path identity rule; official pattern couples path rules with PR + status checks ⇒ **diff-guard stays load-bearing**; native ruleset = optional complement at provisioning | perplexity_ask 2026-07-04: docs.github.com/en/repositories/.../about-rulesets; community discussions #143313, #154899 |
| RAT-4b | Upstream `facts` has released/roadmapped extension-key support post-0.7.1 | ⬜ UNCONFIRMED | perplexity_ask AND perplexity_search returned empty (project too obscure). Non-blocking: A1 refuted LIVE against latest 0.7.1; sidecar is boundary-correct regardless (SLSA prior art) | Empty result sets, 2026-07-04 |
| RAT-5 | Bundle hash survives fact/evidence file separation | ✅ | Content-addressed over identity fields, not file position (re-read of A4 evidence today) | `evidenceBundle.ts:20-34` |
| RAT-6 | `facts:sync` interim scope is decidable from caller contracts | ✅ decided | `install_hooks.ts:49` demands `--check` (non-mutating, exit≠0 on drift) + default recompute mode. Interim: baseline list starts EMPTY; loud "no baselines configured" exit 0; exit≠0 if a configured doc is missing/drifted; never silent | `install_hooks.ts:45-52`; promote/demote callers |

**RAT verdict: ACCEPT ADR-0008** — effective upon build preconditions (D3 `facts:unstage`, D4 `facts:sync`)
landing green, authorized and executed same-session. Keystone record: `docs/decisions/RATIFICATION-2026-07-04-ADR-0008.md`.

## Arbiter verdict (synthesis)

1. **Evidence sidecar — ACCEPT (forced by A1❌ + A2✅, corroborated by SLSA/in-toto prior art).** `.facts` returns to upstream-clean `{id,label,command,tags}` (+ prose facts). Evidence blocks live in a protected, git-tracked sidecar keyed by fact id; `bundle_hash` (content-addressed over fact identity fields) is the binding. One-time migration via a new sanctioned script.
2. **Upstream pin 0.6.0 → 0.7.1 + `trustedDependencies` + cross-platform `facts:check`** (drop the `facts.exe` hardcode; use the package's `bin/facts` shim). Independent of, but bundled with, the sidecar (checker only becomes useful once `.facts` parses).
3. **O8 fix — template allowlist → argv execution.** 3 command families cover 100% of the 212 command facts. Templates map canonical strings to `{cwd, argv[]}` + `execFileSync` (shell eliminated — negative-knowledge compliant). Unknown shape → fail-closed: stays staged, flagged needs-human-review.
4. **O10 — `facts:unstage <id>`** mirroring facts-stage's atomic write pattern; staging-file-only.
5. **O11 — `facts:sync` must be defined and must not silently fail.** Intent (baseline-doc recompute) confirmed; concrete baseline-doc list is an OPERATOR DECISION (target script never existed). Interim contract: defined, loud, non-zero on missing target.
6. **O9 — EvidenceBundle v2**: fold `promoted_by`/`spec_sha`/`code_sha` into the hash with a `bundle_schema: 2` marker; v1 hashes on already-promoted facts remain valid (no retro-rewrite; no fact removed).
