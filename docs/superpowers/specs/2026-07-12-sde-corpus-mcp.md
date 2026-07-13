# SDE Corpus MCP — Design Spec (SPEC ONLY)

**Date:** 2026-07-12 · **Status:** DESIGN APPROVED · **Branch:** `feature/tier5-agent-integration`
**Method:** sequential-thinking (6 thoughts) → build-mcp-server skill → this spec.
**Operator directive:** BOOKS/PDFs are the keystone value — the tool must surface chapters, impls, and
details intelligently from premier software-architecture books, and support *adding* PDFs to grow the KB.

**Backing docs:** [`FABLE-2026-07-12-SDE-CORPUS-MCP.md`](../../FABLE-2026-07-12-SDE-CORPUS-MCP.md) (session decision record) ·
source corpus cloned at `docs/claw-research/tmp/SDE-Interview-and-Prep-Roadmap/`.

---

## 1. Problem & intent

The `grounded-architecture-validation` skill grounds agent generation against **one** book (Gentleman Programming).
Operator wants agents (spec-author, implementer, code-quality-reviewer) to query a **corpus of premier SWE/SDE
architecture books** — *System Design Interview* (Xu), *Designing Data-Intensive Applications* (Kleppmann), plus
native roadmap MDs — and receive ranked, **cited** passages at generation time. Books are the keystone; the pipeline
must let any future PDF be dropped in and become queryable.

## 2. Architecture — three decoupled subsystems

| # | Subsystem | Language | Character |
|---|---|---|---|
| 1 | **Ingest pipeline** | Python / marker (GPU) | Out-of-band. Any PDF → per-chapter `.md` + `manifest.json`. Reusable KB-grower. NOT the MCP core. |
| 2 | **Index + search core** | Pure TypeScript, **zero external npm** (§6 non-negotiable) | Deterministic. Chunk → BM25 → ranked passages with `sourceuri`. The TDD-heavy heart. |
| 3 | **MCP server** | Bun + `@modelcontextprotocol/sdk` 1.29.0 | Thin. Local stdio. 2 tools. Only file importing the SDK. |

**Decoupling invariant that makes TDD hermetic:** tests bind to committed **fixtures**
(`tests/fixtures/corpus/`, hand-authored mini-books, deterministic). Runtime binds to `docs/corpus/`
(real converted books). Same code path. → The 600pp GPU conversion never blocks the core build.

## 3. Deployment decisions (from build-mcp-server skill — LOCKED)

- **Deployment model:** local stdio (`bun run tools/sde-corpus-mcp/src/index.ts`). Consumed by CanonClaw agent
  sessions on this machine, reads local files, no cloud API. Not for public distribution.
- **Framework:** official TypeScript SDK (`@modelcontextprotocol/sdk` — installed, v1.29.0).
- **Tool pattern:** one-tool-per-action, 2 tools (surface < 15 actions).
- **Auth:** none. **UI:** none (plain JSON return).

## 4. Tool surface (book-first)

### `search_architecture_books`
```
params: { query: string, domain?: string, books?: string[], limit?: number }
returns: { passages: Array<{ book, chapter, headingPath, passage, sourceuri, score }> }
```
Ranked BM25 passages. `domain`/`books` filter the candidate set before scoring. `headingPath` +
`sourceuri` let an agent cite e.g. `ddia-kleppmann/ch03.md#SSTables`.

### `list_corpus_books`
```
params: none
returns: { books: Array<{ id, title, author, domain, chapterCount }> }
```
Catalog read from `docs/corpus/manifest.json` (written by the ingest pipeline).

### `read_chapter` (harvested from gentleman-book-mcp)
```
params: { book: string, chapter: string, section?: string }
returns: { book, chapter, headingPath?, content }
```
Whole chapter, or one section when `section` (heading slug) given. Direct chapter/impl surfacing —
the operator-keystone access path alongside ranked search.

## 4b. gentleman-book-mcp fold (2026-07-12 amendment)

Prior art: `~/dev/gentleman-book-mcp` (Go, mcp-go, 1625 LOC) — same purpose, single book. Folded in as:
1. **Tool surface harvest:** `read_chapter` with optional section (parser.go `GetSection` pattern).
2. **Chunking harvest:** split on `##` headers, merge paragraphs to ~1000-char chunks (main.go `splitIntoChunks`/`splitLongContent`).
3. **Heading slugs:** lowercase-unicode-hyphen slug (parser.go `generateTagID`) for `headingPath`/section addressing.
4. **Content fold:** the Gentleman Programming Book itself is ingested as a corpus book (MDX → chapter md, frontmatter stripped) — this corpus MCP supersedes the Go server.
5. Deferred: optional-embeddings/graceful-degradation pattern → Stage 2 (external inference banned in core).

## 5. Module boundaries (`tools/sde-corpus-mcp/`)

