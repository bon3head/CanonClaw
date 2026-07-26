# SDE Corpus MCP — Audit Remediation Plan (v2, Post-Audit)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remediate all 5 findings from the v2 architectural audit, restoring the regression suite to fully green and eliminating the per-query O(N) index rebuild.

**Architecture:** Two-phase approach. Phase 1 fixes the data layer (test gates, chapter splitting, chunk metadata, path resolution). Phase 2 migrates BM25 to a pre-built `bun:sqlite` artifact with bulk SQL queries and dynamic IDF.

**Tech Stack:** Bun 1.3.14, TypeScript ESM, `bun:sqlite` (native, zero NPM deps), `bun test`.

**Audit Lineage:** This plan incorporates all valid findings from the Gemini 3.1 Pro plan audit. Concerns 1 (wasted re-ingestion), 3 (inBackmatter irreversibility), 4 (SQLite N×M explosion), 5 (IDF drift), and 6 (TDD violations) were addressed as FIXes. Concern 2 (metadata word inflation) addressed as WARN. Concern 7 (test breakage) partially valid — only `search.test.ts` and `mcp-server.test.ts` actually break.

## Global Constraints

- Zero external NPM dependencies inside `tools/sde-corpus-mcp/src/`
- ASH TDD contract: Red → Green → Refactor. No production code without a failing test.
- No `git push` without operator authorization
- No `git add -A`
- One behavior per commit

---

## Phase 1: Semantic & Extraction Integrity (Findings 1-4)

### Task 1: Harden Quality Gate Regex (Finding 4)

**Files:**
- Modify: `tests/sde-corpus-mcp/agent-papers-regression.test.ts`

**Interfaces:**
- Consumes: `searchBooks()` from `tools/sde-corpus-mcp/src/search.ts`
- Produces: Hardened regex assertions used by all subsequent tasks as regression gate

**Rationale:** Fix test gates FIRST so they catch real problems during implementation.

- [ ] **Step 1: Update bibliography gate regex**

```typescript
// OLD:
expect(passageText).not.toMatch(/^\[\d+\]/m);

// NEW — catches: [1], [ 1 ], leading whitespace, numbered lists:
expect(passageText).not.toMatch(/^\s*(?:\[\s*\d+\s*\]|\d+\.)\s/m);
```

- [ ] **Step 2: Update LaTeX density gate**

```typescript
// OLD — counts raw $ (false positives on bash $PATH, currency $100):
const latexCount = passageText.match(/[$]/g)?.length || 0;

// NEW — counts paired LaTeX delimiters only:
const latexCount = passageText.match(/\$[^$]+\$/g)?.length || 0;
```

- [ ] **Step 3: Add metadata-prefix stripping before quality checks**

When Task 3 injects `[Source: ...]` prefixes, quality gates must test the raw passage text, not the metadata.

```typescript
// Add at the top of the test body, after getting p.passage:
const rawText = passageText.replace(/^\[Source:[^\]]*\]\n?/, "");
// Use rawText for word count and LaTeX density checks:
const words = rawText.split(/\s+/).filter(w => w.length > 0);
```

This ensures the metadata prefix doesn't inflate word counts or dilute LaTeX density.

- [ ] **Step 4: Run regression suite**

Run: `bun test tests/sde-corpus-mcp/agent-papers-regression.test.ts`
Expected: 9 pass, 1 fail (ReAct query — still broken until Task 3).

- [ ] **Step 5: Commit**

```bash
git add tests/sde-corpus-mcp/agent-papers-regression.test.ts
git commit -m "fix: harden bibliography/LaTeX quality gates, add metadata strip"
```

---

### Task 2: Appendix-Aware Chapter Splitting (Finding 3)

**Files:**
- Modify: `tools/sde-corpus-mcp/src/split-book.ts:60-116`
- Test: `tests/sde-corpus-mcp/split-book.test.ts`

**Interfaces:**
- Consumes: Raw markdown string
- Produces: `BookChapter[]` with backmatter grouped, `inBackmatter` resets on non-backmatter H1

**IMPORTANT:** Do NOT re-ingest the corpus in this task. Ingestion is consolidated to Task 3.

- [ ] **Step 1: Write failing test for backmatter grouping**

