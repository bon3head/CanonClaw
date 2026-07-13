import { describe, expect, test } from "bun:test";
import { join } from "node:path";

const FIXTURE_CORPUS = join(import.meta.dir, "fixtures", "corpus");

describe("readChapter", () => {
  test("returns only the requested section when a heading slug is given", async () => {
    const { readChapter } = await import("../../tools/sde-corpus-mcp/src/read-chapter");

    const result = await readChapter(FIXTURE_CORPUS, {
      book: "ddia",
      chapter: "ch03",
      section: "sstables-and-lsm-trees",
    });

    expect(result.content).toContain("Sorted String Table");
    expect(result.content).not.toContain("additional structure derived");
  });

  test("returns the whole chapter when no section is given", async () => {
    const { readChapter } = await import("../../tools/sde-corpus-mcp/src/read-chapter");

    const result = await readChapter(FIXTURE_CORPUS, { book: "ddia", chapter: "ch03" });

    expect(result.content).toContain("additional structure derived");
    expect(result.content).toContain("Sorted String Table");
  });
});
