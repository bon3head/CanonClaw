## ADDED Requirements

### Requirement: Preset-aware dispatch
`runDispatch` and `runFleet` SHALL route a job to a chosen preset by passing the preset's `projectName` as
the Agent Zero `project_name` on the first message, without changing the existing dispatch function
signatures.

#### Scenario: Job routes to the chosen preset's A0 project
- **WHEN** a dispatch task carries a `projectName`
- **THEN** the built A0 request body sets `project_name` to that value on the first message and the call
  targets that preset's pinned model pool

#### Scenario: No signature break
- **WHEN** a dispatch task omits a preset
- **THEN** existing callers continue to work unchanged (the `projectName` field is additive/optional)

### Requirement: Gated fleet dispatch
Every A0-implemented diff — both single dispatch AND fleet jobs spread across preset pools — SHALL pass the
same real host gate (chown the A0-written project files, then `bun test`); the fleet path SHALL NOT use a
stubbed always-`ok` gate.

#### Scenario: Fleet jobs run the real gate
- **WHEN** the fleet CLI dispatches a job to a preset
- **THEN** its `runGate` invokes the shared `runHostGate` (chown + `bun test`), not an always-`ok` stub

#### Scenario: Gate is fail-closed
- **WHEN** the post-implementation `bun test` exits non-zero
- **THEN** the gate returns `{ ok: false }` with the captured output and the diff is not accepted
