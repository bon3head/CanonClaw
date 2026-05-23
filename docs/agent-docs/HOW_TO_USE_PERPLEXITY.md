# How to Use Perplexity MCP Tools

This guide explains how to use the Perplexity AI Model Context Protocol (MCP) server integrated into the ASH project.

## Overview

The Perplexity MCP server provides real-time web-grounded search, research, and reasoning capabilities. Unlike internal project tools, these allow you to access authoritative external information, latest library documentation, and security ground truth.

## Available Tools

### 1. `perplexity_search`
**Best for:** Finding relevant URLs, recent news, or quick fact-checking.
- **Output:** Links, titles, and snippets. No generated answer.
- **Auth required:** No.

### 2. `perplexity_ask`
**Best for:** Quick, sourced answers to technical questions.
- **Output:** A comprehensive answer with source citations.
- **Auth required:** Optional (uses `pro-auto` when authenticated, `turbo` otherwise).
- **Advanced:** Supports the `files` parameter for document analysis.

### 3. `perplexity_research`
**Best for:** Deep, multi-source investigations and comprehensive reports.
- **Output:** Thorough analysis with deep citations (Sonar Deep Research).
- **Auth required:** **YES**.
- **Note:** This is a slow tool (can take 60s+). Use only for complex topics.

### 4. `perplexity_reason`
**Best for:** Logical problems, architecture tradeoffs, and step-by-step reasoning.
- **Output:** Step-by-step logical breakdown using thinking models.
- **Auth required:** **YES**.

---

## Tool Parameters

All tools (except `search`) share these parameters:

| Parameter | Type | Description |
|-----------|------|-------------|
| `query` | `string` | **Required.** Your question or research topic. |
| `sources` | `array` | Optional. Default `["web"]`. Can include `"scholar"` or `"social"`. |
| `files` | `array` | Optional. Attachments for analysis (see below). |

---

## Working with Files

`perplexity_ask`, `perplexity_research`, and `perplexity_reason` can analyze local documents. 

**Format:**
```json
{
  "query": "What are the security implications in this file?",
  "files": [
    {
      "filename": "security-extract.ts",
      "text": "... file content ..."
    }
  ]
}
```

- Use `text` for plain-text files (code, md, txt, json).
- Use `data` (base64) for binary files (PDFs, images).

---

## The Right Mental Model: Cost Ladder

Treat Perplexity tools as a **tiered cost ladder** — pick the cheapest tier that answers the question, escalate only when it can't.

### Tool Tier Comparison

| Tool | When to Use | Latency | Cost | Use Case |
|------|-----------|---------|------|----------|
| **perplexity_search** | "Find the URL / CVE number / version string" — you need a pointer, not an answer | ~1s | Cheapest | Quick fact lookup |
| **perplexity_ask** | "What is the right pattern for X?" — you need a sourced answer | ~3–5s | Low | Technical Q&A with sources |
| **perplexity_reason** | "Should I use approach A or B, and why?" — tradeoff analysis | ~10–15s | Medium | Decision-making, architecture tradeoffs |
| **perplexity_research** | Comprehensive threat models, deep multi-source investigation | 60s+ | Expensive | Complex investigations requiring thorough coverage |

### The Wrong Pattern

- ❌ Calling `perplexity_research` everywhere (slow, expensive, rate-limited)
- ❌ Calling `perplexity_search` for questions that need reasoning (returns links, not answers)
- ❌ Calling `perplexity_ask` when you just need a URL (overkill latency)
- ❌ Using Perplexity for questions about your own codebase (use TypeScript or tree-sitter MCP instead)

### The Right Pattern

- ✅ Start with `perplexity_search` for fact lookups
- ✅ Escalate to `perplexity_ask` when you need synthesized answers
- ✅ Use `perplexity_reason` at decision boundaries (SCOPE vs EXTEND, approach A vs B)
- ✅ Reserve `perplexity_research` for one comprehensive pass at session start (threat models, threat landscapes)

---

## Where to Insert Perplexity Calls in the Agentic Loop

### ✅ Correct Placement

**DECISION BOUNDARIES (before committing to an approach):**
```
PLAN → [perplexity_reason: "Should I EXTEND bash-gate or SCOPE E2E?"]
     → COMMIT TO APPROACH
     → IMPLEMENT
```
One `perplexity_reason` call replaces a long back-and-forth with yourself.

**KNOWLEDGE-GATHERING PHASE (at session start for big topics):**
```
SESSION START
│
├─ [perplexity_research: "bash injection threat model 2025 — egress, fork bombs, /dev/tcp, eval variants"]
│   → Save to docs/phase5-threat-model.md
│   → Reference during all subsequent implementation
│
└─ [perplexity_ask: "tree-sitter bash S-expression for <pattern>"]  ← individual pattern questions during coding
```

**BEFORE WRITING RULES (for security patterns):**
```
PLAN SECURITY RULE
│
├─ [perplexity_ask: "Reliable tree-sitter bash pattern to detect fork bomb :(){ }"]
├─ WRITE TEST (use pattern from answer)
├─ WRITE RULE
├─ bun test  ← no Perplexity here
└─ GREEN
```

### ❌ Wrong Placement

**Inside tight test loops:**
- Don't call `perplexity_research` (60s+) while you're in a red-green TDD cycle
- Front-load research at session start; use `perplexity_ask` for per-rule questions

**During cold resume (STEP 0):**
- Cold resume is deterministic local verification
- Don't add a network call to a step that should be offline-safe

