---
project: LeafLink
type: reference
status: active
date: 2026-05-16
tags: [facts, spec, specification, hallucination-prevention, agent-workflow]
---

# FACTS_USAGE.md — Facts Skill Installation & Usage Guide

**Purpose:** This document captures every discovery, lesson, troubleshooting tip, and open-ended decision encountered during `.facts` skill installation. Use this as a handoff reference for future agents integrating the facts system into existing projects.

**For future agents:** This is NOT a locked specification. Your job is to make decisions on the open-ended questions below and then hand off a **FACTS.md** (project-specific) that commits those decisions. This document is the *thinking* layer; FACTS.md will be the *execution* layer.

---

## What .facts Is (Discovery Context)

### Core Concept
`.facts` is a **fact-driven specification system** that prevents AI hallucination by maintaining an authoritative single source of truth about what is and should be true in a project.

**Why it matters for agents:**
- Long-running agents drift when they lose track of what was built, what broke, and what needs doing
- `.facts` file is the **executable specification** — facts can have shell commands that verify they're still true
- Three lifecycle tags (`@draft`, `@spec`, `@implemented`) create an agent workflow loop: refine → spec → implement → verify → tag

### The Format (Exact Syntax)

```
# Section Name

- Simple fact text
- Another fact that might be true or false
- Fact with verification command
  command: curl -s http://localhost:3000 | grep -q "success"
- Fact with inline tag inline @spec
- Fact with multiple inline tags @spec @core @critical
- Fact with manual verification (no command)
  label: Custom display label
```

**Critical format rules:**
- Sections are Markdown headings (`#`, `##`, etc.)
- Facts are list items starting with `-`
- Tags use `@word` format and are **inline** (not metadata blocks)
- Commands are YAML-style indented under the fact
- Command output: exit 0 = PASS, non-zero = FAIL
- Facts without commands are "manual" — require human verification
- Lifecycle tags: `@draft` (rough idea), `@spec` (ready to implement), `@implemented` (done & verified)

**Format validation:**
```bash
facts check              # Lints file, runs all commands, reports results
facts list --light       # Markdown-like view with sections and IDs
facts list --tags "not implemented"  # Filter by boolean tag expressions
```

---

## Installation Journey (What Worked)

### 1. Install Facts CLI Globally
```bash
npm install -g @avcodes/facts
facts --version  # Verify: should show 0.5.4 or later
```

⚠️ **Common mistake:** The NPM package is `@avcodes/facts`, NOT `@av/facts`. The latter doesn't exist on NPM.

### 2. Install Skills (4-in-1)
Via `skild` CLI:
```bash
npx skills add av/facts
```

This installs 4 skills to **both** project-local and user-wide locations:
- `facts` — manage .facts files (add, check, list, edit, remove, lint)
- `facts-discover` — scan codebase, align facts to reality, bootstrap fact sheet
- `facts-implement` — operate on `@spec` facts, implement code, tag `@implemented`
- `facts-refine` — operate on `@draft` facts, sharpen into precise `@spec`

**Installation targets:**
- Project-local: `.agents/skills/facts*` (symlinked to Claude Code)
- User-wide: `~/.claude/skills/facts*` (auto-discovered across all projects, all 55+ agent platforms)

**Platforms auto-configured:**
Antigravity, Cline, Codex, Cursor, Gemini CLI, GitHub Copilot, Goose, Continue, Windsurf, Kilo Code, Roo Code, Tabnine CLI, Claude Code, and 40+ others.

### 3. Scaffold Project .facts File
```bash
facts init  # Requires .git directory
```

This generates:
- `.facts` — the default fact sheet
- `AGENTS.md` — skeleton agent integration guide
- Symlinks to all 4 skill files in `~/.claude/skills/`

---

## How Agents Interact with Facts (The Workflow)

### The Three-Phase Loop

**Phase 1: Draft → Refine (Agent: `facts-refine`)**
- User writes rough ideas as `@draft` facts
- Agent reads drafts, identifies ambiguities, asks clarifying questions
- Agent sharpens each fact into precise, testable `@spec`
- Example: `@draft Support webhooks in API` → `@spec Webhooks must POST to a registered URL, include signature, retry 3x on 5xx`

**Phase 2: Spec → Implement (Agent: `facts-implement`)**
- Agent reads `@spec` facts
- Agent writes code to make them true
- Agent runs `facts check` to validate
- If check passes, agent tags fact `@implemented`
- If check fails, agent debugs code or loops back to refine

**Phase 3: Implemented → Verify (Agent: `facts-discover`)**
- Agent scans entire codebase
- Agent classifies every fact by what code actually shows
- Agent fixes inaccurate facts or adds new ones discovered in code
- Agent ensures fact sheet and reality stay in sync

### Manual Facts (The Human Loop)
Facts **without** a command are "manual" — they require human verification:

```
- The checkout flow never charges a customer until confirmation
```