```typescript
// tests/sde-corpus-mcp/split-book.test.ts
test("groups backmatter headings into a single trailing chapter", () => {
  const markdown = [
    "# Introduction",
    "Main content.",
    "",
    "# Methods",
    "Methodology.",
    "",
    "# References",
    "[1] Smith et al.",
    "",
    "# Appendix A: Prompts",
    "Prompt template.",
    "",
    "# Appendix B: Benchmarks",
    "Benchmark table.",
  ].join("\n");

  const chapters = splitIntoChapters(markdown);
  expect(chapters.length).toBe(3);
  expect(chapters[2].title).toBe("References");
  expect(chapters[2].body).toContain("Appendix A");
  expect(chapters[2].body).toContain("Appendix B");
});
```

- [ ] **Step 2: Write failing test for backmatter reset**

This prevents the irreversibility bug (Audit Concern 3):

```typescript
test("resets backmatter flag when a non-backmatter H1 follows appendices", () => {
  const markdown = [
    "# Introduction",
    "Core content.",
    "",
    "# Appendix A",
    "Appendix text.",
    "",
    "# Extended Results",
    "This is real content, not backmatter.",
  ].join("\n");

  const chapters = splitIntoChapters(markdown);
  // Should produce 3 chapters: Introduction, Appendix A (backmatter), Extended Results
  // NOT 2 (with Extended Results swallowed into backmatter)
  expect(chapters.length).toBe(3);
  expect(chapters[2].title).toBe("Extended Results");
});
```

- [ ] **Step 3: Run tests to verify both fail**

Run: `bun test tests/sde-corpus-mcp/split-book.test.ts`
Expected: 2 new tests FAIL.

- [ ] **Step 4: Implement backmatter grouping with reset**

```typescript
// tools/sde-corpus-mcp/src/split-book.ts

// Add after line 22 (after H1 and CHAPTER_MARKER constants):
const BACKMATTER = /^(References|Appendix|Acknowledge?ments?|Supplementary)\b/i;

// Add after line 68 (after `let current`):
let inBackmatter = false;

// Replace the else-if at lines 95-96 (the "every H1" fallback path):
} else if (h1) {
  const isBackmatter = BACKMATTER.test(title ?? "");
  if (isBackmatter) {
    if (!inBackmatter) {
      inBackmatter = true;
      number = null; // start backmatter chapter
    } else {
      // Fold subsequent backmatter headings into current chapter
      current?.lines.push(line);
      continue;
    }
  } else {
    // Non-backmatter heading resets the flag
    inBackmatter = false;
    number = null;
  }
}
```

- [ ] **Step 5: Run tests to verify both pass**

Run: `bun test tests/sde-corpus-mcp/split-book.test.ts`
Expected: ALL PASS.

- [ ] **Step 6: Commit**

```bash
git add tools/sde-corpus-mcp/src/split-book.ts tests/sde-corpus-mcp/split-book.test.ts
git commit -m "fix: group backmatter headings, reset on non-backmatter H1"
```

---

### Task 3: Chunk Metadata Injection + Consolidated Re-Ingestion (Finding 2)

**Files:**
- Modify: `tools/sde-corpus-mcp/src/chunker.ts:1-62`
- Modify: `tools/sde-corpus-mcp/src/corpus.ts:37`
- Test: `tests/sde-corpus-mcp/chunker.test.ts`

**Interfaces:**
- Consumes: `ChunkMeta` — adds optional `title?: string`
- Produces: `Chunk` with `text` prefixed by `[Source: {title}]\n` when title present

