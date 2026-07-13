import { describe, expect, test } from "bun:test";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

describe("buildCorpus", () => {
  test("writes a manifest describing every ingested book", async () => {
    const { buildCorpus } = await import("../../tools/sde-corpus-mcp/src/build-corpus");

    const corpusDir = await mkdtemp(join(tmpdir(), "corpus-"));

    const books = await buildCorpus({
      corpusDir,
      gentlemanSrc: join(import.meta.dir, "fixtures", "gentleman-src"),
      roadmapSrc: "",
      markerDir: "",
    });

    expect(books).toEqual([
      {
        id: "gentleman",
        title: "Gentleman Programming Book",
        author: "Alan Buscaglia",
        domain: "software-architecture",
        chapterCount: 1,
      },
    ]);

    const manifest = JSON.parse(await readFile(join(corpusDir, "manifest.json"), "utf-8"));
    expect(manifest.books).toEqual(books);
  });

  test("folds a marker-converted PDF book into the corpus when it is on disk", async () => {
    const { buildCorpus } = await import("../../tools/sde-corpus-mcp/src/build-corpus");
    const { mkdir, writeFile } = await import("node:fs/promises");

    const corpusDir = await mkdtemp(join(tmpdir(), "corpus-"));
    const markerDir = await mkdtemp(join(tmpdir(), "marker-"));

    const name = "System Design Interview by Alex Xu";
    await mkdir(join(markerDir, name), { recursive: true });
    await writeFile(
      join(markerDir, name, `${name}.md`),
      "# **Scale From Zero**\n\nStart with a single server.\n",
    );

    const books = await buildCorpus({
      corpusDir,
      gentlemanSrc: "",
      roadmapSrc: "",
      markerDir,
    });

    expect(books).toEqual([
      {
        id: "system-design-xu",
        title: "System Design Interview",
        author: "Alex Xu",
        domain: "system-design",
        chapterCount: 1,
      },
    ]);
    expect(await readFile(join(corpusDir, "system-design-xu", "ch01.md"), "utf-8")).toContain(
      "single server",
    );
  });

  test("folds the roadmap's native markdown in as one book", async () => {
    const { buildCorpus } = await import("../../tools/sde-corpus-mcp/src/build-corpus");
    const { mkdir, writeFile } = await import("node:fs/promises");

    const corpusDir = await mkdtemp(join(tmpdir(), "corpus-"));
    const roadmapSrc = await mkdtemp(join(tmpdir(), "roadmap-"));

    await mkdir(join(roadmapSrc, "Algorithms"), { recursive: true });
    await writeFile(
      join(roadmapSrc, "Algorithms", "Two-Pointer-Algo.md"),
      "## Two Pointer\n\nUse two indices converging from both ends.\n",
    );

    const books = await buildCorpus({ corpusDir, gentlemanSrc: "", roadmapSrc, markerDir: "" });

    expect(books).toEqual([
      {
        id: "sde-roadmap",
        title: "SDE Interview and Prep Roadmap",
        author: "aasthas2022",
        domain: "interview-prep",
        chapterCount: 1,
      },
    ]);
    expect(
      await readFile(join(corpusDir, "sde-roadmap", "two-pointer-algo.md"), "utf-8"),
    ).toContain("two indices converging");
  });
});
