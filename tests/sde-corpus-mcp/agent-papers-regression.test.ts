import { beforeAll, describe, expect, test } from "bun:test";
import { join } from "node:path";
import { type Corpus, loadCorpus } from "../../tools/sde-corpus-mcp/src/corpus";
import { searchSqlite } from "../../tools/sde-corpus-mcp/src/search-sqlite";

describe("Agent papers regression checks", () => {
  let corpus: Corpus;
  const corpusDir = join(process.cwd(), "docs/corpus");
  const dbPath = join(corpusDir, "bm25.sqlite");

  beforeAll(async () => {
    corpus = await loadCorpus(corpusDir);
  });

  test("Gate 0: 13 books expected (4 baseline + 9 papers)", () => {
    expect(corpus.books.length).toBe(13);
  });

  const testQueries = [
    { query: "verbal reinforcement learning actor critic", expectedBook: "paper-reflexion" },
    { query: "virtual context management context window interrupts", expectedBook: "paper-memgpt" },
    {
      query: "tree of thoughts deliberate problem solving breadth first",
      expectedBook: "paper-tot",
    },
    {
      query: "cognitive architectures language agents working memory",
      expectedBook: "paper-coala",
    },
    {
      query: "agent computer interfaces ACI software engineering",
      expectedBook: "paper-swe-agent",
    },
    { query: "synergizing reasoning acting language models", expectedBook: "paper-react" },
    { query: "multi-agent conversation autogen llm applications", expectedBook: "paper-autogen" },
    { query: "agent workflow memory reusable workflows", expectedBook: "paper-awm" },
    {
      query: "survey autonomous agents LLM planning memory tools",
      expectedBook: "paper-llm-survey",
    },
  ];

  for (const { query, expectedBook } of testQueries) {
    test(`Query: "${query}" -> ${expectedBook}`, () => {
      const res = searchSqlite(dbPath, { query, domain: "agent-systems" });

      expect(res.passages.length).toBeGreaterThan(0);
      const p = res.passages[0];

      expect(p.book).toBe(expectedBook);
      expect(p.sourceuri).toMatch(/^paper-[a-z0-9-]+\/ch\d+\.md:p\d+$/);

      const passageText = p.passage;
      const rawText = passageText.replace(/^\[Source:[^\]]*\]\n?/, "");

      expect(rawText).not.toMatch(/^\s*(?:\[\s*\d+\s*\]|\d+\.)\s/m);

      const words = rawText.split(/\s+/).filter((w) => w.length > 0);
      expect(words.length).toBeGreaterThanOrEqual(25);

      const latexCount = rawText.match(/\$[^$]+\$/g)?.length || 0;
      const latexDensity = latexCount / words.length;
      expect(latexDensity).toBeLessThan(0.4);
    });
  }
});
