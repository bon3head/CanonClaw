import { describe, expect, test } from "bun:test";

describe("chunkMarkdown", () => {
  test("assigns sourceuri in {book}/{chapter}.md:p{n} form, 1-based per paragraph", async () => {
    const { chunkMarkdown } = await import("../../tools/sde-corpus-mcp/src/chunker");

    const md = "First paragraph body.\n\nSecond paragraph body.";
    const chunks = chunkMarkdown(md, {
      book: "ddia",
      chapter: "ch03",
      domain: "distributed-systems",
    });

    expect(chunks.map((c) => c.sourceuri)).toEqual(["ddia/ch03.md:p1", "ddia/ch03.md:p2"]);
  });

  test("tags each chunk with the slug of the nearest preceding heading", async () => {
    const { chunkMarkdown } = await import("../../tools/sde-corpus-mcp/src/chunker");

    const md = [
      "## Storage and Retrieval",
      "",
      "An index is an additional structure derived from the primary data.",
      "",
      "## SSTables and LSM-Trees",
      "",
      "We call this format Sorted String Table, or SSTable for short.",
    ].join("\n");

    const chunks = chunkMarkdown(md, {
      book: "ddia",
      chapter: "ch03",
      domain: "distributed-systems",
    });

    expect(chunks.map((c) => c.headingPath)).toEqual([
      "storage-and-retrieval",
      "sstables-and-lsm-trees",
    ]);
  });
});