When `facts check` runs, it prints `?` for manual facts. **Agents must:**
1. Read what the fact claims
2. Check the relevant code
3. Report `PASS` or `FAIL` with a one-line reason
4. Report "N manual without checking each one" is NOT acceptable

---

## Key Discoveries During Setup

### 1. Format Is Stricter Than It Looks
- Initial attempt: Markdown-style sections + structured tags → **FAILED**
- Root cause: Facts parser is strict; tags must be inline, commands must be YAML
- Solution: Read `facts init` scaffold output first, then follow exact format
- Lesson: Always scaffold before writing from scratch

### 2. Tag Filtering Uses Boolean Logic
```bash
facts check --tags "spec and not blocked"
facts list --tags "core or critical"
facts list --tags "implemented and not deprecated"
```

This is powerful for agents running partial workflows (e.g., "implement only core @spec facts").

### 3. Sections Are Auto-Created, Auto-Destroyed
- Add a fact to a new section → section is created
- Remove the last fact in a section → section is deleted
- Helpful for cleanup but risky if agents auto-remove facts

### 4. Commands Run in Project Root, Can Use Relative Paths
```bash
# Safe:
command: test -f src/api.ts && grep -q "webhooks" src/api.ts

# Also works:
command: npm test -- --testNamePattern="webhook"
```

### 5. Exit Codes Matter
```bash
command: curl -s http://localhost:3000/health | jq -e '.status == "ok"'
# -e flag makes jq exit 1 if expression is false
```

### 6. Facts Are Content-Addressed (ID is Hash of Fact Text)
- Changing a fact's text changes its ID
- Tags do NOT affect the ID
- Lesson: If you rename a fact, you create a "new" fact (old one orphaned)

---

## Troubleshooting Tips

### Issue: `facts check` aborts with "unexpected line"
**Cause:** Format error (indentation, tag placement, section syntax)
**Fix:** Run `facts init` in a temp directory to see correct format scaffold

### Issue: `facts init` fails with "no .git directory"
**Cause:** Requires git repo to scaffold
**Fix:** Either `git init` first, or manually create `.facts` file with correct format

### Issue: Command-fact always fails even though it passes manually
**Cause:** CWD (current working directory) assumptions, PATH differences
**Fix:** Use absolute paths or test `pwd` before running command

### Issue: Manual facts pile up and never get verified
**Cause:** No accountability mechanism in the tool itself
**Fix:** Create a fact that tracks manual verification: `- All @spec facts have passing commands or verified manual checks @spec`

### Issue: Two agents add same fact independently, creating duplicates
**Cause:** facts doesn't deduplicate on content, only on fact text+tags hash
**Fix:** `facts discover` should audit and remove redundant facts; agents should run it before adding

---

## Open-Ended Decisions (For Future Agents)

These are **NOT locked in**. The next agent(s) to work on facts integration should make explicit decisions and document them in a **FACTS.md** file.

### 1. Section Structure for Antonio Stack
**Question:** How should we organize facts across the complexity of LiteLLM, Open WebUI, SearXNG, Pipelines, Stage 3 Hub, and SemanticStore?

**Options:**
- **A) One flat `.facts` file** with sections like `# Core Infrastructure`, `# Agent Capabilities`, `# Hub Manager`, `# SemanticStore`
  - Pro: Single source of truth, easy to search
  - Con: Can get unwieldy as project grows
  
- **B) Multiple semantic files** (`core.facts`, `hub.facts`, `semantic.facts`)
  - Pro: Cleaner organization, smaller files
  - Con: Agents must track multiple files; cross-file consistency harder

- **C) Hybrid** — one `.facts` for requirements, separate files for subsystems
  - Pro: Balance between organization and tractability
  - Con: More complex rules around what goes where

**Decision needed:** Which structure? Who decides? How do we prevent drift?

### 2. Automated Verification vs. Manual Review
**Question:** For each fact, should we write a shell command or leave it for manual verification?

**Tradeoff examples:**
- `@spec LiteLLM runs on port 4000` → **Automated** (curl check is fast, reliable)
- `@spec Hub Manager coordinates agents with semantic routing` → **Manual** (requires code review, not a CLI check)
- `@spec All Stage 3 features have tests` → **Hybrid** (could count tests, but agent must review quality)

**Decision needed:**
- Coverage target (% of facts with automated checks)?
- Who writes the commands (developers vs. agents)?
- How often are checks run (per commit, per agent turn, weekly)?

### 3. Fact Lifecycle & Stale Fact Prevention
**Question:** How do we prevent facts from becoming stale/inaccurate as code evolves?

**Current risk:** If a developer changes code without updating the fact, agents will see stale specs and hallucinate based on false assumptions.

**Options:**
- **A) Pre-commit hook** that runs `facts check` and blocks commits if facts fail
  - Pro: Prevents stale facts from being committed
  - Con: CI overhead, developers must maintain facts
  
- **B) Per-agent responsibility** — each agent runs `facts discover` at session start to sync facts to reality
  - Pro: Agents self-correct drift
  - Con: Expensive per-session; might still be stale mid-session
  
