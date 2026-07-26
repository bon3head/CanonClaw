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

  test("skips reference-list entries but keeps sourceuri ordinals tied to source position", async () => {
    const { chunkMarkdown } = await import("../../tools/sde-corpus-mcp/src/chunker");

    const md = [
      "Consistent hashing is a technique that minimizes the number of keys that must be remapped when a server is added or removed.",
      "",
      "[1] Consistent hashing: https://en.wikipedia.org/wiki/Consistent_hashing",
      "",
      "Virtual nodes let a single physical server own several positions on the hash ring, which evens out the key distribution.",
    ].join("\n");

    const chunks = chunkMarkdown(md, {
      book: "system-design-xu",
      chapter: "ch05",
      domain: "system-design",
    });

    // The citation entry is dropped; the third paragraph keeps ordinal p3, not p2.
    expect(chunks.map((c) => c.sourceuri)).toEqual([
      "system-design-xu/ch05.md:p1",
      "system-design-xu/ch05.md:p3",
    ]);
  });

  test("prepends source metadata to chunk text when title is provided", async () => {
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

  test("omits metadata prefix when title is absent", async () => {
    const { chunkMarkdown } = await import("../../tools/sde-corpus-mcp/src/chunker");

    const md = "# Intro\n\nPlain text without metadata.";
    const chunks = chunkMarkdown(md, {
      book: "ddia",
      chapter: "ch01",
      domain: "distributed-systems",
    });
    expect(chunks[0].text).toBe("Plain text without metadata.");
  });
});
