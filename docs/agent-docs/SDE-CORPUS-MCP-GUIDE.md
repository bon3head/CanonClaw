# SDE Corpus MCP — Table of Contents & Invocation Methodology

**Status:** LIVE. Registered in `.mcp.json` as `sde-corpus`; tools surface as `mcp__sde-corpus__*`.
**Spec:** [`docs/superpowers/specs/2026-07-12-sde-corpus-mcp.md`](../superpowers/specs/2026-07-12-sde-corpus-mcp.md)
**Facts:** `sde-corpus-mcp-01..09`, all `@implemented`.
**Code:** `tools/sde-corpus-mcp/src/` · **Tests:** `tests/sde-corpus-mcp/` · **Corpus:** `docs/corpus/`

---

## 1. What this is, and why it exists

A **local, zero-inference BM25 index over premier software-architecture books.** Agents ask a
question, get back ranked passages, each carrying a `sourceuri` they can cite. No embeddings, no
vector DB, no GPU, no network, no API key, no cost. It supersedes the single-book `gentleman-book`
Go server (`~/dev/gentleman-book-mcp`), whose book is now just one of four corpus entries.

**The point:** ground architectural claims in what the books actually say, with a citation, instead
of in model recall. `grounded-architecture-validation` treats it as the **Architecture Theory** tier
of the evidence-strength order (below local source, beside/above the web).

**Cost posture:** the corpus is free and local. Perplexity is not. **Query the corpus first for
anything a book already settles** (consistency models, replication, indexing, layering, caching,
rate limiting). Reach for the web only for things books can't know: current versions, CVEs, live
API surfaces, market/prior-art.

### Zero-npm core (structural invariant)
`chunker.ts`, `bm25.ts`, `corpus.ts`, `search.ts` import **only** `node:*` and each other.
`no-external-deps.test.ts` (fact `-05`) asserts it by scanning import specifiers. Only `index.ts`
imports the MCP SDK + zod. Do not add a dependency to the core to "improve" ranking.

---

## 2. The corpus — 56 chapters, 4 books

Chapters map **1-1 onto the printed books**. `chNN` IS the printed chapter number — you can cite
`ddia/ch07` and it is genuinely Kleppmann's chapter 7.

### `ddia` — *Designing Data-Intensive Applications*, Martin Kleppmann
**domain:** `distributed-systems` · 12 chapters

| id | chapter | reach for it when |
|---|---|---|
| `ch01` | Reliable, Scalable, and Maintainable Applications | defining reliability/scalability/maintainability; percentiles vs averages |
| `ch02` | Data Models and Query Languages | relational vs document vs graph; schema-on-read; Cypher/SPARQL/Datalog |
| `ch03` | Storage and Retrieval | **LSM-trees, SSTables, B-trees, compaction**, indexes, OLTP vs OLAP, column stores |
| `ch04` | Encoding and Evolution | Avro/Thrift/Protobuf, **schema evolution**, backward/forward compat, RPC vs message-passing |
| `ch05` | Replication | leader/follower, sync vs async, **replication lag**, read-your-writes, multi-leader, leaderless/quorums |
| `ch06` | Partitioning | key-range vs hash partitioning, hot spots, secondary indexes, **rebalancing**, request routing |
| `ch07` | Transactions | **ACID**, isolation levels, snapshot isolation, lost updates, **write skew**, 2PL, **SSI** |
| `ch08` | The Trouble with Distributed Systems | unreliable networks/clocks, process pauses, **partial failure**, Byzantine faults, system models |
| `ch09` | Consistency and Consensus | **linearizability**, ordering/causality, total order broadcast, **2PC**, consensus, ZooKeeper |
| `ch10` | Batch Processing | Unix philosophy, **MapReduce**, joins, dataflow engines, graph processing |
| `ch11` | Stream Processing | event streams, **partitioned logs**, CDC, event sourcing, stream joins, exactly-once |
| `ch12` | The Future of Data Systems | data integration, **unbundling the database**, end-to-end argument, correctness, ethics |

### `system-design-xu` — *System Design Interview*, Alex Xu
**domain:** `system-design` · 16 chapters

| id | chapter | reach for it when |
|---|---|---|
| `ch01` | Scale From Zero to Millions of Users | the whole scaling arc: LB, replication, cache, CDN, sharding |
| `ch02` | Back-of-the-Envelope Estimation | capacity math, QPS/storage estimates, power-of-two table |
| `ch03` | A Framework for System Design Interviews | the 4-step design method |
| `ch04` | Design a Rate Limiter | **token bucket, leaky bucket, sliding window**, distributed counters |
| `ch05` | Design Consistent Hashing | **hash ring, virtual nodes**, rebalancing |
| `ch06` | Design a Key-Value Store | CAP, quorum (N/W/R), vector clocks, Merkle trees, gossip |
| `ch07` | Design a Unique ID Generator | **snowflake**, ticket server, clock skew |
| `ch08` | Design a URL Shortener | hash vs base62, collision handling |
| `ch09` | Design a Web Crawler | BFS frontier, politeness, dedup, traps |
| `ch10` | Design a Notification System | fan-out, retries, dedup, rate limiting |
| `ch11` | Design a News Feed System | **fan-out on write vs read**, hot-key/celebrity problem |
| `ch12` | Design a Chat System | **WebSocket**, presence, message ordering/sync |
| `ch13` | Design a Search Autocomplete | **trie**, prefix cache, sharded tries |
| `ch14` | Design YouTube | video pipeline, transcoding, CDN, adaptive streaming |
| `ch15` | Design Google Drive | block storage, dedup, delta sync, conflict resolution |
| `ch16` | The Learning Continues | pointers/further reading |