- **C) Weekly audit fact** — one cron job runs `facts discover` and files issues for any discrepancies
  - Pro: Low per-session cost
  - Con: Reactive, not preventative

**Decision needed:** Which combination? Who owns fact freshness?

### 4. Branching & Multi-Repo Strategy
**Question:** If Antonio Stack grows into multiple repos/services, how do facts flow?

**Scenarios:**
- Should each repo have its own `.facts` file?
- Should there be a shared umbrella `.facts` at project root?
- How do agents verify facts across repos without checking them all out?

**Decision needed:** Governance model for facts across monorepo vs. multi-repo setups

### 5. Draft-to-Spec Bar
**Question:** What makes a `@draft` fact *ready* for `@spec` status?

**Criteria candidates:**
- ✓ Fact is atomic (one claim)
- ✓ Fact is testable (command provided OR clear manual verification steps)
- ✓ Fact is not blocked by other facts
- ✓ Fact has been reviewed by domain expert (dev, architect, PM)

**Decision needed:** Explicit checklist for @draft → @spec transition?

### 6. Who Is Responsible for What?
**Question:** Role clarity — which personas own which facts?

**Candidate role matrix:**
- **Architect:** Writes `@draft` at project inception, reviews `@spec` decisions
- **Developer:** Implements `@spec` facts, reports when they become `@implemented`
- **Agent:** Refines drafts, discovers drift, synchronizes facts to code
- **Operator:** Monitors facts for stale checks, runs `facts check` in CI

**Decision needed:** Explicit RACI matrix for fact ownership?

### 7. Facts for Incomplete Features (Like Stage 3)
**Question:** How do we spec Stage 3 Hub Manager features that are half-done?

**Current state:** Stage 3 has `@draft` facts about Hub Manager, Vextra, reranker — but code is incomplete.

**Options:**
- **A) Fact as aspiration** — write full `@spec` of what Stage 3 *should* do, implement incrementally, tag `@implemented` when complete
  - Pro: Clear target, agents know the goal
  - Con: Long-running `@spec` facts that aren't `@implemented` yet might confuse agents
  
- **B) Fact as truth** — only write facts for code that exists, add `@spec` for next increment when starting work
  - Pro: Facts always match reality
  - Con: Agents lose sight of big picture; must re-derive goals each session

- **C) Meta-fact approach** — write a fact about the fact (`@spec Stage 3 Hub has X, Y, Z`) and link to sub-facts per component
  - Pro: Hierarchical clarity
  - Con: Extra overhead; must keep link graph consistent

**Decision needed:** How do we handle aspirational vs. actual specifications?

---

## Critical Notes for Agents

### 1. Facts Are Authoritative
Once a fact is `@spec`, it's a commitment. If code doesn't match it, the code is wrong (not the fact). This is a *different* mental model from comments, which are hints about code that might be outdated.

### 2. Manual Facts Require Discipline
If an agent sees 10 manual facts and skips checking them, it's not the agent's fault — it's a design problem. Make sure facts are checkable or automated. Prevent fact pile-up.

### 3. Beware of Over-Specification
A fact should capture *what* and optionally *why*, but not *how* (that's code). Over-specify and agents will hallucinate about implementation details.

**Bad:** `@spec API uses Express.js`  
**Good:** `@spec API listens on port 3000 and returns JSON`

### 4. Commands Must Be Idempotent
If a command modifies state (e.g., creates a database entry), it will fail on re-run. Commands should only *check* state, not mutate it.

### 5. Use Facts to Prevent Agent Hallucination
The #1 risk facts solve: agent writes code that "seems right" but violates an existing constraint. A fact with a verification command catches this immediately.

---

## Next Steps for Future Agents

1. **Read this document** — you now have context on what works, what doesn't, and what's open
2. **Make decisions on open-ended items above** — especially section structure and verification strategy
3. **Create FACTS.md** — lock in your decisions, include examples for the specific Antonio Stack subsystems
4. **Bootstrap .facts in the project** — populate with initial facts for core infrastructure, Stage 3 features, and agent requirements
5. **Hand off to implementing agent** — facts-discover, facts-implement, facts-refine skills are now ready to use
6. **Monitor for drift** — add a recurring task to run `facts check` and audit stale facts

---

## Resources

- **Facts GitHub:** https://github.com/av/facts
- **Facts CLI Help:** `facts --help`, `facts <command> --help`
- **SKILL.md files:** `.agents/skills/facts*/SKILL.md` (in project), `~/.claude/skills/facts*/SKILL.md` (user-wide)
- **Troubleshooting:** Run `facts check` with debug output or read error messages carefully (they're usually precise)

---

**Document Status:** This is a living reference. As you work with facts, add discoveries, lessons, and tips back to this file. Future agents will thank you.

**Last updated:** 2026-05-16  
**Next agent:** Please add decisions and lock them into FACTS.md when ready.
