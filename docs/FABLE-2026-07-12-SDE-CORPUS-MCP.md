# FABLE SESSION PROMPT — SDE Corpus MCP & KO Ingestion Pipeline

**Date:** 2026-07-12  
**Branch:** `feature/tier5-agent-integration`  
**Status:** PLANNING — No facts staged yet. MCP build is next concrete deliverable.  
**Operator:** Justin (bon3head)  
**Session origin:** Perplexity `ash-claw` space — multi-turn architecture decision session

---

## 1. Session Context & Decision Record

This document formalizes an architecture decision made across two conversation turns:

**Turn 1 — Initial Prompt (Recalled):**
> Introspect the full landscape of `aasthas2022/SDE-Interview-and-Prep-Roadmap`. There are several PDF-native books (~600 pages each) that need conversion to Markdown. Research how to convert and structure the entire repository and plug it into AI agents to improve the grounded architecture validation skill (currently only referencing the Gentleman Programming Book). The goal: a queryable document server / semantic search across all leading SWE/SDE books that can ground agent generation in authoritative baselines. Output top 3 methods, with one singular optimal recommendation.

**Turn 2 — Decision:**
> Build the MCP document server first (Method 2 from prior session). Stage the corpus KO ingestion (Method 3 / Stage 2) as a follow-on. Do NOT table either — stage them sequentially.

**Decision rationale:** The existing ASH DWM + WAL + RelGraph architecture already implements the infra that Method 3 would otherwise require from scratch (Neo4j + pgvector). The "overhead" is already paid. The corpus can be ingested as `DEFINITIVE` KOs directly into the existing `.facts` ledger pipeline.

---

## 2. Source Corpus — `aasthas2022/SDE-Interview-and-Prep-Roadmap`

Repo: https://github.com/aasthas2022/SDE-Interview-and-Prep-Roadmap/tree/main

### 2.1 Native Markdown Content (immediately usable, no conversion needed)

| File | Domain | Agent Value |
|------|--------|-------------|
| `Algorithms/Two-Pointer-Algo.md` | Algorithms | Pattern grounding |
| `Algorithms/Sliding-Window-Algo.md` | Algorithms | Pattern grounding |
| `Data Structures/Arrays.md` | Data Structures | Baseline reference |
| `Data Structures/LinkedList.md` | Data Structures | Baseline reference |
| `Databases/database-interview-prep-guide.md` | Databases | Schema & query patterns |
| `System Design/RESTfulArchitecture.md` | System Architecture | REST contract baseline |
| `Version Control Systems/Git.md` | VCS | Workflow reference |
| `README.md` | Meta / Full Roadmap | Complete domain checklist — HIGHEST VALUE for grounding |

### 2.2 PDF Books (require Marker conversion — ~600pp each)

| Book | Path | Domain | Priority |
|------|------|--------|----------|
| System Design Interview — Alex Xu | `System Design/Resources/System Design Interview by Alex Xu.pdf` | System Design | P1 |
| Designing Data-Intensive Applications — Kleppmann | `System Design/Resources/Designing Data Intensive Applications by Martin Kleppmann.pdf` | Distributed Systems | P1 |

### 2.3 Sparse / Stub Dirs (gitkeep only — skip for now)
- `Operating Systems/` — stub
- `Networking/` — stub
- `Programming Languages/` — stub

---

## 3. Stage 1 — MCP Document Server (BUILD NOW)

### 3.1 Goal
Expose the SDE corpus as a queryable MCP tool (`search_architecture_books`) consumable by any CanonClaw agent session — spec-author, implementer, code-quality-reviewer — without any changes to the existing `.facts` lifecycle.

### 3.2 Conversion Pipeline (PDFs → Markdown)