### `gentleman` — *Gentleman Programming Book*, Alan Buscaglia
**domain:** `software-architecture` · 19 chapters. Ingested from MDX; `chNN` = frontmatter `order`.

| id | chapter | id | chapter |
|---|---|---|---|
| `ch01` | Clean Agile | `ch11` | Front End Radar |
| `ch02` | Communication First and Foremost | `ch12` | Angular: Mastering the Framework |
| `ch03` | **Hexagonal Architecture** (ports & adapters) | `ch13` | Barrels |
| `ch04` | GoLang | `ch14` | FrontEnd History |
| `ch05` | NVIM Gentleman Guide | `ch15` | AI-Driven Development with Claude Code |
| `ch06` | Algorithms the Gentleman Way | `ch16` | The Definitive Frontend Developer Manual |
| `ch07` | **Mastering Clean Architecture** | `ch17` | Soft Skills and Leadership |
| `ch08` | Clean Architecture in the Front End | `ch18` | **Software Architecture** |
| `ch09` | Mastering React | `ch19` | AI Orchestration Patterns |
| `ch10` | TypeScript | | |

### `sde-roadmap` — *SDE Interview and Prep Roadmap*, aasthas2022
**domain:** `interview-prep` · 9 flat documents (NOT chapters — see §7 caveat).
`arrays` · `linkedlist` · `two-pointer-algo` · `sliding-window-algo` · `database-interview-prep-guide` ·
`restfularchitecture` · `microservices` · `git` · `readme` (the full roadmap checklist).

---

## 3. Tools

### `search_architecture_books` — the default entry point
```
{ query: string, domain?: string, books?: string[], limit?: number }
-> { passages: [{ book, chapter, headingPath, passage, sourceuri, score }] }
```
Ranked BM25 over paragraph chunks. `domain` and `books` **filter candidates before scoring** — a
scoped query is not just tidier, it changes the ranking.

### `read_chapter` — pull the full context around a hit
```
{ book: string, chapter: string, section?: string }
-> { book, chapter, section?, content }
```
Whole chapter, or one section by its **heading slug**. The slug is exactly the `headingPath` that
`search_architecture_books` handed you.

### `list_corpus_books`
```
{} -> { books: [{ id, title, author, domain, chapterCount }] }
```
Use it to discover ids at runtime rather than hardcoding them.

---

## 4. Invocation methodology

### The loop: **search → read → cite**
1. **`search_architecture_books`** with a *concept-rich* query. Scope it if you know the territory.
2. Read the returned passages. If one is the right neighbourhood but too thin, take its
   `book` + `chapter` + `headingPath` and
3. **`read_chapter`** with `section: <headingPath>` for the full argument, or omit `section` for the
   whole chapter when you need the surrounding context.
4. **Cite the `sourceuri`** in whatever you write (ADR, ledger, spec, review comment).

### Query shaping — BM25 is lexical, not semantic
There is no embedding model. The index matches **words**, weighted by rarity (idf) and normalized by
passage length. That has direct consequences:

- **Use the book's vocabulary, not your paraphrase.** "write skew" hits; "two transactions stepping
  on each other" does not. "fan-out on write" hits; "push model for feeds" is weaker.
- **Load the query with rare, technical terms.** Rare terms carry the score. `SSTable`, `linearizable`,
  `quorum`, `hexagonal`, `snowflake`, `token bucket`. Generic words contribute almost nothing.
- **Longer queries are fine.** Extra concept words help; there is no token cost worth optimizing.
- **If a query misses, re-shape it with different jargon** — don't conclude the book is silent.
  One re-shape, then widen (drop the `books` filter) before you abstain.

### Scoping — `books` / `domain`
Scope when the question is clearly one book's territory. It removes cross-book noise:

| Question shape | Scope |
|---|---|
| storage engines, consistency, replication, partitioning, streams | `books: ["ddia"]` |
| "how do I design X at scale", capacity math, concrete systems | `books: ["system-design-xu"]` |
| layering, hexagonal/clean architecture, front-end structure | `books: ["gentleman"]` |
| algorithms, data structures, REST, git | `books: ["sde-roadmap"]` |
| theory + practice on the same idea | `books: ["ddia", "system-design-xu"]` |
| unsure | no filter — let BM25 rank across all four |

`domain` is the coarser lever: `distributed-systems` · `system-design` · `software-architecture` ·
`interview-prep`.

