import { describe, expect, test } from "bun:test";

const DOCS = [
  { id: "a", text: "SSTables keep keys sorted so merging segments stays efficient." },
  { id: "b", text: "A hash index maps every key to a byte offset in the log file." },
  { id: "c", text: "Communication is the most important soft skill on a team." },
];

describe("bm25", () => {
  test("ranks the document containing the query terms first", async () => {
    const { buildBm25Index, bm25Search } = await import("../../tools/sde-corpus-mcp/src/bm25");

    const index = buildBm25Index(DOCS);
    const hits = bm25Search(index, "sstables merging", 3);

    expect(hits[0]?.id).toBe("a");
  });

  test("weights a rare term above a frequently-repeated common term (idf)", async () => {
    const { buildBm25Index, bm25Search } = await import("../../tools/sde-corpus-mcp/src/bm25");

    const index = buildBm25Index([
      { id: "rare", text: "SSTables sorted" },
      { id: "common", text: "the the the the the log" },
      { id: "filler", text: "the index" },
    ]);
    const hits = bm25Search(index, "the sstables", 3);

    expect(hits[0]?.id).toBe("rare");
  });
});