**Recommended tool: [Marker](https://github.com/VikParuchuri/marker)**
- GPU-accelerated (RTX 3070 Ti 8GB — fits within VRAM ceiling)
- Handles complex layouts, code blocks, tables — critical for DDIA and System Design Interview
- Outputs per-chapter Markdown files natively
- Run once, commit output to a new repo or `docs/corpus/` subdir

```bash
# Install
pip install marker-pdf

# Convert each book — outputs to ./output/{book-name}/
marker_single "System Design Interview by Alex Xu.pdf" --output_dir ./output/system-design-xu/ --batch_multiplier 2
marker_single "Designing Data Intensive Applications by Martin Kleppmann.pdf" --output_dir ./output/ddia-kleppmann/ --batch_multiplier 2
```

**Output structure after conversion:**
```
docs/corpus/
  system-design-xu/
    ch01-scale-from-zero.md
    ch02-back-of-envelope-estimation.md
    ch03-system-design-interview-framework.md
    ... (each chapter = one file)
  ddia-kleppmann/
    ch01-reliable-scalable-maintainable.md
    ch02-data-models-query-languages.md
    ch03-storage-retrieval.md
    ...
  native-md/
    algorithms-two-pointer.md
    algorithms-sliding-window.md
    data-structures-arrays.md
    data-structures-linkedlist.md
    databases-interview-guide.md
    system-design-restful-architecture.md
    vcs-git.md
    sde-roadmap-full.md  ← README.md clone — highest agent value
```

### 3.3 MCP Server Implementation

**Stack:** Bun + TypeScript + `@modelcontextprotocol/sdk` (zero-cost, no external inference)

**Proposed location:** `tools/sde-corpus-mcp/`

**Tool surface:**
```typescript
// tools/sde-corpus-mcp/src/index.ts
// Exposes two MCP tools:

// 1. search_architecture_books
//    params: { query: string, domain?: string, books?: string[] }
//    returns: { passages: Array<{ book, chapter, passage, sourceuri }> }

// 2. list_corpus_books
//    params: none
//    returns: { books: Array<{ id, title, author, domain, chapterCount }> }
```

**Search implementation:** Simple BM25 keyword search over pre-indexed chapter chunks.
- Use `flexsearch` (Bun-compatible, zero native deps) or hand-roll BM25 in ~80 lines of TypeScript.
- Index built at server startup from `docs/corpus/**/*.md`.
- Each chunk = one paragraph (split on `\n\n`), tagged with `{ sourceuri, book, chapter, domain }`.
- NO embeddings, NO vector DB, NO GPU. Runs on 4GB RAM.

**MCP registration:**
Add to `.claude/settings.json` (or equivalent for your active agent runner):
```json
{
  "mcpServers": {
    "sde-corpus": {
      "command": "bun",
      "args": ["run", "tools/sde-corpus-mcp/src/index.ts"]
    }
  }
}
```

### 3.4 SPEC Required Before Implementation

Per the ASH TDD contract (AGENTS.md), a SPEC must be authored and `design-approved` before any implementation files are written.

**Spec file to create:**
`docs/superpowers/specs/2026-07-12-sde-corpus-mcp.md`

**Staged facts to declare in that SPEC (examples):**
```
id: sde-corpus-mcp-01
claim: MCP server exposes search_architecture_books tool returning ranked passages from docs/corpus/
status: spec
sourceuri: docs/superpowers/specs/2026-07-12-sde-corpus-mcp.md

id: sde-corpus-mcp-02  
claim: BM25 index is built at server startup from docs/corpus/**/*.md without external inference
status: spec
sourceuri: docs/superpowers/specs/2026-07-12-sde-corpus-mcp.md

id: sde-corpus-mcp-03
claim: Each corpus chunk carries a sourceuri in format "{book}/{chapter}.md:p{n}" for .facts traceability
status: spec
sourceuri: docs/superpowers/specs/2026-07-12-sde-corpus-mcp.md
```

---

## 4. Stage 2 — KO Ingestion into ASH Knowledge Layer (NEXT SPRINT)

This stage is architecturally grounded in the existing DWM + WAL + RelGraph primitives.
Do NOT implement until Stage 1 MCP is shipped and facts are promoted.

### 4.1 Design Intent

Ingest the converted corpus chapters as `DEFINITIVE` KOs into the `.facts` WAL, enabling:
- DWM Hamming-ball search to retrieve authoritative passages at agent query time
- RelGraph `DEPENDSON` / `SUPERSEDES` edges to model cross-book concept relationships
- Epistemic typing so the spec-reviewer role can hard-block `DEFINITIVE` fact promotions that contradict a book-sourced KO

### 4.2 KO Shape per Corpus Chunk

```
id: corpus-ddia-ch03-p042
claim: "Storing data sorted by key (SSTables) makes merging efficient and allows O(log n) lookups even without a full in-memory key index."
status: DEFINITIVE
epistemictype: AUTHORITATIVE_SOURCE
sourceuri: docs/corpus/ddia-kleppmann/ch03-storage-retrieval.md:p42
ontologyaxes:
  domain: distributed-systems
  subdomain: storage-engines
  author: Martin Kleppmann
  book: Designing Data-Intensive Applications
  chapter: 3
  concept: SSTables
```

### 4.3 Ingestion Script

**File:** `scripts/ingest-corpus-books.ts`  
**Invocation:** `bun run scripts/ingest-corpus-books.ts --source docs/corpus/ --output .facts.corpus`  
**Contract:** Script calls `bun run factsstage` for each KO chunk — never writes `.facts` directly (Layer 3 hook enforced).

### 4.4 Spec to Author (when ready)

`docs/superpowers/specs/2026-XX-XX-corpus-ko-ingestion.md`

---

## 5. Operator TODO — Ordered

1. `[ ]` Clone `aasthas2022/SDE-Interview-and-Prep-Roadmap` locally
2. `[ ]` Run Marker on both PDFs — verify output quality on first 3 chapters before full run
3. `[ ]` Create `docs/corpus/` directory structure, commit native MDs immediately
4. `[ ]` Author SPEC: `docs/superpowers/specs/2026-07-12-sde-corpus-mcp.md`
5. `[ ]` Run `bun run factsstage` for `sde-corpus-mcp-01/02/03` from SPEC
6. `[ ]` Implement `tools/sde-corpus-mcp/` under TDD Guard
7. `[ ]` Register MCP server in agent runner config
8. `[ ]` Promote facts on green tests
9. `[ ]` (Next sprint) Author KO ingestion SPEC and run `scripts/ingest-corpus-books.ts`

---

## 6. Non-Negotiables (ASH Contract Binding)

- No implementation files before a `design-approved` SPEC exists
- No `.facts` writes directly — use `factsstage` / `factspromote` only
- No `git push` without operator explicit instruction
- TDD Guard enforced — failing test must exist before implementation
- `skip-tdd` is NOT authorized for this feature (not a production hotfix)
- MCP server must have zero external npm imports in its search/index core
- All corpus chunks must carry a `sourceuri` — no anonymous passages in the index

---

## 7. Cross-References

- Architecture contract: `AGENTS.md`, `AGENTIC_CONTRACT.md`
- Agent roles & trust boundaries: `docs/agent-docs/AGENT-ROLES.md` (file 37)
- Facts lifecycle: `FACTS_USAGE.md`, `.facts` (ground truth ledger)
- Prior session decisions: `FABLE-SESSION-HANDOFF.md` (root), `docs/agent-docs/ASH-Implementer-Handoff-Workflow.md`
- Marker docs: https://github.com/VikParuchuri/marker
- Source corpus: https://github.com/aasthas2022/SDE-Interview-and-Prep-Roadmap
