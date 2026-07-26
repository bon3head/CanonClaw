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

  test("splits DDIA on its declared chapter titles, 1-1 with the printed book", async () => {
    const { buildCorpus } = await import("../../tools/sde-corpus-mcp/src/build-corpus");
    const { mkdir, writeFile } = await import("node:fs/promises");

    const corpusDir = await mkdtemp(join(tmpdir(), "corpus-"));
    const markerDir = await mkdtemp(join(tmpdir(), "marker-"));

    const name = "Designing Data Intensive Applications by Martin Kleppmann";
    await mkdir(join(markerDir, name), { recursive: true });
    await writeFile(
      join(markerDir, name, `${name}.md`),
      [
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
      ].join("\n"),
    );

    const books = await buildCorpus({ corpusDir, gentlemanSrc: "", roadmapSrc: "", markerDir });

    // DDIA prints Replication as chapter 5 and Partitioning as chapter 6. The corpus must use
    // the PRINTED numbers, not the position among whichever chapters this fixture contains.
    expect(books.find((b) => b.id === "ddia")?.chapterCount).toBe(2);
    const ch05 = await readFile(join(corpusDir, "ddia", "ch05.md"), "utf-8");
    expect(ch05).toContain("called a replica"); // "Leaders and Followers" is a section of ch05
    expect(ch05).not.toContain("Back matter"); // the glossary ends the book
    expect(await readFile(join(corpusDir, "ddia", "ch06.md"), "utf-8")).toContain("Partitioning");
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

  test("resolves paper source dir with Marker's sanitized directory name", async () => {
    // We need to import the internal helper if it's exported, or test it via buildCorpus.
    // The prompt says "implement the resolveMarkerOutputDir helper in build-corpus.ts".
    const { resolveMarkerOutputDir } = await import("../../tools/sde-corpus-mcp/src/build-corpus");
    const result = resolveMarkerOutputDir(
      "/tmp/fake-raws",
      "Reflexion--Shinn_et_al_2023_arXiv_2303_11366_NeurIPS_2023",
    );
    await expect(result).rejects.toThrow(/Tried:.*Reflexion--Shinn/s);
  });

  test("preserves existing corpus books absent from markerDir", async () => {
    const { buildCorpus } = await import("../../tools/sde-corpus-mcp/src/build-corpus");
    const { mkdir, writeFile } = await import("node:fs/promises");
    const { mkdtemp } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");

    const corpusDir = await mkdtemp(join(tmpdir(), "corpus-"));
    const markerDir = await mkdtemp(join(tmpdir(), "marker-"));

    // Pre-seed corpusDir with ddia
    await mkdir(join(corpusDir, "ddia"));
    await writeFile(join(corpusDir, "ddia", "ch01.md"), "# Chapter 1");

    const result = await buildCorpus({ corpusDir, gentlemanSrc: "", roadmapSrc: "", markerDir });
    const ids = result.map((b) => b.id);
    expect(ids).toContain("ddia");
    const ddia = result.find((b) => b.id === "ddia")!;
    expect(ddia.chapterCount).toBeGreaterThan(0);
  });

  test("normalizes consecutive underscores in marker name resolution", async () => {
    // Simulates a markerName like "Paper: The Future" which produces
    // "Paper__The_Future" without underscore collapse
    const { resolveMarkerOutputDir } = await import("../../tools/sde-corpus-mcp/src/build-corpus");
    const { mkdtempSync, mkdirSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");

    const rawsDir = mkdtempSync(join(tmpdir(), "raws-"));
    // Create a directory with single underscores (Marker's actual output)
    mkdirSync(join(rawsDir, "Paper_The_Future"));

    // The markerName has characters that become double underscores
    const resolved = await resolveMarkerOutputDir(rawsDir, "Paper: The Future");
    expect(resolved).toBe(join(rawsDir, "Paper_The_Future"));
  });
});
