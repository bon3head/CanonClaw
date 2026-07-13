import { describe, expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const MDX = join(import.meta.dir, "fixtures", "gentleman-src", "Chapter07_Clean_Architecture.mdx");

describe("parseMdxChapter", () => {
  test("splits frontmatter metadata from the markdown body", async () => {
    const { parseMdxChapter } = await import("../../tools/sde-corpus-mcp/src/ingest-mdx");

    const parsed = parseMdxChapter(await readFile(MDX, "utf-8"));

    expect(parsed.id).toBe("clean-architecture");
    expect(parsed.order).toBe(7);
    expect(parsed.name).toBe("Clean Architecture");
    expect(parsed.body.startsWith("## The Dependency Rule")).toBe(true);
    expect(parsed.body).not.toContain("titleList");
  });
});

describe("ingestMdxBook", () => {
  test("writes each MDX chapter as ch{order}.md under the book dir", async () => {
    const { ingestMdxBook } = await import("../../tools/sde-corpus-mcp/src/ingest-mdx");
    const { mkdtemp, readFile } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");

    const corpusDir = await mkdtemp(join(tmpdir(), "sde-corpus-"));
    const srcDir = join(import.meta.dir, "fixtures", "gentleman-src");

    const meta = await ingestMdxBook(srcDir, corpusDir, {
      id: "gentleman",
      title: "Gentleman Programming Book",
      author: "Alan Buscaglia",
      domain: "software-architecture",
    });

    expect(meta.chapterCount).toBe(1);

    const written = await readFile(join(corpusDir, "gentleman", "ch07.md"), "utf-8");
    expect(written).toContain("The Dependency Rule");
    expect(written).not.toContain("titleList");
  });
});
