# Walkthrough: FABLE-5-MASTER-PROMPT v3.0

The Fable 5 orchestrator prompt has been completely rewritten and fundamentally upgraded to a version 3.0 specification. The changes directly apply official Anthropic prompting best practices and align seamlessly with your operational files.

## What Was Changed
- **XML Structure**: The entire document is now wrapped in clear, semantic XML tags (`<system_identity>`, `<execution_rules>`, `<validation_workflow>`, etc.). Fable 5 utilizes this structure heavily to differentiate context, rules, and actionable goals, dramatically improving instruction adherence over raw Markdown headings.
- **Goal-Oriented Instructions**: The instructions have shifted from procedural steps to end-state goals. Fable 5 is now directed to leverage its native MCP tools (like `sequentialthinking`) and sub-agent delegation to achieve these goals autonomously.
- **Memory & Scaffolding**: Explicit instructions for surviving `/compact` compaction events have been added, specifically writing to durable markdown ledgers and recognizing the `SessionStart` hook re-firing behaviors.
- **Accurate Hook Schema**: Section 8 (Hook Infrastructure) now outlines the correct schema (3-level nesting) and explicit JSON decision protocols (e.g. `{"permissionDecision": "deny"}`) for tool blocks.
- **Operational Files Weaved Directly In**: Rather than just pointing to other documents, critical knowledge from external files has been injected directly into the prompt:
  - **AGENTIC_CONTRACT.md**: The "Categorical-Superiority E2E Gate" and phase-gating requirements are now hardcoded into the `<execution_rules>`.
  - **PHASE5_RESUME_PROMPT.md**: The immediate blocker (`bun:test` reporter shim build) is now the primary task (`<task_priority_1>`), clearly instructing Fable 5 to tackle it before any CI automation.
  - **SESSION_RESUME_PRIMER.md**: The live environment tasks (LiteLLM proxy boot, OpenCode CLI smoke test) are formalized as `<task_priority_3>`.
  - **grounded-architecture-validation**: The core pattern (local recon -> external grounding -> arbiter synthesis) is baked directly into the `<validation_workflow>`.

## Result
`FABLE-5-MASTER-PROMPT.md` is now a fully-realized scaffolding prompt that treats Fable 5 like a true orchestrator, setting rigid constraints but giving it the freedom and clarity to execute.