| File | Responsibility | Deps | TDD |
|---|---|---|---|
| `src/chunker.ts` | markdown → `Chunk[]{id,book,chapter,domain,headingPath,sourceuri,text}` | node/bun builtins | ✔ target #1 |
| `src/bm25.ts` | tokenize + BM25 (k1, b, idf, tf-saturation) | builtins | ✔ target #2 |
| `src/corpus.ts` | walk `docs/corpus/**/*.md` + parse `manifest.json` → catalog + chunks | builtins | ✔ target #3 |
| `src/search.ts` | corpus → chunks → bm25 → ranked passages, domain/book filters | builtins | ✔ target #4 |
| `src/index.ts` | MCP SDK server, registers 2 tools, wires search | **SDK only here** | integration |
| `scripts/ingest-corpus-books.ts` | marker wrapper → per-chapter md + manifest entry | marker (subprocess) | manual/integration |

**Zero-npm-core enforced structurally:** `chunker/bm25/corpus/search` import only `node:*`/`bun`; a test asserts no
other import specifiers appear in those four files. Only `index.ts` may import `@modelcontextprotocol/sdk`.

## 6. sourceuri contract (traceability)

Every chunk carries `sourceuri` = `"{book}/{chapter}.md:p{n}"` (n = paragraph ordinal within chapter).
No anonymous passages. This is the `.facts` traceability hook and the agent-citation format. Chapter files
carry no frontmatter; book/author/domain metadata lives in `docs/corpus/manifest.json` (single source of catalog,
written by ingest, read by `list_corpus_books`).

## 7. Ingest pipeline (marker) — CONSTRAINT-aware

- Isolated env: `uv tool install marker-pdf --python 3.12` (py3.14 has no Pillow wheel → source-build fails on
  missing libjpeg; 3.12 uses prebuilt wheels). NOT a project dep.
- 8GB VRAM ceiling (RTX 3070 Ti): `--batch_multiplier 1`; OOM fallback = CPU or `--disable_image_extraction`.
- Sample-convert Xu ch1-3 as a **quality gate** before the full 600pp×2 run.
- `scripts/ingest-corpus-books.ts` shells `marker_single`, writes `docs/corpus/{book}/chNN.md`, appends the
  book to `manifest.json`. Never writes `.facts` directly.

## 8. Staged facts (SPEC → command → test provenance)

Each fact's `--command` is the verification that proves it (the spec↔test binding).

| id | claim | command (verification) |
|---|---|---|
| `sde-corpus-mcp-01` | `search_architecture_books` returns ranked passages from the corpus | `bun test tests/sde-corpus-mcp/search.test.ts` |
| `sde-corpus-mcp-02` | BM25 index built from `docs/corpus/**/*.md` with **no external inference** | `bun test tests/sde-corpus-mcp/bm25.test.ts tests/sde-corpus-mcp/corpus.test.ts` |
| `sde-corpus-mcp-03` | each chunk carries `sourceuri` `"{book}/{chapter}.md:p{n}"` | `bun test tests/sde-corpus-mcp/chunker.test.ts` |
| `sde-corpus-mcp-04` | `list_corpus_books` returns the catalog from `manifest.json` | `bun test tests/sde-corpus-mcp/corpus.test.ts` |
| `sde-corpus-mcp-05` | search/index core imports **zero external npm** (structural) | `bun test tests/sde-corpus-mcp/no-external-deps.test.ts` |
| `sde-corpus-mcp-06` | `domain` + `books` filters constrain the candidate set before scoring | `bun test tests/sde-corpus-mcp/search.test.ts` |
| `sde-corpus-mcp-07` | MCP server boots over stdio and both tools respond with valid shape | `bun test tests/sde-corpus-mcp/mcp-server.test.ts` |
| `sde-corpus-mcp-08` | `read_chapter` returns whole chapter or one section by heading slug | `bun test tests/sde-corpus-mcp/read-chapter.test.ts` |
| `sde-corpus-mcp-09` | Gentleman Programming Book ingested as corpus book (MDX → chapter md + manifest entry) | `bun test tests/sde-corpus-mcp/ingest-gentleman.test.ts` |

## 9. Non-negotiables (ASH contract binding)

- No impl file before this SPEC is design-approved (✔ this doc).
- `.facts` only via `facts:stage/promote/demote` — never hand-edit.
- TDD Guard strict: every behavior red-first, minimal green, refresh `tdd-guard:report` each step.
- Zero external npm in search/index core (fact -05 enforces).
- Every chunk carries a `sourceuri` (fact -03).
- No `git push` without explicit operator authorization. No `git add -A`.
- Verification-before-completion: no "done" without fresh `bun test` output, facts count, live tool call.

## 10. Execution phases

0. Install marker (`uv --python 3.12`, background).
1. Author this SPEC (✔) → `facts:stage` -01..-07.
2. TDD core against fixtures: chunker → bm25 → corpus → search (guard active).
3. MCP wrapper `src/index.ts` + integration test.
4. `scripts/ingest-corpus-books.ts`; sample-convert Xu ch1-3 (quality gate).
5. Full-convert both books (background GPU); commit `docs/corpus/`.
6. Register in `.mcp.json`; boot-test tool returns real DDIA passage.
7. `facts:promote` on green; verification-before-completion; commit (NO push).
