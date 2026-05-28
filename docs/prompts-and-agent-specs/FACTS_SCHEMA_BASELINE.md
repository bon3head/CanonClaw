# TITLE FACTS SCHEMA BASELINE ASH / CanonClaw

## Purpose

CanonClaw's `.facts` file is a large (~61KB, 866-line) deeply structured ontology that doubles as valid Markdown (for human reading) and valid per-section YAML (for machine parsing by the Rust `facts` CLI). It is the canonical, machine-readable ledger for all ASH / CanonClaw project state, invariants, and gaps. The official upstream `facts` format is preserved, but CanonClaw extends the standard lifecycle tags with a richer project-specific taxonomy and uses deeply nested Markdown headings to group constraints by phase, stage, and module.

When the codebase or any other doc disagrees with `.facts`, agents MUST treat `.facts` as authoritative until a human updates it.

## Fact record schema

A single fact in CanonClaw can appear in **two physical shapes**, both of which are first-class:

### Shape A — Command-backed YAML record

```yaml
- label: <human-readable claim>
  id: <optional stable identifier; derived from label if omitted>
  command: <shell command; exit 0 means the claim holds>
  tags: [<tag>, <tag>, ...]
```

Allowed keys (no others): `label` (required), `id` (optional), `command` (optional), `tags` (optional). This matches the upstream facts spec exactly.

### Shape B — Prose record with inline lifecycle suffix

```markdown
- a SandboxRun state is one of: queued, generating_payload, pending_approval, ..., failed @spec
- the health snapshot reports cpu_pct, ram_used_mb, ram_total_mb, load1, threads, and containers @implemented
```

These are bare list items whose lifecycle is carried by an inline `@spec` / `@implemented` / `@draft` suffix. They have no executable command and are verified by manual cross-reference against the code. They live primarily in the Hub Manager `domain`, `environment`, `architecture`, `run lifecycle`, `auth and access`, `payloads and streaming`, and `vue frontend` sections (`.facts` lines ~149–228).

Both shapes are valid, but Shape A is preferred for any claim that can be exercised by `bun test` / `pytest` / a CLI invocation, because it can be verified by `facts check`.

## Lifecycle and tags

### Standard lifecycle

| Tag | Meaning |
|---|---|
| `@draft` | Rough idea; needs refinement and atomization before it can be implemented. |
| `@spec` | Precise and actionable; ready for a TDD cycle to turn it into `@implemented`. |
| `@implemented` | True now, and backed by a test command that returns exit 0 (Shape A) or by verified code that matches the prose (Shape B). |

### Project-specific tags

CanonClaw extends the standard lifecycle with semantic tags that capture security boundaries, test scope, subsystem ownership, and roadmap status:

| Category | Tags | Use |
|---|---|---|
| Security & gates | `gate`, `safety`, `security_failure`, `openclaw`, `injection`, `boundary`, `escalation`, `supply_chain` | Mark security-critical claims and OpenClaw-comparison gates. |
| Testing & stability | `e2e`, `stability`, `memory`, `cognitive_drift`, `edge_case`, `decision_diffusion` | Identify test scope and quality dimensions. |
| Subsystem ownership | `bash-parser`, `approval-gate`, `bridge`, `vault`, `identity`, `audit`, `plugins`, `lifecycle`, `hitl`, `engine`, `websocket`, `error_contract` | Pin a fact to its owning code surface. |
| Roadmap & deferrals | `deferred`, `v2` | Mark known gaps that are intentionally not addressed in the current version. |

### Lifecycle × project-tag interactions

Lifecycle tags and project tags compose. Common compositions found in `.facts` today:

- `[implemented]` — bare, the early ASH-stage facts (Stages 2.6–2.11).
- `[implemented, e2e, lifecycle]` — backend e2e gate that already passes.
- `[implemented, safety, bash-parser]` — Phase 2/3 bash gate facts.
- `[implemented, safety, bridge]` — Phase 4 TS↔Python sidecar facts.
- `[spec]` — bare future work (most ASH Stages 3–9).
- `[spec, e2e, gate]` — categorical-superiority e2e claim that is not yet implemented (8 entries in the `## ash categorical superiority — e2e` section).
- `[spec, e2e, openclaw, deferred, v2]` — adversarial gate intentionally deferred to v2 (12 entries in the same section, listing concrete OpenClaw attack classes).
- `[spec, safety, injection]` — single planned safety primitive (line 451, raw-string quote validator port).
- `[spec, safety, bridge, deferred]` — single deferred orchestrator wiring fact (line 866, post-SUB-F split).
- `[gate, …]` without any lifecycle tag — the 7 adversarial-audit findings in `## e2e_harness_gates` (lines 672–696). These are gap claims, not lifecycle-positioned.

