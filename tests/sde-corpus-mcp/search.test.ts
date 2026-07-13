import { describe, expect, test } from "bun:test";
import { join } from "node:path";

const FIXTURE_CORPUS = join(import.meta.dir, "fixtures", "corpus");

describe("searchBooks", () => {
  test("returns the best-matching passage with its citation fields", async () => {
    const { loadCorpus } = await import("../../tools/sde-corpus-mcp/src/corpus");
    const { searchBooks } = await import("../../tools/sde-corpus-mcp/src/search");

    const corpus = await loadCorpus(FIXTURE_CORPUS);
    const { passages } = searchBooks(corpus, { query: "sorted string table merging segments" });

    expect(passages[0]).toMatchObject({
      book: "ddia",
      chapter: "ch03",
      headingPath: "sstables-and-lsm-trees",
      sourceuri: "ddia/ch03.md:p2",
    });
    expect(passages[0]?.passage).toContain("Sorted String Table");
    expect(passages[0]?.score).toBeGreaterThan(0);
  });

  test("restricts candidates to the requested books before scoring", async () => {
    const { loadCorpus } = await import("../../tools/sde-corpus-mcp/src/corpus");
    const { searchBooks } = await import("../../tools/sde-corpus-mcp/src/search");

    const corpus = await loadCorpus(FIXTURE_CORPUS);
    const { passages } = searchBooks(corpus, {
      query: "dependencies point inward toward higher-level policies",
      books: ["ddia"],
    });

    expect(passages.every((p) => p.book === "ddia")).toBe(true);
  });

  test("restricts candidates to the requested domain before scoring", async () => {
    const { loadCorpus } = await import("../../tools/sde-corpus-mcp/src/corpus");
    const { searchBooks } = await import("../../tools/sde-corpus-mcp/src/search");

    const corpus = await loadCorpus(FIXTURE_CORPUS);
    const { passages } = searchBooks(corpus, {
      query: "index sorted merging dependency policies",
      domain: "software-architecture",
    });

    expect(passages.every((p) => p.book === "gentleman")).toBe(true);
    expect(passages.length).toBeGreaterThan(0);
  });
});
