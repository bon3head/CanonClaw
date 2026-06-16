# How to Use Facts in CanonClaw

This document is the operational contract for how AI agents (and human operators) must interact with the CanonClaw `.facts` file.

It synthesizes the official `facts` CLI best practices with the highly specific, scale-tested realities of the CanonClaw / Antonio Sovereign Harness (ASH) repository.

## 1. The Real State of CanonClaw Facts

CanonClaw does not use a trivial, flat fact sheet. Its `.facts` file is a large (~61KB), deeply structured ontology that serves as the immutable ledger for ASH’s design, invariants, and gaps.

### Environment & Tooling

**CLI:** The `facts` CLI is written in Rust and installed globally via Cargo.
Confirm with:
```powershell
facts --version
```
*(Example: `facts 0.6.0`)*

**Wrapper:** You must use the helper script located at:
`tools\facts-env.bat`

Content:
```bat
@echo off
set "PATH=%USERPROFILE%\.cargo\bin;%PATH%"
cd /d "C:\PROJECTS\Loom-Dev\CanonClaw"
facts.exe %*
```
This guarantees `facts` runs from `C:\PROJECTS\Loom-Dev\CanonClaw` and sees the project’s `.facts` file without modifying any project files.

### The Tagging Taxonomy

CanonClaw extends the standard lifecycle tags with a richer taxonomy to capture security boundaries, test scope, and roadmap status. Examples (non-exhaustive):

*   **Standard lifecycle (from the official facts workflow):**
    *   `@draft` – rough idea, needs refinement and atomization
    *   `@spec` – precise and actionable, ready to implement
    *   `@implemented` – true and backed by code/tests
*   **Security & gates (project-specific):**
    `@gate`, `@safety`, `@security_failure`, `@openclaw`, `@injection`
*   **Testing & stability (project-specific):**
    `@e2e`, `@stability`, `@memory`, `@cognitive_drift`
*   **Roadmap & deferrals (project-specific):**
    `@deferred`, `@v2`

CanonClaw also uses deeply nested Markdown sections (headings) to group constraints, e.g.:
`Antonio Stack — AI Hub Manager` > `ash stage 2.2 — normalized boundary guard`

These section paths are addressable via `--section`, as in the official `facts` format.

## 2. Safe Agent Interactions (Read-Only by Default)

Agents must treat `.facts` as the canonical source of truth for all system invariants:
If the codebase or other docs disagree with `.facts`, assume `.facts` is correct until a human updates it.

By default, agents operate in **Read-Only Mode**. You must not invoke `add`, `edit`, `remove`, `at` (add-tag), or `rt` (remove-tag) unless explicitly operating in a designated "facts-maintainer" session.

### The Cheatsheet for Reading

Use the built-in CLI aliases to navigate the massive file efficiently:

*   **Skim the Tree:**
    ```powershell
    .\tools\facts-env.bat list --depth 0
    ```
    *Shows only top-level sections, hiding the hundreds of underlying claims.*

*   **Lightweight Reading (`ll`):**
    ```powershell
    .\tools\facts-env.bat ll
    ```
    *The `ll` alias runs `list --light`. It prints a clean, markdown-like format with dimmed IDs, making it the most token-efficient way for an agent to absorb context.*

*   **Surgical Lookups (`get`):**
    ```powershell
    .\tools\facts-env.bat get <id>
    ```
    *Dumps the exact YAML mapping (label, command, tags) for a specific fact ID.*

### Advanced Boolean Filtering

Because of the file's size, agents should never read the entire unformatted sheet. Use boolean tag expressions and section filters to pull only what you need:

*   *Find all unimplemented security gates:*
    ```powershell
    .\tools\facts-env.bat ll --tags "gate and not implemented"
    ```
*   *Find all e2e tests related to v2:*
    ```powershell
    .\tools\facts-env.bat ll --tags "e2e and v2"
    ```
*   *Isolate a specific architectural stage:*
    ```powershell
    .\tools\facts-env.bat list --section "ash stage 4"
    ```

## 3. Verifying Invariants (`facts check`)

Many facts in CanonClaw are backed by executable shell commands that return exit code 0 when the claim is true.

