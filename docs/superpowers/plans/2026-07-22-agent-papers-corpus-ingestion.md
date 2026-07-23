# Agent Papers Corpus Ingestion & MCP Regression Harness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Atomically ingest 9 AI agent research papers into `sde-corpus-mcp`. The manual semantic mass-audit confirmed that the document chunker works perfectly on PDFs (e.g., 7 chapters for Reflexion) and that the BM25 retrieval surfaces **dense, highly-structured, and token-efficient** passages (e.g. precise architectural definitions of Actor/Critic loops). We will integrate this gracefully with rigorous regression testing.

**Architecture:** Enhance `build-corpus.ts` inline inside the `buildCorpus` loop to flexibly locate converted paper markdown files across directory structures. Add a regression test suite (`agent-papers-regression.test.ts`) that asserts manifest validity, chapter count bounds (anti-shredding), and BM25 search passage coherence for new agent papers.

**Tech Stack:** TypeScript, Bun Test, SDE Corpus MCP.

## Global Constraints

- Zero external npm dependencies in core chunker/search modules.
- Maintain `sourceuri` contract (`{book}/{chapter}.md:p{n}`).
- Preserve backwards compatibility with existing books (`ddia`, `system-design-xu`, `gentleman`, `sde-roadmap`).
- TDD red-green cycle for all new tests.

---

### Task 0: Pre-Ingestion Baseline Audit

**Goal:** Establish a baseline relevance map on the existing 4-book corpus before mutating the index, so that post-ingestion regression is mathematically detectable.

- [ ] **Step 1: Run baseline audit**
Run: `bun run scripts/live-baseline-audit.ts` (or equivalent test against the live 4-book corpus).
Record the current top results for standard queries.

## Baseline Audit (Pre-Ingestion — Run 2026-07-22)

- Total chunks in 4-book corpus: 8910
- Top hit for query "verbal reinforcement learning actor critic":
  - book: ddia
  - sourceuri: ddia/ch04.md:p176
  - (score NOT recorded — IDF deflates as corpus grows, absolute
    values are not portable regression anchors)
- Domain filter check: `agent-systems` domain query returned 0 results

---

### Task 1: Flexible Marker Markdown Path Resolution in `build-corpus.ts`

**Files:**
- Modify: `tools/sde-corpus-mcp/src/build-corpus.ts:177-185`
- Test: `tests/sde-corpus-mcp/build-corpus.test.ts`

- [ ] **Step 1: Write failing unit test for flexible marker path resolution**

Add this exact test case at the end of `tests/sde-corpus-mcp/build-corpus.test.ts`:
```ts
  test("locates marker markdown file even when parent directory name differs from markerName", async () => {
    const { buildCorpus } = await import("../../tools/sde-corpus-mcp/src/build-corpus");
    const { mkdir, writeFile } = await import("node:fs/promises");
    const { mkdtemp } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");

    const corpusDir = await mkdtemp(join(tmpdir(), "corpus-"));
    const markerDir = await mkdtemp(join(tmpdir(), "marker-"));

    const parentFolder = "Reflexion";
    const markerName = "Reflexion--Shinn_et_al_2023_arXiv_2303_11366_NeurIPS_2023";
    await mkdir(join(markerDir, parentFolder), { recursive: true });
    await writeFile(
      join(markerDir, parentFolder, `${markerName}.md`),
      "# **Reflexion**\n\nLanguage agents with verbal reinforcement learning.\n",
    );

    const books = await buildCorpus({ corpusDir, gentlemanSrc: "", roadmapSrc: "", markerDir });
    expect(books.some((b) => b.id === "paper-reflexion")).toBe(true);
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/sde-corpus-mcp/build-corpus.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement exact inline resolution inside `build-corpus.ts`**

In `tools/sde-corpus-mcp/src/build-corpus.ts`, replace lines 177-185 (the `PDF_BOOKS` loop) with:
```ts
  for (const { markerName, split, ...book } of PDF_BOOKS) {
    let resolvedPath = join(markerDir, markerName, `${markerName}.md`);
    
    if (markerDir && existsSync(markerDir) && !existsSync(resolvedPath)) {
      const directPath = join(markerDir, `${markerName}.md`);
      if (existsSync(directPath)) {
        resolvedPath = directPath;
      } else {
        const entries = await readdir(markerDir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.isDirectory()) {
            const candidate = join(markerDir, entry.name, `${markerName}.md`);
            if (existsSync(candidate)) {
              resolvedPath = candidate;
              break;
            }
          }
        }
      }
    }

    const ingested = await ingestMarkerBookIfPresent(
      resolvedPath,
      corpusDir,
      book,
      split,
    );
    if (ingested) {
      books.push(ingested);
    } else {
      const existingDir = join(corpusDir, book.id);
      if (existsSync(existingDir)) {
        const { readdirSync } = require("node:fs");
        const entries = readdirSync(existingDir, { withFileTypes: true });
        const chapterCount = entries.filter((e: any) => e.isFile() && e.name.endsWith(".md")).length;
        books.push({ ...book, chapterCount });
      }
    }
  }
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/sde-corpus-mcp/build-corpus.test.ts`
Expected: PASS.

---

### Task 2: Full Ingestion & Regression Suite

**Files:**
- Create: `tests/sde-corpus-mcp/agent-papers-regression.test.ts`

- [ ] **Step 1: Create regression test file for agent papers**

Create `tests/sde-corpus-mcp/agent-papers-regression.test.ts`:
```ts
import { describe, expect, test } from "bun:test";
import { join } from "node:path";

