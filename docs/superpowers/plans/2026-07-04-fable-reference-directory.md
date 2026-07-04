# Fable Reference Directory Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a direct-access knowledge base for Claude Fable 5 by extracting official Anthropic docs and Gemini artifacts into a flat directory.

**Architecture:** A flat structure at `docs/agent-docs/fable-reference/` containing `gemini-` prefixed artifacts, `anthropic-` prefixed documentation, and a routing `INDEX.md`.

**Tech Stack:** Markdown, bash (file operations)

---

### Task 1: Initialize Directory and Copy Gemini Artifacts

**Files:**
- Create: `docs/agent-docs/fable-reference/`
- Copy: 5 files from `.gemini/antigravity-ide/brain/2cc43e37-4df3-422f-a3f2-5ae5b3d14927/` -> `docs/agent-docs/fable-reference/`

- [ ] **Step 1: Create directory**
```bash
mkdir -p docs/agent-docs/fable-reference
```

- [ ] **Step 2: Copy and rename hook-verification-proofs**
```bash
cp C:/Users/Justin\ Poli/.gemini/antigravity-ide/brain/2cc43e37-4df3-422f-a3f2-5ae5b3d14927/hook-verification-proofs.md docs/agent-docs/fable-reference/gemini-hook-verification-proofs.md
```

- [ ] **Step 3: Copy and rename deep-research-prompt**
```bash
cp C:/Users/Justin\ Poli/.gemini/antigravity-ide/brain/2cc43e37-4df3-422f-a3f2-5ae5b3d14927/perplexity-deep-research-prompt.md docs/agent-docs/fable-reference/gemini-perplexity-deep-research-prompt.md
```

- [ ] **Step 4: Copy and rename fable5-deep-research-prompt**
```bash
cp C:/Users/Justin\ Poli/.gemini/antigravity-ide/brain/2cc43e37-4df3-422f-a3f2-5ae5b3d14927/perplexity-fable5-deep-research-prompt.md docs/agent-docs/fable-reference/gemini-perplexity-fable5-deep-research-prompt.md
```

- [ ] **Step 5: Copy and rename implementation_plan**
```bash
cp C:/Users/Justin\ Poli/.gemini/antigravity-ide/brain/2cc43e37-4df3-422f-a3f2-5ae5b3d14927/implementation_plan.md docs/agent-docs/fable-reference/gemini-implementation-plan.md
```

- [ ] **Step 6: Copy and rename walkthrough**
```bash
cp C:/Users/Justin\ Poli/.gemini/antigravity-ide/brain/2cc43e37-4df3-422f-a3f2-5ae5b3d14927/walkthrough.md docs/agent-docs/fable-reference/gemini-walkthrough.md
```

- [ ] **Step 7: Verify copy success**
Run: `ls -la docs/agent-docs/fable-reference/gemini-*.md | wc -l`
Expected: 5

### Task 2: Create Anthropic Official Docs

**Files:**
- Create: `docs/agent-docs/fable-reference/anthropic-prompting-fable-5.md`
- Create: `docs/agent-docs/fable-reference/anthropic-prompting-best-practices.md`
- Create: `docs/agent-docs/fable-reference/anthropic-hooks-reference.md`
- Create: `docs/agent-docs/fable-reference/anthropic-refusal-fallback.md`

- [ ] **Step 1: Create anthropic-prompting-fable-5.md**
Write the following content to `docs/agent-docs/fable-reference/anthropic-prompting-fable-5.md`:
```markdown
# Prompting Claude Fable 5
- Effort levels: High-effort model, capable of complex autonomous execution.
- "Set goals not steps" mental model: Provide the end state and constraints, let the model determine the steps.
- Long-run scaffolding: Fable excels at executing across multiple turns.
- Memory system: Uses durable file ledgers to persist state across `/compact` events.
- Sub-agent delegation: Fable can dispatch sub-agents (e.g. for independent correctness reviews).
```

