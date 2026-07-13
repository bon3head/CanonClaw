import { describe, expect, test } from "bun:test";

describe("splitIntoChapters", () => {
  test("splits on the book's own CHAPTER markers, numbering chapters 1-1 with the book", async () => {
    const { splitIntoChapters } = await import("../../tools/sde-corpus-mcp/src/split-book");

    const md = [
      "# **SYSTEM DESIGN INTERVIEW**",
      "",
      "Front matter that precedes chapter one.",
      "",
      "# **CHAPTER 1: SCALE FROM ZERO TO MILLIONS OF USERS**",
      "",
      "Start with a single server.",
      "",
      "# **Load balancer**",
      "",
      "A load balancer evenly distributes traffic.",
      "",
      "# **CHAPTER 15: DESIGN GOOGLE DRIVE**",
      "",
      "Google Drive is a file storage service.",
    ].join("\n");

    const chapters = splitIntoChapters(md);

    // Only real CHAPTER markers become chapters; `# Load balancer` is a section inside ch01.
    expect(chapters.map((c) => c.chapter)).toEqual(["ch01", "ch15"]);
    expect(chapters[0]?.title).toBe("CHAPTER 1: SCALE FROM ZERO TO MILLIONS OF USERS");
    expect(chapters[0]?.body).toContain("load balancer evenly distributes");
    expect(chapters[1]?.title).toBe("CHAPTER 15: DESIGN GOOGLE DRIVE");
  });

  test("splits a converted book on top-level headings, stripping bold markers from titles", async () => {
    const { splitIntoChapters } = await import("../../tools/sde-corpus-mcp/src/split-book");

    const md = [
      "# **Cache**",
      "",
      "A cache is a temporary storage area.",
      "",
      "## **Cache tier**",
      "",
      "The cache tier is a temporary data store layer.",
      "",
      "# **Database scaling**",
      "",
      "Vertical scaling adds more power to a server.",
    ].join("\n");

    const chapters = splitIntoChapters(md);

    expect(chapters).toHaveLength(2);
    expect(chapters[0]).toMatchObject({ chapter: "ch01", title: "Cache" });
    expect(chapters[0]?.body).toContain("Cache tier");
    expect(chapters[1]).toMatchObject({ chapter: "ch02", title: "Database scaling" });
  });
});

describe("ingestMarkerBook", () => {
  test("writes one chapter file per top-level heading of a converted book", async () => {
    const { ingestMarkerBook } = await import("../../tools/sde-corpus-mcp/src/split-book");
    const { mkdtemp, readFile, writeFile } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");

    const dir = await mkdtemp(join(tmpdir(), "marker-"));
    const markerMd = join(dir, "book.md");
    await writeFile(
      markerMd,
      "# **Cache**\n\nA cache is a temporary storage area.\n\n# **Scaling**\n\nVertical scaling adds power.\n",
    );

    const corpusDir = await mkdtemp(join(tmpdir(), "corpus-"));
    const meta = await ingestMarkerBook(markerMd, corpusDir, {
      id: "xu",
      title: "System Design Interview",
      author: "Alex Xu",
      domain: "system-design",
    });

    expect(meta.chapterCount).toBe(2);
    expect(await readFile(join(corpusDir, "xu", "ch01.md"), "utf-8")).toContain(
      "temporary storage area",
    );
  });

  test("returns null when the converted book is not on disk yet", async () => {
    const { ingestMarkerBookIfPresent } = await import("../../tools/sde-corpus-mcp/src/split-book");
    const { mkdtemp } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");

    const corpusDir = await mkdtemp(join(tmpdir(), "corpus-"));

    const meta = await ingestMarkerBookIfPresent(join(corpusDir, "nope.md"), corpusDir, {
      id: "xu",
      title: "System Design Interview",
      author: "Alex Xu",
      domain: "system-design",
    });

    expect(meta).toBeNull();
  });
});
