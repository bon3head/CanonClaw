# RATIFICATION 2026-07-04 — ADR-0008 (Evidence→.facts promotion via decoupled call-site)

- **Run by:** Claude Fable 5 (orchestrator) · **Operator:** Justin Poli · **Protocol:** operator-directed
  `grounded-architecture-validation` pass standing in for the reviewer dispatch of
  [`docs/ADR-RATIFICATION-PROTOCOL.md`](../ADR-RATIFICATION-PROTOCOL.md) (deviation §Mechanism below).
- **Scope (OC-1):** ADR-0008 — the sole `Proposed` candidate — together with its build plan,
  [`2026-07-04-phase7-facts-ratification-hardening-spec.md`](../superpowers/specs/2026-07-04-phase7-facts-ratification-hardening-spec.md)
  (D1–D6), and the D4 `facts:sync` interim-scope sub-decision.
- **Commitment (OC-2):** delegated by explicit operator instruction this session: *"Ratify or deny the
  outstanding ratifications agentically using /grounded-architecture-validation and then implement when you
  reach that stage. Be very rigorous."* Per protocol (`ADR-RATIFICATION-PROTOCOL.md:383-388`) OC-2 is the
  commitment boundary authorizing code — that authorization is the second clause of the instruction.
- **Evidence base:** [`2026-07-04-PHASE7-HARDENING-VALIDATION-LEDGER.md`](../agent-docs/2026-07-04-PHASE7-HARDENING-VALIDATION-LEDGER.md)
  — clusters A (schema mismatch), B (preconditions), RAT (this ratification), external grounding section.

> **Headline. ADR-0008 is ACCEPTED.** Every load-bearing claim was re-verified against source *today* (not
> taken from the 2026-06-28 prose), the design closes all five carried-forward T0 objections (O8–O12) with no
> unaddressed remainder, external grounding confirmed the one assumption that could have been outdated (D6
> diff-guard remains load-bearing — GitHub rulesets offer no first-class per-path App-identity rule), and the
> ADR's own build preconditions (`facts:unstage`, `facts:sync`) are implemented to green in the same session
> under the delegated OC-2. Acceptance is **effective at the moment those preconditions are verified green**;
> the ADR status line records that timestamp.

## Mechanism (deviation from the 2026-06-28 five-reviewer dispatch — called out, not papered over)

The 2026-06-28 cycle ran five isolated reviewers because ADR-0005/0006/0007 were *first-pass* candidates whose
premises had never been adversarially read. ADR-0008 is different in kind: it is the **redraft produced by that
cycle's objection ledger** — its content *is* the five-lens adversarial output (O8–O12), each objection
operator-validated at the 06-28 OC-2. The operator directed this pass through `grounded-architecture-validation`
instead. Rigor was preserved by (a) re-verifying every objection live in source (RAT-1), (b) checking
decision-ledger and negative-knowledge consistency (RAT-2), (c) proving the objection→design mapping total
(RAT-3), and (d) external grounding on the two atoms exposed to world drift (RAT-4a/4b, one CONFIRMED-nuanced,
one UNCONFIRMED and non-blocking, fail-closed recorded).

## Verdict detail

| Decision item | Verdict | Basis (ledger atom) |
|---|---|---|
| ADR-0008 core (decoupled call-site; no EvidenceStore; no ADR-0005 dependency) | **ACCEPT** | RAT-2, RAT-3 (closes O12) |
| §2 command separation → D5 template allowlist `{cwd, argv[]}` + `execFileSync` | **ACCEPT** | B3, RAT-1 (O8 live), neg-knowledge no-shell |
| §3 `facts:unstage` precondition → D3 | **ACCEPT — build precondition** | B1, RAT-1 (O10 live) |
| §4 `facts:sync` precondition → D4 | **ACCEPT — build precondition; interim scope decided** | B2, RAT-6 |
| §5 identity-fold + diff-guard → D6 | **ACCEPT — diff-guard confirmed load-bearing** | B4, RAT-4a |
| D1 toolchain repair (pin 0.7.1, trustedDependencies, cross-platform `facts:check`) | **ACCEPT** | A1, collateral defects |
| D2 evidence sidecar `.facts.evidence` + sanctioned migration | **ACCEPT** | A1❌/A2✅/A4✅, SLSA/in-toto prior art |

### D4 interim scope (operator decision, delegated)
`scripts/recompute_facts_baselines.ts` ships with an **empty configured baseline list**: default mode prints an
explicit `no baselines configured — nothing to recompute` and exits 0; `--check` mode is non-mutating and exits
non-zero on drift **or** on a configured-but-missing doc; never silent. Populating the baseline-doc list remains
open to the operator; the contract (`install_hooks.ts:49` `--check`, promote/demote default calls) is now honored
either way.

### RAT-4a consequence for provisioning (note for `docs/specs/PROVISIONING.md`)
A repository ruleset with a *restrict file paths* push rule on `.facts` / `.facts.staging` / `.facts.evidence`
with the `facts-bot` App as sole bypass actor is a worthwhile **complement** — but it is not a substitute for the
merge-time diff-guard (no first-class per-path identity rule exists; PR-merge paths need the CI check). Live
provisioning remains a human-only checkpoint.

## Unconfirmed (fail-closed, carried openly)
- RAT-4b: upstream `facts` extension-key roadmap — no web results (2× empty). Re-check opportunistically; a
  future open schema would permit optional convergence, never forced migration (v1 evidence stays valid).

## Effectivity log
- Preconditions verified green: *recorded by the implementer in this file upon completion — see ADR-0008 status line.*
- **2026-07-04 (same session, post-compact window): BOTH preconditions green — acceptance is LIVE.**
  D4 `facts:sync` (4 tests) and D3 `facts:unstage` (4 tests: existence / atomic-remove+audit-echo /
  absent-id fail-closed / promoted-id refusal → demote) in `tests/tier5/phase7-hardening.test.ts` (21/21).
  Collateral D1b landed the same window: the sanctioned migration moved 25 evidence blocks to
  `.facts.evidence` and the upstream 0.7.1 binary parses the canonical ledger again (two additional
  upstream-parser incompatibilities found and fixed red-first: folded multi-line labels read as unknown
  keys; block-style tag sequences silently dropped). ADR-0008 status line flipped Proposed → Accepted.