**Critical:** `title` is optional. Existing `chunkMarkdown` calls without `title` produce unchanged output. Existing `chunker.test.ts` tests will NOT break (verified: they don't pass `title`, so `prefix = ""`).

- [ ] **Step 1: Write failing test for metadata injection**

```typescript
// tests/sde-corpus-mcp/chunker.test.ts
test("prepends source metadata to chunk text when title is provided", () => {
  const { chunkMarkdown } = await import("../../tools/sde-corpus-mcp/src/chunker");

  const md = "# Intro\n\nThis paper presents a novel approach.";
  const chunks = chunkMarkdown(md, {
    book: "paper-react",
    chapter: "ch01",
    domain: "agent-systems",
    title: "ReAct: Synergizing Reasoning and Acting",
  });
  expect(chunks[0].text).toStartWith("[Source: ReAct: Synergizing Reasoning and Acting]");
  expect(chunks[0].text).toContain("This paper presents a novel approach.");
});

test("omits metadata prefix when title is absent", () => {
  const { chunkMarkdown } = await import("../../tools/sde-corpus-mcp/src/chunker");

  const md = "# Intro\n\nPlain text without metadata.";
  const chunks = chunkMarkdown(md, {
    book: "ddia",
    chapter: "ch01",
    domain: "distributed-systems",
  });
  expect(chunks[0].text).toBe("Plain text without metadata.");
});
```

- [ ] **Step 2: Run tests to verify first fails, second passes**

Run: `bun test tests/sde-corpus-mcp/chunker.test.ts`
Expected: New metadata test FAILS, omit test PASSES (no prefix without title = current behavior).

- [ ] **Step 3: Implement metadata injection in chunker.ts**

```typescript
// tools/sde-corpus-mcp/src/chunker.ts

// Update ChunkMeta interface:
export interface ChunkMeta {
  book: string;
  chapter: string;
  domain: string;
  title?: string;  // optional — no blast radius on existing callers
}

// In chunkMarkdown, before the chunk push (around line 55):
const prefix = meta.title ? `[Source: ${meta.title}]\n` : "";

// Modify text field in chunk push:
text: `${prefix}${block}`,
```

- [ ] **Step 4: Thread `title` through corpus.ts**

```typescript
// tools/sde-corpus-mcp/src/corpus.ts line 37-41:
chunks.push(
  ...chunkMarkdown(markdown, {
    book: book.id,
    chapter: basename(file, ".md"),
    domain: book.domain,
    title: book.title,  // ← NEW: enables metadata anchoring
  }),
);
```

**Blast radius check:** `corpus.test.ts` line 34 uses `.find(c => c.text.includes("Sorted String Table"))`. After this change, text becomes `[Source: Designing Data-Intensive Applications]\nWe call this format Sorted String Table...`. The `.includes()` substring match still hits. Line 36's `toMatchObject` doesn't assert on `text`. **No breakage.**

- [ ] **Step 5: Run all chunker + corpus tests**

Run: `bun test tests/sde-corpus-mcp/chunker.test.ts tests/sde-corpus-mcp/corpus.test.ts`
Expected: ALL PASS.

- [ ] **Step 6: Consolidated re-ingestion (covers Task 2 + Task 3 changes)**

```bash
MARKER_DIR=/home/justin/projects/CanonClaw/docs/corpus/.RAWS/Corpus_Adds_RAWS \
  bun run scripts/ingest-corpus-books.ts
```

Verify:
- `paper-swe-agent` chapter count significantly < 191 (backmatter grouping from Task 2)
- Total books = 13

- [ ] **Step 7: Run regression suite — verify ReAct query**

Run: `bun test tests/sde-corpus-mcp/agent-papers-regression.test.ts`
Expected: ALL 10 PASS — the `paper-react` query now ranks #1 because every chunk carries `[Source: ReAct: Synergizing Reasoning and Acting]` in its TF payload.

**If ReAct STILL fails:** Paste rank-1 result and halt for operator triage. Do not query-tune without authorization.

- [ ] **Step 8: Commit**

```bash
git add tools/sde-corpus-mcp/src/chunker.ts tools/sde-corpus-mcp/src/corpus.ts \
        tests/sde-corpus-mcp/chunker.test.ts
git commit -m "feat: inject document metadata into chunks for BM25 anchoring"
```

---

### Task 4: Path Resolution Regex + TDD Fix (Finding 1 + Audit Concern 6)

**Files:**
- Modify: `tools/sde-corpus-mcp/src/build-corpus.ts:163`
- Test: `tests/sde-corpus-mcp/build-corpus.test.ts`

**Audit Concern 6 fix:** The original plan modified production code without a new test. This revision writes the failing test first.

- [ ] **Step 1: Write failing test for consecutive underscore normalization**

```typescript
// tests/sde-corpus-mcp/build-corpus.test.ts
test("normalizes consecutive underscores in marker name resolution", async () => {
  // Simulates a markerName like "Paper: The Future" which produces
  // "Paper__The_Future" without underscore collapse
  const { resolveMarkerOutputDir } = await import(
    "../../tools/sde-corpus-mcp/src/build-corpus"
  );
  const { mkdtempSync, mkdirSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");

  const rawsDir = mkdtempSync(join(tmpdir(), "raws-"));
  // Create a directory with single underscores (Marker's actual output)
  mkdirSync(join(rawsDir, "Paper_The_Future"));

  // The markerName has characters that become double underscores
  const resolved = await resolveMarkerOutputDir(rawsDir, "Paper: The Future");
  expect(resolved).toBe(join(rawsDir, "Paper_The_Future"));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/sde-corpus-mcp/build-corpus.test.ts`
Expected: FAIL — `Paper__The_Future` doesn't match `Paper_The_Future`.

- [ ] **Step 3: Fix regex**

```typescript
// tools/sde-corpus-mcp/src/build-corpus.ts line 163
// OLD:
join(rawsDir, markerName.replace(/[^a-zA-Z0-9_-]/g, "_")),
// NEW:
join(rawsDir, markerName.replace(/[^a-zA-Z0-9_-]/g, "_").replace(/_+/g, "_")),
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/sde-corpus-mcp/build-corpus.test.ts`
Expected: ALL PASS.

- [ ] **Step 5: Commit**

```bash
git add tools/sde-corpus-mcp/src/build-corpus.ts tests/sde-corpus-mcp/build-corpus.test.ts
git commit -m "fix: normalize consecutive underscores in marker path resolution"
```

---

## Phase 1 Gate

```bash
bun test tests/sde-corpus-mcp/
```

Expected: 0 failures, all tests green. **HALT if any test fails.**

---

## Phase 2: SQLite BM25 Migration (Finding 5)

### Task 5: Build-Time BM25 Index to SQLite

**Files:**
- Create: `tools/sde-corpus-mcp/src/bm25-db.ts`
- Test: `tests/sde-corpus-mcp/bm25-db.test.ts`

**Interfaces:**
- Consumes: `Chunk[]`, `dbPath: string`
- Produces: SQLite database with tables: `chunks`, `terms`, `doc_lengths`, `meta`

**Schema note:** Store raw TF and doc lengths ONLY. Do NOT pre-compute IDF. IDF must be computed dynamically at query time against the filtered candidate set to preserve domain-scoped relevance (Audit Concern 5).

- [ ] **Step 1: Write failing test**

```typescript
// tests/sde-corpus-mcp/bm25-db.test.ts
import { expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { buildBm25Db } from "../../tools/sde-corpus-mcp/src/bm25-db";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("builds SQLite BM25 index with raw TF and doc lengths", () => {
  const dbPath = join(mkdtempSync(join(tmpdir(), "bm25-")), "index.sqlite");
  const chunks = [
    { book: "a", chapter: "ch01", domain: "test", headingPath: "", sourceuri: "a/ch01.md:p1", text: "hello world foo bar" },
    { book: "b", chapter: "ch01", domain: "other", headingPath: "", sourceuri: "b/ch01.md:p1", text: "foo baz qux hello" },
  ];
  buildBm25Db(chunks, dbPath);

  const db = new Database(dbPath, { readonly: true });
  // Verify chunk count
  expect((db.query("SELECT COUNT(*) as n FROM chunks").get() as any).n).toBe(2);
  // Verify term frequencies stored (not IDF)
  const fooFreq = db.query("SELECT freq FROM terms WHERE term = 'foo' AND sourceuri = 'a/ch01.md:p1'").get() as any;
  expect(fooFreq.freq).toBe(1);
  // Verify doc lengths stored
  const docLen = db.query("SELECT length FROM doc_lengths WHERE sourceuri = 'a/ch01.md:p1'").get() as any;
  expect(docLen.length).toBe(4); // "hello world foo bar" = 4 tokens
  // Verify meta
  expect((db.query("SELECT value FROM meta WHERE key = 'totalDocs'").get() as any).value).toBe("2");
  db.close();
});
```

- [ ] **Step 2: Run test — FAIL**
- [ ] **Step 3: Implement `buildBm25Db`**

```typescript
// tools/sde-corpus-mcp/src/bm25-db.ts
import { Database } from "bun:sqlite";
import { tokenize } from "./bm25";
import type { Chunk } from "./chunker";

export function buildBm25Db(chunks: Chunk[], dbPath: string): void {
  const db = new Database(dbPath);
  db.exec(`
    CREATE TABLE chunks (sourceuri TEXT PRIMARY KEY, book TEXT, chapter TEXT, domain TEXT, headingPath TEXT, text TEXT);
    CREATE TABLE terms (term TEXT, sourceuri TEXT, freq INTEGER, PRIMARY KEY (term, sourceuri));
    CREATE TABLE doc_lengths (sourceuri TEXT PRIMARY KEY, length INTEGER);
    CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
    CREATE INDEX idx_terms_term ON terms(term);
    CREATE INDEX idx_chunks_domain ON chunks(domain);
    CREATE INDEX idx_chunks_book ON chunks(book);
  `);

  const insertChunk = db.prepare("INSERT INTO chunks VALUES (?,?,?,?,?,?)");
  const insertTerm = db.prepare("INSERT INTO terms VALUES (?,?,?)");
  const insertLen = db.prepare("INSERT INTO doc_lengths VALUES (?,?)");

  let totalLength = 0;
  const txn = db.transaction(() => {
    for (const c of chunks) {
      insertChunk.run(c.sourceuri, c.book, c.chapter, c.domain, c.headingPath, c.text);
      const tokens = tokenize(c.text);
      insertLen.run(c.sourceuri, tokens.length);
      totalLength += tokens.length;
      const freqs = new Map<string, number>();
      for (const t of tokens) freqs.set(t, (freqs.get(t) ?? 0) + 1);
      for (const [term, freq] of freqs) insertTerm.run(term, c.sourceuri, freq);
    }
    // Meta INSIDE transaction (Audit Concern 4 fix)
    const avgLen = chunks.length > 0 ? totalLength / chunks.length : 0;
    db.prepare("INSERT INTO meta VALUES (?,?)").run("totalDocs", String(chunks.length));
    db.prepare("INSERT INTO meta VALUES (?,?)").run("avgLength", String(avgLen));
  });
  txn();
  db.close();
}
```

- [ ] **Step 4: Run test — PASS**
- [ ] **Step 5: Commit**

```bash
git add tools/sde-corpus-mcp/src/bm25-db.ts tests/sde-corpus-mcp/bm25-db.test.ts
git commit -m "feat: build-time BM25 inverted index to SQLite"
```

---

### Task 6: SQLite-Backed Search Engine with Bulk Query + Dynamic IDF

**Files:**
- Create: `tools/sde-corpus-mcp/src/search-sqlite.ts`
- Test: `tests/sde-corpus-mcp/search-sqlite.test.ts`

**Interfaces:**
- Consumes: `dbPath: string`, `SearchParams`
- Produces: `{ passages: Passage[] }` — identical to `searchBooks`

**Critical design decisions (from Audit Concerns 4 + 5):**
1. Use ONE bulk SQL query (`WHERE term IN (?,?,...)`) — NOT N×M individual queries
2. Compute IDF dynamically at runtime against the domain-filtered candidate count — NOT from global pre-computed values

- [ ] **Step 1: Write failing tests**

```typescript
// tests/sde-corpus-mcp/search-sqlite.test.ts
import { expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildBm25Db } from "../../tools/sde-corpus-mcp/src/bm25-db";
import { searchSqlite } from "../../tools/sde-corpus-mcp/src/search-sqlite";

test("returns best-matching passage via bulk SQL query", () => {
  const dbPath = join(mkdtempSync(join(tmpdir(), "bm25-")), "index.sqlite");
  buildBm25Db([
    { book: "alpha", chapter: "ch01", domain: "test", headingPath: "", sourceuri: "alpha/ch01.md:p1", text: "distributed consensus raft algorithm" },
    { book: "beta", chapter: "ch01", domain: "test", headingPath: "", sourceuri: "beta/ch01.md:p1", text: "cooking recipes pasta sauce" },
  ], dbPath);

  const result = searchSqlite(dbPath, { query: "raft consensus distributed" });
  expect(result.passages.length).toBeGreaterThan(0);
  expect(result.passages[0].book).toBe("alpha");
});

test("domain filter scopes IDF to filtered candidates only", () => {
  const dbPath = join(mkdtempSync(join(tmpdir(), "bm25-")), "index.sqlite");
  buildBm25Db([
    { book: "a", chapter: "ch01", domain: "systems", headingPath: "", sourceuri: "a/ch01.md:p1", text: "raft consensus distributed" },
    { book: "b", chapter: "ch01", domain: "cooking", headingPath: "", sourceuri: "b/ch01.md:p1", text: "raft wooden boat" },
  ], dbPath);

  // When filtering to "systems" domain, IDF is computed against N=1 (one systems doc)
  const result = searchSqlite(dbPath, { query: "raft", domain: "systems" });
  expect(result.passages.length).toBe(1);
  expect(result.passages[0].book).toBe("a");
});
```

- [ ] **Step 2: Run tests — FAIL**

- [ ] **Step 3: Implement `searchSqlite` with bulk query and dynamic IDF**

```typescript
// tools/sde-corpus-mcp/src/search-sqlite.ts
import { Database } from "bun:sqlite";
import { tokenize } from "./bm25";
import type { Passage, SearchParams } from "./search";

const K1 = 1.5;
const B = 0.75;

export function searchSqlite(dbPath: string, params: SearchParams): { passages: Passage[] } {
  const db = new Database(dbPath, { readonly: true });
  const queryTerms = tokenize(params.query);
  if (queryTerms.length === 0) { db.close(); return { passages: [] }; }

  // Build domain/book WHERE clause for candidate filtering
  const filters: string[] = [];
  const filterParams: any[] = [];
  if (params.domain) { filters.push("c.domain = ?"); filterParams.push(params.domain); }
  if (params.books?.length) {
    filters.push(`c.book IN (${params.books.map(() => "?").join(",")})`);
    filterParams.push(...params.books);
  }
  const whereClause = filters.length > 0 ? `AND ${filters.join(" AND ")}` : "";

  // Dynamic IDF: count docs in filtered set (Audit Concern 5 fix)
  const candidateCount = (db.query(
    `SELECT COUNT(*) as n FROM chunks c WHERE 1=1 ${whereClause}`
  ).get(...filterParams) as any).n;

  if (candidateCount === 0) { db.close(); return { passages: [] }; }

  // BULK query: fetch all term frequencies for query terms in candidate docs (Audit Concern 4 fix)
  const termPlaceholders = queryTerms.map(() => "?").join(",");
  const bulkQuery = `
    SELECT t.sourceuri, t.term, t.freq, dl.length
    FROM terms t
    JOIN doc_lengths dl ON dl.sourceuri = t.sourceuri
    JOIN chunks c ON c.sourceuri = t.sourceuri
    WHERE t.term IN (${termPlaceholders}) ${whereClause}
  `;
  const rows = db.query(bulkQuery).all(...queryTerms, ...filterParams) as {
    sourceuri: string; term: string; freq: number; length: number;
  }[];

  // Compute dynamic IDF per term within filtered set
  const dfInSet = new Map<string, number>();
  const docTerms = new Map<string, Map<string, { freq: number; length: number }>>();
  for (const row of rows) {
    // Count distinct docs per term for IDF
    if (!dfInSet.has(row.term)) dfInSet.set(row.term, 0);
    if (!docTerms.has(row.sourceuri)) docTerms.set(row.sourceuri, new Map());
    const doc = docTerms.get(row.sourceuri)!;
    if (!doc.has(row.term)) {
      dfInSet.set(row.term, dfInSet.get(row.term)! + 1);
    }
    doc.set(row.term, { freq: row.freq, length: row.length });
  }

  // Compute average doc length across filtered set
  const avgLenRow = db.query(
    `SELECT AVG(dl.length) as avg FROM doc_lengths dl JOIN chunks c ON c.sourceuri = dl.sourceuri WHERE 1=1 ${whereClause}`
  ).get(...filterParams) as any;
  const avgLen = avgLenRow?.avg || 1;

  // Score documents
  const scores: { sourceuri: string; score: number }[] = [];
  for (const [uri, termMap] of docTerms) {
    let score = 0;
    const docLen = termMap.values().next().value!.length;
    for (const term of queryTerms) {
      const entry = termMap.get(term);
      if (!entry) continue;
      const df = dfInSet.get(term) ?? 0;
      const idf = Math.log(1 + (candidateCount - df + 0.5) / (df + 0.5));
      const norm = entry.freq + K1 * (1 - B + (B * docLen) / avgLen);
      score += idf * ((entry.freq * (K1 + 1)) / norm);
    }
    if (score > 0) scores.push({ sourceuri: uri, score });
  }

  scores.sort((a, b) => b.score - a.score);
  const topN = scores.slice(0, params.limit ?? 10);

  // Fetch full chunk data for top results
  const passages: Passage[] = [];
  for (const { sourceuri, score } of topN) {
    const chunk = db.query("SELECT * FROM chunks WHERE sourceuri = ?").get(sourceuri) as any;
    passages.push({
      book: chunk.book, chapter: chunk.chapter, headingPath: chunk.headingPath,
      passage: chunk.text, sourceuri: chunk.sourceuri, score,
    });
  }

  db.close();
  return { passages };
}
```

- [ ] **Step 4: Run tests — PASS**
- [ ] **Step 5: Commit**

```bash
git add tools/sde-corpus-mcp/src/search-sqlite.ts tests/sde-corpus-mcp/search-sqlite.test.ts
git commit -m "feat: SQLite BM25 search with bulk query and dynamic IDF"
```

---

### Task 7: Wire SQLite Into Build Pipeline & MCP Server (+ TDD Fix)

**Files:**
- Modify: `scripts/ingest-corpus-books.ts`
- Modify: MCP server search handler
- Create: Test setup for SQLite in MCP tests
- Test: `tests/sde-corpus-mcp/mcp-server.test.ts`

**Audit Concern 6 fix:** Write a failing test that the MCP server routes to SQLite BEFORE modifying the server.

- [ ] **Step 1: Add SQLite build to ingest script**

```typescript
// scripts/ingest-corpus-books.ts — append after manifest write:
import { loadCorpus } from "../tools/sde-corpus-mcp/src/corpus";
import { buildBm25Db } from "../tools/sde-corpus-mcp/src/bm25-db";

const corpusDir = process.env.SDE_CORPUS_DIR ?? "docs/corpus";
const corpus = await loadCorpus(corpusDir);
buildBm25Db(corpus.chunks, join(corpusDir, "bm25.sqlite"));
console.log(`BM25 index: ${corpus.chunks.length} chunks -> bm25.sqlite`);
```

- [ ] **Step 2: Run ingest, verify SQLite created**

```bash
MARKER_DIR=/home/justin/projects/CanonClaw/docs/corpus/.RAWS/Corpus_Adds_RAWS \
  bun run scripts/ingest-corpus-books.ts
ls -lh docs/corpus/bm25.sqlite
```

- [ ] **Step 3: Write failing test asserting MCP uses SQLite**

```typescript
// tests/sde-corpus-mcp/mcp-server.test.ts — add:
test("search tool uses SQLite backend", async () => {
  // ... send MCP search request, verify response passages exist
  // The key assertion: the server must NOT import searchBooks from search.ts
});
```

- [ ] **Step 4: Swap MCP server from `searchBooks` to `searchSqlite`**
- [ ] **Step 5: Run full test suite**

Run: `bun test tests/sde-corpus-mcp/`
Expected: ALL PASS.

- [ ] **Step 6: Commit**

```bash
git add scripts/ingest-corpus-books.ts tools/sde-corpus-mcp/src/server.ts \
        tests/sde-corpus-mcp/mcp-server.test.ts
git commit -m "feat: wire SQLite BM25 into build pipeline and MCP server"
```

---

## Completion Contract

- [ ] Task 1: Regex gates hardened + metadata strip
- [ ] Task 2: Backmatter grouping with reset, SWE-agent ch < 50
- [ ] Task 3: Metadata injection, ReAct query passing, consolidated re-ingest
- [ ] Task 4: Path regex + TDD test
- [ ] Phase 1 gate: full suite green
- [ ] Task 5: `buildBm25Db` — raw TF only, no pre-computed IDF
- [ ] Task 6: `searchSqlite` — bulk query, dynamic IDF
- [ ] Task 7: MCP wired to SQLite, failing test first
- [ ] Phase 2 gate: zero runtime tokenization confirmed
- [ ] Final `git log --oneline -10` pasted
