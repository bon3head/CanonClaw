# Design Spec: Fable 5 Reference Directory (Extended)

## 1. Executive Summary & Motivation
The CanonClaw orchestration framework relies on the Claude Fable 5 model to operate autonomously with high precision. However, Fable 5's default training data may lack the absolute latest nuances of its own platform updates, and polluting its core prompt with thousands of tokens of reference material causes context degradation. 

This specification defines the creation of a **Direct-Access Knowledge Base** (`fable-reference`). By extracting official Anthropic documentation and Gemini-generated artifacts into a dedicated, flat directory, Fable 5 can surgically retrieve exactly the context it needs (e.g., hook schemas, best practices) using its `Read` tool, without overwhelming its primary context window.

## 2. Architectural Decisions
**Decision:** Flat Directory Structure  
**Target Path:** `docs/agent-docs/fable-reference/`  
**Rationale:** Agent models incur latency, token costs, and context limits for every tool hop. Nested directories require multiple `ls` or `list_dir` calls to navigate. A strictly flat structure allows the agent to read a single `INDEX.md` and immediately execute a `read_file` on the precise absolute path of the target document.

## 3. Detailed File Manifest

### 3.1 Gemini-Authored Artifacts
These files represent the high-value research, proofs, and plans generated during the Gemini session. They will be copied directly from the `.gemini/antigravity-ide/brain/` artifact directory. To clarify their origin and prevent Fable from mistaking them for human-authored immutable specs, they will be prefixed with `gemini-`.

| Target Filename | Source / Purpose |
|---|---|
| `gemini-hook-verification-proofs.md` | Contains the exact JSON outputs and verification results from testing the `protect-facts.sh` hook. Fable can use this to understand how permission denials are structurally returned. |
| `gemini-perplexity-deep-research-prompt.md` | The comprehensive prompt used to instruct Perplexity for the initial audit. Valuable for Fable to understand the systemic scope of the audit. |
| `gemini-perplexity-fable5-deep-research-prompt.md` | The targeted prompt used to research Fable 5 best practices. |
| `gemini-implementation-plan.md` | The step-by-step logic used to rewrite the Master Prompt to v3.0. |
| `gemini-walkthrough.md` | The final summary of the Master Prompt rewrite. |

### 3.2 Anthropic Official Documentation (Extracted)
The raw text ingested during the Gemini session (from Anthropic's official documentation) will be cleaned, formatted into strict Markdown, and split into four hyper-focused reference files.

#### A. `anthropic-prompting-fable-5.md`
- **Source:** `https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-fable-5`
- **Content Scope:** Defines effort levels, the "set goals not steps" mental model, long-run scaffolding paradigms, and sub-agent delegation strategies.
- **Fable Utility:** Fable will read this when it needs to calibrate its autonomous execution loops or decide when to delegate tasks.

#### B. `anthropic-prompting-best-practices.md`
- **Source:** `https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices`
- **Content Scope:** Guidelines on XML structuring, clarity, and agentic system design. 
- **Fable Utility:** Reference material for when Fable is tasked with writing or modifying other prompts or agentic contracts.

#### C. `anthropic-hooks-reference.md`
- **Source:** `https://code.claude.com/docs/en/hooks`
- **Content Scope:** The exact 3-level JSON schema for `PreToolUse`, `PostToolUse`, `UserPromptSubmit`, `SessionStart`, and `PreCompact` events. Critically, it details the `exit-code/JSON` decision protocol (e.g., returning `{"permissionDecision": "deny"}` via stdout).
- **Fable Utility:** Absolute ground truth for debugging hook failures or modifying the `.claude/settings.local.json` file.

#### D. `anthropic-refusal-fallback.md`
- **Source:** Community/Anthropic documentation on model fallback loops.
- **Content Scope:** Documentation on the `CLAUDE_CODE_DISABLE_REFUSAL_FALLBACK` environment variable and how it pauses the conversation rather than silently falling back to Opus 4.8.
- **Fable Utility:** Context for understanding why a session might freeze upon hitting safety triggers instead of continuing.

### 3.3 The Master Index (`INDEX.md`)
A new `INDEX.md` file will be created at the root of `docs/agent-docs/fable-reference/`.

**Internal Structure of INDEX.md:**
1. **Agent System Prompt:** A brief paragraph explicitly addressing Fable 5, explaining that this directory is its read-only knowledge base.
2. **Routing Table:** A Markdown table with the following columns:
   - **Filename**: Exact string matching the file.
   - **Topic Area**: High-level categorization (e.g., "Hooks", "Strategy", "Proofs").
   - **When to Read This**: Trigger conditions for the agent (e.g., "Read this if you get a permission denied error from a PreToolUse hook").

## 4. Integration with Fable 5 Workflow
Fable 5 is already instructed in its `FABLE-5-MASTER-PROMPT.md` to reference dynamic files. By adding this directory and its `INDEX.md` to the CanonClaw knowledge graph and indexing references, Fable will organically discover this directory during its initial repository orientation phase or when using `rg`/`sg` to search for "hooks" or "best practices."

## 5. Execution Scope & Security Boundaries
- **Operation Class:** Pure file-creation and data extraction.
- **Immutability:** No existing executable code, CI scripts, or application logic will be altered.
- **Ledger Independence:** No changes to the `.facts` ledger or staging environment are required for this documentation update.
- **Read-Only Intent:** These files are intended strictly as read-only reference for Fable 5. They do not dictate runtime behavior directly.