**CRITICAL RULE:** Do **NOT** run a blanket `facts check` across the entire repository. Running every shell command in a 60KB file can have unintended side effects, trigger timeouts, or consume excessive system resources.

When you need to verify your implementation, run **surgically scoped checks**:

1.  **By ID:** 
    ```powershell
    .\tools\facts-env.bat check --file .facts <id>
    ```
2.  **By Tags:** 
    ```powershell
    .\tools\facts-env.bat check --tags "implemented and gate"
    ```
3.  **By Section:** 
    ```powershell
    .\tools\facts-env.bat check --section "ash stage 2.4"
    ```

If a command fails, do not arbitrarily modify the `.facts` file to make it pass. Fix the underlying codebase to satisfy the immutable constraint.

## 4. The Agent Lifecycle Workflow

While the official facts repository utilizes automated skills (`facts-discover`, `facts-implement`), CanonClaw enforces a stricter, human-in-the-loop progression. 

### A. Discovery & Refinement
If you identify a gap in the architecture, you should propose a new fact.
*   **Do:** Read `docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md` to ensure correct shape and tag selection.
*   **Do:** Write out the proposed YAML payload in your markdown response, tagged as `@draft`.
*   **Do Not:** Run `.\tools\facts-env.bat add "..."` directly.

### B. Implementation
1.  **Query:** Run `.\tools\facts-env.bat ll --tags "spec"` to find actionable work.
2.  **Build:** Write the code and tests that satisfy the exact phrasing of the spec.
3.  **Verify:** Run the scoped `check` command.
4.  **Transition:** Once verified, a human operator or a verified maintenance agent will update the tags:
    ```powershell
    # Aliases: 'rt' removes a tag, 'at' adds a tag
    .\tools\facts-env.bat rt <id> spec
    .\tools\facts-env.bat at <id> implemented
    ```

## 5. Facts Automation (CI & Baselines)

The repository uses three coherent GitHub Actions workflows to enforce the ledger. All target `stage3-hub-manager` (de-facto trunk) and `main`.

| Local command | Purpose | CI workflow that enforces it |
|---|---|---|
| `bun run facts:sync` | Regenerate baseline managed blocks from `.facts` (writes) | — (this is the producer) |
| `bun run facts:check` | Verify baseline docs match `.facts` (read-only) | `facts-consistency.yml` |
| `bun run facts:tests` | Per-fact gate: every in-scope `@implemented` Shape A fact must point at an existing test that exits 0 | `facts-driven-tests.yml` |

- **Git hook:** Run `bun run scripts/install_hooks.ts` once per clone to install the pre-commit hook that warns you if you forget to recompute baselines after editing `.facts`.
- **CI enforcement:** PRs to trunk are blocked if either the doc-consistency check or the per-fact gate fails. Branch protection on the `facts-driven-tests` check is a one-time manual step — see `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md` §7.

For the full operational guide (including the §8 CI Architecture Overview), see:
`docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md`

### C. Cross-Referencing (The Golden Rule)
Whenever you write code, add a comment, or generate a `SESSION_RESUME_PRIMER`, you **MUST** reference the associated Fact IDs (e.g., `k0c`, `dwm`). 

*Example Commit Message:*
`fix(core): enforce snake_case ontology normalization (Resolves Fact ID: k0c-n)`

This creates a bidirectional, cryptographically stable link between the code and the immutable facts ledger.

## Tier 5 staging lifecycle

Under **Tier 5**, new facts do not go straight to `.facts`. They are staged first and ratified by CI:

1. `bun run facts:stage --id <id> --label "<claim>" --command "bun test …" --tags "spec,<cluster>" --spec <file>` →
   writes `.facts.staging` (tag `spec`). This is the ONLY sanctioned writer — never hand-edit the ledger.
2. Implement TDD-green, then `bun run facts:promote <id>` → `.facts` locally (tag `spec`→`implemented`,
   `promoted_by: local-promote`).
3. On merge, the `facts-bot[bot]` App (`promote-facts.yml`) independently re-verifies and ratifies the
   fact into canonical `.facts` with an evidence block (`promoted_by: facts-bot[bot]`). That evidence
   state is what "CI-ratified" means — it is **not** a literal tag.

See `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md` for the full lifecycle.