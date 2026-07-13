import { describe, expect, test } from "bun:test";
import { join } from "node:path";

const FIXTURE_CORPUS = join(import.meta.dir, "fixtures", "corpus");

describe("loadCorpus", () => {
  test("returns the book catalog from manifest.json", async () => {
    const { loadCorpus } = await import("../../tools/sde-corpus-mcp/src/corpus");

    const corpus = await loadCorpus(FIXTURE_CORPUS);

    expect(corpus.books).toEqual([
      {
        id: "ddia",
        title: "Designing Data-Intensive Applications",
        author: "Martin Kleppmann",
        domain: "distributed-systems",
        chapterCount: 1,
      },
      {
        id: "gentleman",
        title: "Gentleman Programming Book",
        author: "Alan Buscaglia",
        domain: "software-architecture",
        chapterCount: 1,
      },
    ]);
  });

  test("chunks every chapter file, carrying domain from the manifest", async () => {
    const { loadCorpus } = await import("../../tools/sde-corpus-mcp/src/corpus");

    const corpus = await loadCorpus(FIXTURE_CORPUS);
    const sstable = corpus.chunks.find((c) => c.text.includes("Sorted String Table"));

    expect(sstable).toMatchObject({
      book: "ddia",
      chapter: "ch03",
      domain: "distributed-systems",
      headingPath: "sstables-and-lsm-trees",
      sourceuri: "ddia/ch03.md:p2",
    });
  });
});
