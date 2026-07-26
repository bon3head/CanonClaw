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

  test("splits on chapter titles declared by the spec, ignoring section and back-matter headings", async () => {
    const { splitIntoChapters } = await import("../../tools/sde-corpus-mcp/src/split-book");

    // O'Reilly books (DDIA) print chapter titles as plain headings, indistinguishable from
    // section headings. Only the book's contents page knows which headings are chapters.
    const md = [
      "# **Preface**",
      "",
      "Front matter.",
      "",
      "# **Replication**",
      "",
      "Replication means keeping a copy of the same data on several machines.",
      "",
      "# **Leaders and Followers**",
      "",
      "Each node that stores a copy of the database is called a replica.",
      "",
      "# **Partitioning**",
      "",
      "For very large datasets, replication alone is not sufficient.",
      "",
      "# **Glossary**",
      "",
      "Back matter.",
    ].join("\n");

    const chapters = splitIntoChapters(md, {
      chapterTitles: ["Replication", "Partitioning"],
      endAt: "Glossary",
    });

    // Declared titles start chapters; "Leaders and Followers" is a section of ch01; the preface
    // is not a chapter; the glossary ends the book.
    expect(chapters.map((c) => c.chapter)).toEqual(["ch01", "ch02"]);
    expect(chapters[0]?.body).toContain("called a replica");
    expect(chapters[1]?.title).toBe("Partitioning");
    expect(chapters[1]?.body).not.toContain("Back matter");
  });

  test("matches a declared title through the page anchors marker injects into headings", async () => {
    const { splitIntoChapters } = await import("../../tools/sde-corpus-mcp/src/split-book");

    // Marker emits page anchors inside headings: `# <span id="page-24-0"></span>Replication`.
    const md = [
      '# <span id="page-24-0"></span>**Replication**',
      "",
      "Replication means keeping a copy of the same data on several machines.",
    ].join("\n");

    const chapters = splitIntoChapters(md, { chapterTitles: ["Replication"] });

    expect(chapters).toHaveLength(1);
    expect(chapters[0]).toMatchObject({ chapter: "ch01", title: "Replication" });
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

  test("groups backmatter headings into a single trailing chapter", async () => {
    const { splitIntoChapters } = await import("../../tools/sde-corpus-mcp/src/split-book");

    const markdown = [
      "# Introduction",
      "Main content.",
      "",
      "# Methods",
      "Methodology.",
      "",
      "# References",
      "[1] Smith et al.",
      "",
      "# Appendix A: Prompts",
      "Prompt template.",
      "",
      "# Appendix B: Benchmarks",
      "Benchmark table.",
    ].join("\n");

    const chapters = splitIntoChapters(markdown);
    expect(chapters.length).toBe(3);
    expect(chapters[2].title).toBe("References");
    expect(chapters[2].body).toContain("Appendix A");
    expect(chapters[2].body).toContain("Appendix B");
  });

  test("resets backmatter flag when a non-backmatter H1 follows appendices", async () => {
    const { splitIntoChapters } = await import("../../tools/sde-corpus-mcp/src/split-book");

    const markdown = [
      "# Introduction",
      "Core content.",
      "",
      "# Appendix A",
      "Appendix text.",
      "",
      "# Extended Results",
      "This is real content, not backmatter.",
    ].join("\n");

    const chapters = splitIntoChapters(markdown);
    expect(chapters.length).toBe(3);
    expect(chapters[2].title).toBe("Extended Results");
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
