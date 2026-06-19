# Antigravity Perplexity MCP Usage Guide

This document establishes the official usage protocol for utilizing the Perplexity Web API MCP server inside the Antigravity IDE for model consults, technical research, and codebase decision-making.

---

## 1. The Perplexity Tool Tier Hierarchy (Cost & Latency Ladder)

Always select the **cheapest and fastest** tool that satisfies your query. Escalate to more complex tools only when simpler tiers fail.

```
                  ┌──────────────────────┐
                  │ perplexity_research  │  ◄── Tier 4: Deep, multi-source investigation
                  └──────────┬───────────┘              (Latency: 60s+, high token cost)
                             ▼
                  ┌──────────────────────┐
                  │  perplexity_reason   │  ◄── Tier 3: Architecture & trade-off decisions
                  └──────────┬───────────┘              (Latency: 10-20s, uses thinking model)
                             ▼
                  ┌──────────────────────┐
                  │    perplexity_ask    │  ◄── Tier 2: Sourced Q&A & code snippets
                  └──────────┬───────────┘              (Latency: 3-5s, uses Pro Auto model)
                             ▼
                  ┌──────────────────────┐
                  │  perplexity_search   │  ◄── Tier 1: Fast URLs, news, and facts
                  └──────────────────────┘              (Latency: 1-2s, returns snippets/links only)
```

### Tier Descriptions & Guidelines

| Tool | Focus | Latency | When to Use |
| :--- | :--- | :--- | :--- |
| **`perplexity_search`** | Raw URLs, news, version strings, docs pointers | ~1s | Finding official docs, checking library versions, finding specific CVE links. Returns *no AI text synthesis*. |
| **`perplexity_ask`** | Sourced explanations, code snippets | ~3-5s | "What is the tree-sitter S-expression for X?", "How does Node.js handle Y in version Z?". Returns text + citations. |
| **`perplexity_reason`** | Trade-offs, logical problems, complex comparisons | ~10-20s | Evaluating Architecture A vs B, analyzing design decisions at decision boundaries. |
| **`perplexity_research`** | Deep landscape research, comprehensive threat models | 60s+ | Initial session-start research on complex topics (e.g. "detailed analysis of CVE-X and its mitigations"). Use *very sparingly*. |

---

## 2. Best Practices & loop Integration

### Do:
* **Front-load Research:** Run `perplexity_research` or `perplexity_reason` at the very beginning of a task/session to build context and save the output in a markdown file (e.g., in `docs/claw-research/`). Refer back to this file offline rather than querying Perplexity repeatedly.
* **Query at Decision Boundaries:** Use `perplexity_reason` to resolve architecture design questions (e.g., scoping a feature vs. extending it) before writing the implementation plan.
* **Analyze Documents Safely:** Use the `files` parameter in `perplexity_ask` or `perplexity_reason` to upload local schemas, logs, or reference documentation (up to the file limit) for grounded analysis.

### Don't (Anti-Patterns):
* ❌ **Do NOT Query Perplexity About Internal Code:** Perplexity does not have access to your local codebase files. For codebase analysis, symbol definitions, or type definitions, use **TypeScript MCP** or **Tree-sitter MCP** tools.
* ❌ **Do NOT Run Perplexity inside TDD Loops:** Running network-based Perplexity queries during a tight edit-test-debug TDD loop destroys developer velocity and wastes tokens.
* ❌ **Do NOT Use `perplexity_search` for Reasoning:** Asking `perplexity_search` "why is X better than Y" will only return a list of links without answering the question. Use `perplexity_ask` or `perplexity_reason` instead.

---

## 3. Grounding Queries for Better Results

To get the most out of your Pro Perplexity subscription, frame queries with explicit constraints:
1. **Target standard libraries/versions:** "In Node.js 20.x, how do I..."
2. **Request specific formats:** "...return only the Tree-sitter S-expression pattern" or "...format the output as a Markdown table".
3. **Control source domains:** Specify domains when looking for official information (e.g., `sources: ["web"]` or query string `site:github.com`).
