## ADDED Requirements

### Requirement: Evidence-carrying health report
`buildHealthReport` SHALL surface, for each preset, the generation-probe `kind` so a consumer can see why a
preset is not live (auth, ratelimited, toolarge, timeout, server, dead), not merely a boolean.

#### Scenario: Not-live preset reports its kind
- **WHEN** a preset is not live because its probe was `ratelimited`
- **THEN** the report's entry for that preset carries `kind: "ratelimited"` alongside `live: false`

### Requirement: Fail-closed recommendation
The health report's `recommendation` SHALL be `null` when no free preset is live; the system SHALL NEVER
substitute a paid preset to keep going.

#### Scenario: Nothing live yields no recommendation
- **WHEN** no preset ranks live
- **THEN** `recommendation` is `null` and `ranked` is empty

### Requirement: Untracked A0 token
The Agent-Zero-calling code (the dispatch and fleet CLIs) SHALL read the Agent Zero `X-API-KEY` from `A0_API_KEY` env or `~/.a0_api_key` at runtime and SHALL NOT
contain a token literal in source or any tracked file.

#### Scenario: No token literal in source
- **WHEN** the health server source and tracked files are scanned for the A0 token literal
- **THEN** no occurrence is found; the token is loaded from `~/.a0_api_key`