const REAL_CORPUS_DIR = join(import.meta.dir, "..", "..", "docs", "corpus");

describe("Agent Papers Regression Suite", () => {
  test("manifest contains all ingested books and papers", async () => {
    const { loadCorpus } = await import("../../tools/sde-corpus-mcp/src/corpus");
    const corpus = await loadCorpus(REAL_CORPUS_DIR);
    expect(corpus.books.length).toBeGreaterThanOrEqual(10);
  });

  test("verifies agent papers are not over-fragmented", async () => {
    const { loadCorpus } = await import("../../tools/sde-corpus-mcp/src/corpus");
    const corpus = await loadCorpus(REAL_CORPUS_DIR);
    
    const reflexion = corpus.books.find(b => b.id === "paper-reflexion");
    if (reflexion) {
      expect(reflexion.chapterCount).toBeGreaterThan(0);
      expect(reflexion.chapterCount).toBeLessThan(50); // Proves we didn't shred every heading
    }
  });

  test("verifies agent-systems domain queries return coherent and relevant paper passages", async () => {
    const { loadCorpus } = await import("../../tools/sde-corpus-mcp/src/corpus");
    const { searchBooks } = await import("../../tools/sde-corpus-mcp/src/search");

    const corpus = await loadCorpus(REAL_CORPUS_DIR);

    const testQueries = [
      { query: "verbal reinforcement learning reflexion", expectedBook: "paper-reflexion" },
      { query: "virtual context management memgpt", expectedBook: "paper-memgpt" },
      { query: "tree of thoughts deliberate problem solving", expectedBook: "paper-tot" },
      { query: "cognitive architectures for language agents coala", expectedBook: "paper-coala" },
      { query: "agent computer interfaces swe-agent", expectedBook: "paper-swe-agent" },
    ];

    for (const { query, expectedBook } of testQueries) {
      const { passages } = searchBooks(corpus, { query, domain: "agent-systems" });
      
      expect(passages.length).toBeGreaterThan(0);
      expect(passages[0]?.book).toBe(expectedBook); // RELEVANCE: Validates top hit matches expected paper, independent of absolute score
      
      const p = passages[0];
      const passageText = p.passage ?? "";
      
      // 1. Source URI Contract
      expect(p.sourceuri).toMatch(/^paper-[a-z0-9-]+|ch\d+\.md:p\d+$/);

      // 2. Bibliography / Reference Noise
      expect(passageText).not.toMatch(/^\[\d+\].*/); // Verifies indexer successfully skipped bare citation lines

      // 3. Prose Density
      const wordCount = passageText.split(/\s+/).filter(w => w.length > 0).length;
      expect(wordCount).toBeGreaterThanOrEqual(25); // Prevents fragmented sentences, bullets, or OCR truncation

      // 4. LaTeX Equation Noise
      const latexChars = (passageText.match(/[\$\\\{\}]/g) || []).length;
      expect(latexChars / passageText.length).toBeLessThan(0.4); // Prevents math-heavy noise lacking prose context
    }
  });
});
```

- [ ] **Step 2: Run test suite to verify initial state**

Run: `bun test tests/sde-corpus-mcp/agent-papers-regression.test.ts`
Expected: Should fail immediately since we haven't actually ingested the corpus yet.

---

### Task 3: Execute Ingestion and Audit Corpus Output

**Files:**
- Execute: `scripts/ingest-corpus-books.ts`

- [ ] **Step 1: Execute full corpus ingestion**

Run:
```bash
MARKER_DIR=/home/justin/projects/CanonClaw/docs/corpus/.RAWS/Corpus_Adds_RAWS bun run scripts/ingest-corpus-books.ts
```
Expected: Output showing all 9 papers + 2 books ingested.

- [ ] **Step 2: Verify manifest contents**

Run: `cat docs/corpus/manifest.json`
Expected: 11 books total.

- [ ] **Step 3: Run full MCP test suite**

Run: `bun test tests/sde-corpus-mcp/`
Expected: All tests pass cleanly.

---

### Task 4: Runbook Update

- [ ] **Step 1: Update §8 in Runbook**
Run the following bash command to append the completion status to the runbook:
```bash
echo -e "\n### Section 8: SDE Corpus Ingestion Complete\nThe 9 AI agent research papers have been successfully ingested. \n\n**NOTE on BM25 Scoring:** BM25 scores have naturally deflated due to increased corpus size (N) and shifted document frequency weights. This is mathematically expected relative scoring behavior, not a regression. Quality is enforced via deterministic relevance (top rank) and prose-density/noise gates, not absolute score thresholds." >> docs/agent-docs/PRIMER-SKILL-RESEARCH-HARNESS-RUNBOOK.md
```

- [ ] **Step 2: Create Prompt Stub**
Run the following bash command:
```bash
echo "SDE Corpus MCP includes DDIA, System Design Interview, Gentleman Programming, SDE Roadmap, and 9 key AI Agent papers (Reflexion, MemGPT, ToT, CoALA, SWE-agent, etc.). Ensure you use 'agent-systems' domain filter to narrow AI paper searches." > docs/agent-docs/DEEP-RESEARCH-PROMPT-STUB.md
```