The key interaction rule: when a fact carries `gate` plus a lifecycle tag, the lifecycle tag wins for promotion accounting. When `gate` appears alone (no `spec`/`implemented`), it is best read as an open audit finding.

## Sections / hierarchy

`.facts` uses nested Markdown headings to group claims by major phase, sub-stage, or domain area. The `facts` CLI can address any section via `--section "<section-name>"` boolean expressions. Current top-level groupings include (in file order):

- (untitled prefix) — ASH Stages 2.6–2.11 + CMD-001…006 spec primitives.
- `## domain`, `## environment`, `## hub manager architecture`, `## run lifecycle`, `## auth and access`, `## payloads and streaming`, `## error contracts`, `## vue frontend` — Hub Manager prose facts.
- `## phase 8.1 health router` … `## phase 11 frontend` — backend/frontend implementation gates.
- `## ash stage 1.1 — hardware elasticity` through `## ash stage 9 — modular decomposition` — formal ASH-stage facts.
- `## e2e_harness_gates`, `## e2e_advanced_gates`, `# e2e functionality` — gate clusters.
- `## ash categorical superiority — e2e` — categorical-superiority gate (the AGENTIC_CONTRACT final mandate lives here).
- `# ASH Phase 2 — Bash AST Parser`, `# ASH Phase 3 — AST Lab Ingestion + Mirror Enforcement`, `# ASH Phase 4 — TS↔Python Integration Bridge (v1: POST /v1/approve)` — incremental implementation phases.

A section path like `Antonio Stack — AI Hub Manager > ash stage 2.2 — normalized boundary guard` is a valid `--section` filter.

## Examples

### Example 1 — Implemented core (Shape A)

```yaml
- label: ASH Stage 2.9 — KO Compiler enforces deterministic (S,P,O) extraction using an immutable snake_case ontology to prevent predicate drift.
  id: k0c
  command: bun test tests/ash/ko-compiler/ontology-enforcement.test.ts
  tags: [implemented]
```

`label` is the human-readable claim. `id: k0c` is an explicit stable identifier (used in cross-referencing, e.g. commit messages should write `Resolves Fact ID: k0c`). `command` is the executable verifier — `facts check k0c` runs it and treats exit 0 as proof. `tags: [implemented]` declares lifecycle only; no project tags here. Section path: `(file-prefix) > ASH Stage 2.9`.

### Example 2 — Specified future work (Shape A, multi-tag)

```yaml
- label: e2e: a header-spoofed or forged authority claim is rejected through the full IdentityAnchor + Hub interception path, proving categorical immunity to OpenClaw CVE-2026-44118
  command: bun test tests/ash/e2e/forged_authority.test.ts
  tags: [spec, e2e, gate]
```

`label` is the testable e2e claim. No explicit `id` — the CLI derives one from the label hash. `command` references a test file that does not yet exist (this is what makes it `@spec`, not `@implemented`). `tags: [spec, e2e, gate]` says it is unimplemented, end-to-end scope, and counts toward the categorical-superiority gate enumerated by `AGENTIC_CONTRACT.md`. Section path: `## ash categorical superiority — e2e`.

### Example 3 — Adversarial gate (Shape A, no lifecycle tag)

```yaml
- label: "GATE: resolveNpmInstallSpecsForUpdateChannel must normalize version metadata into deterministic (S, P, O) tuples via the KO Compiler."
  command: bun test tests/ash/memory/ko_metadata_normalization.test.ts
  tags: [gate, memory, cognitive_drift]
```

These 7 `[gate, …]`-only entries in `## e2e_harness_gates` carry no `spec`/`implemented`/`draft` lifecycle. They are best read as **adversarial-audit gap claims**: a thing the harness should do that is documented as expected but is not yet proven. They should eventually be promoted to either `[spec, gate, …]` (if they remain v1 work) or `[implemented, gate, …]` (if proof is in hand).

### Example 4 — Prose record (Shape B, implemented)

```markdown
- the health snapshot reports cpu_pct, ram_used_mb, ram_total_mb, load1, threads, and containers @implemented
```

Bare list item, no `command:`, no `id:`. Lifecycle carried entirely by the trailing `@implemented` suffix. Verified by reading `stack/ai-hub-manager/backend/routers/health.py`. Section path: `## phase 8.1 health router`.

### Example 5 — Prose record (Shape B, spec)

```markdown
- a SandboxRun state is one of: queued, generating_payload, pending_approval, executing_sandbox, done, failed @spec
```

Hub Manager run-lifecycle state machine, captured as prose because the constraint is a definitional statement rather than a runnable test. Section path: `## run lifecycle`. Will be promoted to `@implemented` once the run state machine is fully wired (the Phase 8.5 implementation already covers most of this; partial-credit is a known accounting wrinkle — see PROJECT_ORGANIZATION_CHECKPOINT).