### Citation discipline (non-negotiable)
Every chunk carries a `sourceuri` of the form `{book}/{chapter}.md:p{n}`, where `n` is the paragraph
ordinal **in the source file** — stable, and it does not shift when the indexer skips a paragraph.
**Cite it. Never paraphrase a book uncited.** An uncited "DDIA says…" is model recall wearing a
costume, which is exactly what this server exists to eliminate.

### Worked example
```
search_architecture_books { query: "serializable snapshot isolation write skew", books: ["ddia"] }
  -> ddia/ch07.md:p177  #characterizing-write-skew
read_chapter { book: "ddia", chapter: "ch07", section: "characterizing-write-skew" }
  -> full section
cite: ddia/ch07.md:p177
```

### Failure handling (mirrors the skill's abstention guard)
Tool returns no passages → **one** re-shaped query (different jargon, or drop the filter) → if still
empty, **record the abstention and say the corpus is silent.** Do not upgrade an empty result into a
confident answer from memory. Do not retry across turns.

---

## 5. Chapter recovery methodology (how a PDF becomes 1-1 chapters)

This is the part that is easy to get wrong and was gotten wrong twice. Marker promotes *ordinary
section headers* to `#`, so **splitting on every top-level heading shreds a book** — Xu became 216
fragments, DDIA became 216 fragments. `splitIntoChapters` therefore tries three strategies, most
reliable first (`tools/sde-corpus-mcp/src/split-book.ts`):

1. **Declared chapter titles** (`SplitOptions.chapterTitles` + `endAt`) — the book spec lists its
   chapter titles in print order, and the heading at which the chapters stop (`"Glossary"`).
   **Required for O'Reilly-style books** (DDIA), whose chapter headings are typographically identical
   to their section headings — *nothing in the markdown distinguishes them*, so only the contents
   page knows. Chapter number = position in the declared list.
2. **The book's own `# CHAPTER N: ...` markers** — self-describing books (Xu). The chapter number is
   taken **from the book**, so `ch15` is genuinely chapter 15.
3. **Every top-level heading** — last resort, for material with no chapter structure to recover.

**Gotcha that cost a cycle:** marker injects page anchors into headings —
`# <span id="page-24-0"></span>**Replication**`. `cleanTitle` strips HTML tags *and* emphasis before
matching, otherwise declared titles silently fail to match (6 of DDIA's 12 chapters went missing).

**Index quality:** numbered reference entries (`[1] Consistent hashing: https://…`) are **skipped at
index time**. They are short and keyword-dense — precisely what BM25 rewards — so they were
outranking the prose that explains the concept. Paragraph ordinals still count skipped paragraphs,
so `sourceuri` stays honest.

---

## 6. Growing the KB — adding a new PDF

The pipeline is reusable by design. Drop a PDF in, it becomes queryable.

```bash
# 1. Convert (GPU; ~2 min for a 600pp book on an 8GB 3070 Ti)
marker_single "<book>.pdf" --output_dir <dir> --disable_image_extraction \
  --output_format markdown --disable_tqdm

# 2. Declare the book in tools/sde-corpus-mcp/src/build-corpus.ts -> PDF_BOOKS
#    { id, title, author, domain, markerName, split? }
#    markerName = the filename marker derives from the PDF (its basename).
#    Inspect the converted .md headings FIRST:
#      - has `# CHAPTER N:` markers?      -> no `split` needed
#      - plain-heading chapters (O'Reilly)-> split: { chapterTitles: [...], endAt: "Glossary" }

# 3. Fold in + rewrite the manifest
MARKER_DIR=<dir> bun run scripts/ingest-corpus-books.ts

# 4. VERIFY 1-1 before trusting it
for f in docs/corpus/<id>/*.md; do printf "%-7s " "$(basename $f .md)"; head -1 "$f"; done
```
Step 4 is not optional. A silently over-fragmented book still *answers queries* — it just answers
them with meaningless chapter numbers and an unusable `read_chapter`.

marker install: `uv tool install marker-pdf --python 3.12` (py3.14 has no Pillow wheel → source build
→ fails on missing libjpeg).

**Licensing:** `docs/corpus/ddia/` and `docs/corpus/system-design-xu/` are **gitignored** — full text
of commercial copyrighted books. They rebuild from the PDFs. `gentleman` + `sde-roadmap` are tracked
(open-licensed). Keep any new commercial book out of git the same way.

---

## 7. Known caveats (honest)

- **`sde-roadmap.chapterCount` is a misnomer.** Its 9 entries are flat documents, not chapters. The
  manifest field is `chapterCount` across the schema, fact `-04`, and four tests; renaming is a real
  refactor for a naming nit. Read it as "entries" for that book.
- **`sde-roadmap` titles are raw.** `readme` carries an HTML `<span style=...>` and `two-pointer-algo`
  a stray `###` — they're copied verbatim from the source repo, not cleaned. Cosmetic only; search is
  unaffected (chunker skips heading blocks).
- **Chunks are paragraphs.** A passage that spans a paragraph break returns as the better-matching
  half. Follow the hit with `read_chapter` when you need the whole argument.
- **BM25 is lexical.** See §4 query shaping. There is no semantic fallback, by design (fact `-02`:
  no external inference).