- [ ] **Step 2: Create anthropic-prompting-best-practices.md**
Write the following content to `docs/agent-docs/fable-reference/anthropic-prompting-best-practices.md`:
```markdown
# Claude Prompting Best Practices
- Clarity: Use precise, domain-appropriate engineering vocabulary.
- XML Structuring: Wrap context, rules, and tasks in semantic XML tags (e.g., `<system_identity>`, `<tasks>`).
- Agentic System Design: Provide clear constraints, failure modes, and boundaries (like TDD Guard).
```

- [ ] **Step 3: Create anthropic-hooks-reference.md**
Write the following content to `docs/agent-docs/fable-reference/anthropic-hooks-reference.md`:
```markdown
# Official Claude Code Hooks Reference
Events: PreToolUse, PostToolUse, UserPromptSubmit, SessionStart, PreCompact.
Configuration schema requires three levels of nesting:
`{"hooks": {"PreToolUse": [{"matcher": ".*", "hooks": [{"type": "command", "command": "bash script.sh"}]}]}}`
Decision Protocol: Exit code 1 halts the tool. PreToolUse hooks can return JSON to stdout to control execution: `{"permissionDecision": "deny", "permissionDecisionReason": "message"}`
```

- [ ] **Step 4: Create anthropic-refusal-fallback.md**
Write the following content to `docs/agent-docs/fable-reference/anthropic-refusal-fallback.md`:
```markdown
# Refusal Fallback Configuration
`CLAUDE_CODE_DISABLE_REFUSAL_FALLBACK: "1"`
When set as an environment variable, this prevents silent model switching (to Opus 4.8) upon hitting safety classifier triggers. Instead, it pauses the conversation, allowing the operator to explicitly handle the block or edit the prompt.
```

### Task 3: Create Master Index

**Files:**
- Create: `docs/agent-docs/fable-reference/INDEX.md`

- [ ] **Step 1: Write INDEX.md**
Write the following content to `docs/agent-docs/fable-reference/INDEX.md`:
```markdown
# Fable 5 Direct-Access Knowledge Base

<system_prompt>
This directory is your read-only knowledge base. Do not bulk-read the entire directory. Consult this routing table and use your `Read` tool to surgically pull only the specific file(s) you need to unblock yourself.
</system_prompt>

| Filename | Topic Area | When to Read This |
|---|---|---|
| `anthropic-prompting-fable-5.md` | Strategy | Read when calibrating autonomous loops or delegating to sub-agents. |
| `anthropic-prompting-best-practices.md` | Strategy | Read when authoring new prompts or agentic contracts. |
| `anthropic-hooks-reference.md` | Hooks | Read if you encounter a `permissionDecision` denial or need to debug `.claude/settings.local.json`. |
| `anthropic-refusal-fallback.md` | Strategy | Read if the session freezes due to a safety classifier block. |
| `gemini-hook-verification-proofs.md` | Proofs | Read for examples of how the `protect-facts.sh` hook responds. |
| `gemini-perplexity-deep-research-prompt.md` | Research | Read to understand the initial systemic audit scope. |
| `gemini-perplexity-fable5-deep-research-prompt.md` | Research | Read to see exactly how Fable 5 best practices were retrieved. |
| `gemini-implementation-plan.md` | Engineering | Read to understand the logic behind the FABLE-5-MASTER-PROMPT v3.0 rewrite. |
| `gemini-walkthrough.md` | Engineering | Read for a summary of the Master Prompt rewrite. |
```

- [ ] **Step 2: Verify INDEX.md creation**
Run: `cat docs/agent-docs/fable-reference/INDEX.md | head -n 3`
Expected: `# Fable 5 Direct-Access Knowledge Base`

### Task 4: Commit Changes

- [ ] **Step 1: Stage and commit files**
Run:
```bash
git add docs/agent-docs/fable-reference/
git commit -m "docs(agent): create fable-reference knowledge base"
```
