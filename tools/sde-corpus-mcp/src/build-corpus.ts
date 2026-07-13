import { existsSync } from "node:fs";
import { copyFile, mkdir, readdir, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { ingestMdxBook, type IngestedBook } from "./ingest-mdx";
import { ingestMarkerBookIfPresent, type SplitOptions } from "./split-book";

/**
 * The PDF books marker converts, keyed by the filename marker derives from the PDF.
 *
 * `split` tells the splitter how to recover the book's chapters. System Design Interview numbers
 * its own (`CHAPTER 1: ...`), so it needs nothing. DDIA prints chapter titles as plain headings
 * that are typographically identical to its section headings — nothing in the converted markdown
 * distinguishes "Replication" (chapter 5) from "Leaders and Followers" (a section inside it), so
 * the 12 printed chapter titles are declared here, in print order.
 */
const PDF_BOOKS: Array<{
  id: string;
  title: string;
  author: string;
  domain: string;
  markerName: string;
  split?: SplitOptions;
}> = [
  {
    id: "ddia",
    title: "Designing Data-Intensive Applications",
    author: "Martin Kleppmann",
    domain: "distributed-systems",
    markerName: "Designing Data Intensive Applications by Martin Kleppmann",
    split: {
      chapterTitles: [
        "Reliable, Scalable, and Maintainable Applications",
        "Data Models and Query Languages",
        "Storage and Retrieval",
        "Encoding and Evolution",
        "Replication",
        "Partitioning",
        "Transactions",
        "The Trouble with Distributed Systems",
        "Consistency and Consensus",
        "Batch Processing",
        "Stream Processing",
        "The Future of Data Systems",
      ],
      endAt: "Glossary",
    },
  },
  {
    id: "system-design-xu",
    title: "System Design Interview",
    author: "Alex Xu",
    domain: "system-design",
    markerName: "System Design Interview by Alex Xu",
  },
];

export interface BuildCorpusOptions {
  corpusDir: string;
  /** Gentleman Programming Book MDX source dir. */
  gentlemanSrc: string;
  /** SDE roadmap checkout root. */
  roadmapSrc: string;
  /** Dir marker_single wrote converted books into. */
  markerDir: string;
}

/** Copy every plain .md in the roadmap checkout into one corpus book, one chapter per file. */
async function ingestRoadmap(roadmapSrc: string, corpusDir: string): Promise<IngestedBook> {
  const book = {
    id: "sde-roadmap",
    title: "SDE Interview and Prep Roadmap",
    author: "aasthas2022",
    domain: "interview-prep",
  };

  const bookDir = join(corpusDir, book.id);
  await mkdir(bookDir, { recursive: true });

  const entries = await readdir(roadmapSrc, { recursive: true, withFileTypes: true });

  let chapterCount = 0;
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
    const chapter = basename(entry.name, ".md").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    await copyFile(join(entry.parentPath, entry.name), join(bookDir, `${chapter}.md`));
    chapterCount += 1;
  }

  return { ...book, chapterCount };
}

export async function buildCorpus(options: BuildCorpusOptions): Promise<IngestedBook[]> {
  const { corpusDir, gentlemanSrc, markerDir } = options;
  await mkdir(corpusDir, { recursive: true });

  const books: IngestedBook[] = [];

  if (existsSync(gentlemanSrc)) {
    books.push(
      await ingestMdxBook(gentlemanSrc, corpusDir, {
        id: "gentleman",
        title: "Gentleman Programming Book",
        author: "Alan Buscaglia",
        domain: "software-architecture",
      }),
    );
  }

  if (existsSync(options.roadmapSrc)) {
    const roadmap = await ingestRoadmap(options.roadmapSrc, corpusDir);
    if (roadmap.chapterCount > 0) books.push(roadmap);
  }

  for (const { markerName, split, ...book } of PDF_BOOKS) {
    const ingested = await ingestMarkerBookIfPresent(
      join(markerDir, markerName, `${markerName}.md`),
      corpusDir,
      book,
      split,
    );
    if (ingested) books.push(ingested);
  }

  await writeFile(join(corpusDir, "manifest.json"), `${JSON.stringify({ books }, null, 2)}\n`);

  return books;
}