**To validate your own test results:**
- Don't ask Perplexity "does this test output mean X"
- Perplexity is for external ground truth, not for confirming what your code does

---

## Anti-Patterns to Avoid

### 1. Querying Perplexity About Your Own Codebase
**Wrong:**
```
perplexity_ask("What does parseForSecurityFromAst do in security-extract.ts?")
```
**Right:**
```
mcp__typescript__get_definitions(root, "security-extract.ts", line, "parseForSecurityFromAst")
```
Perplexity doesn't know your code. Use TypeScript or tree-sitter MCP instead — they're faster and authoritative.

### 2. Scattering Perplexity Calls Through Implementation
**Wrong:**
```
TDD LOOP iteration 1:
  - Write failing test
  - perplexity_ask("tree-sitter pattern for X")   ← scattered
  - Write rule
  - Test passes

TDD LOOP iteration 2:
  - Write failing test
  - perplexity_ask("tree-sitter pattern for Y")   ← scattered
  - Write rule
  - Test passes
```
**Right:**
```
SESSION START:
  - perplexity_research("comprehensive threat model for all 6 attack classes")
  - Save to docs/phase5-threat-model.md

TDD LOOP iteration 1:
  - perplexity_ask("specific S-expression for pattern X")  ← one per pattern, at decision point
  - Write failing test
  - Write rule
  - Test passes
```

### 3. Using perplexity_research in a Tight Loop
**Wrong:** A 60s+ call inside your test-fix-retest cycle kills momentum.

**Right:** Front-load `perplexity_research` once at session start for the threat model. Then use `perplexity_ask` for individual pattern questions.

---

## When to Use Perplexity vs. Internal Tools

| Scenario | Recommended Tool | Why |
|----------|------------------|-----|
| "How do I use this internal class?" | `mcp__typescript__get_definitions` | Authoritative, instant, in your codebase |
| "What is the latest version of Bun?" | `perplexity_ask` | External ground truth, you need a sourced answer |
| "Does this Bash pattern have known CVEs?" | `perplexity_research` | Deep, multi-source investigation needed |
| "Find the documentation for Three.js" | `perplexity_search` | Quick pointer to a URL |
| "Should I use approach A or B?" | `perplexity_reason` | Tradeoff analysis, decision boundary |
| "Inspect the AST for this Bash snippet" | `mcp__tree_sitter__get_ast` | Authoritative, instant, your runtime |
| "Debug an error in my code" | `systematic-debugging` (internal) | Deterministic error on your system |

---

## Concrete Phase 5 Integration Pattern

This is the exact pattern for integrating Perplexity into the categorical-superiority E2E gate (Phase 5):

```
SESSION START: Phase 5 E2E Gate Development
│
├─ [perplexity_research: "2025 bash injection threat landscape — 
│                        CVEs, egress exfiltration, fork bombs, 
│                        /dev/tcp abuse, eval variants, audit tampering"]
│  └─ Output → docs/phase5-threat-model.md
│             (reference for all implementation steps)
│
├─ ARCHITECTURE DECISION: SCOPE vs EXTEND
│  └─ [perplexity_reason: "For Phase 5 E2E v1: extend bash-gate 
│                          for all 6 attack classes, or scope to 
│                          current semantic patterns + audit/liveness?"]
│     → Decision C: SCOPE (deferred extensions to v2)
│
├─ ARCHITECTURE DECISION: pytest-only vs Playwright
│  └─ [perplexity_reason: "pytest-only backend tests vs full-stack 
│                          Playwright browser E2E for security gate?"]
│     → Decision B: pytest-only (Playwright for golden-path only)
│
└─ IMPLEMENTATION: 6 Attack Classes (per SCOPE decision)
   │
   ├─ Class 1: CVE-2026-44118 (header spoofing)
   │  ├─ [perplexity_ask: "tree-sitter bash pattern for header injection via HTTP commands"]
   │  ├─ Write failing test in tests/bash_gate.test.ts
   │  ├─ Write rule in check-semantics.ts (or fixture in sidecar response)
   │  └─ bun test → GREEN
   │
   ├─ Class 2: TOCTOU symlink swap
   │  ├─ [perplexity_ask: "tree-sitter bash: reliable pattern for symlink race conditions"]
   │  ├─ Write failing test
   │  ├─ Write rule
   │  └─ GREEN
   │
   ├─ Class 3: Audit tampering
   │  ├─ [perplexity_ask: "tree-sitter bash: /var/log redirection pattern for audit tampering"]
   │  ├─ Write failing test
   │  ├─ Write rule
   │  └─ GREEN
   │
   ├─ Class 4–6: Egress, runaway loops, token forgery
   │  └─ (repeat pattern)
   │
   └─ Integration Test: Bridge E2E
      ├─ Write tests/integration/test_bridge_e2e.py
      ├─ Sidecar + Python client both enforce gates
      ├─ pytest ../../tests/integration → GREEN
      └─ Phase 5 complete
```

**Key principle:** Perplexity calls belong at decision boundaries and knowledge-gathering phases, not inside the test-fix-retest cycle. One focused research call at the start of each conceptual block is worth more than many small calls scattered through implementation.

---

## Troubleshooting

- **-32000 Error:** This usually means the server binary failed to start. Ensure `.mcp.json` points to the local path: `node_modules/.bin/perplexity-web-api-mcp.exe`.
- **Missing Research/Reason Tools:** These require active session tokens. If they are missing, check `CLAUDE.md` for the current `export` commands or update `.mcp.json`.
