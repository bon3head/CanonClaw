import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface BookSpec {
  id: string;
  title: string;
  author: string;
  domain: string;
}

export interface IngestedBook extends BookSpec {
  chapterCount: number;
}

export interface BookChapter {
  chapter: string;
  title: string;
  body: string;
}

const H1 = /^#\s+(.+)$/;

/** Marker emits headings like `# **Cache**`; strip the emphasis to get a clean title. */
function cleanTitle(raw: string): string {
  return raw.replace(/[*_`]/g, "").trim();
}

/** Split a marker-converted book into chapters at each top-level (`# `) heading. */
export function splitIntoChapters(markdown: string): BookChapter[] {
  const chapters: BookChapter[] = [];
  let current: { title: string; lines: string[] } | undefined;

  for (const line of markdown.split("\n")) {
    const h1 = line.match(H1);
    if (h1) {
      if (current) {
        chapters.push({
          chapter: `ch${String(chapters.length + 1).padStart(2, "0")}`,
          title: current.title,
          body: current.lines.join("\n").trim(),
        });
      }
      current = { title: cleanTitle(h1[1]!), lines: [] };
      continue;
    }
    current?.lines.push(line);
  }

  if (current) {
    chapters.push({
      chapter: `ch${String(chapters.length + 1).padStart(2, "0")}`,
      title: current.title,
      body: current.lines.join("\n").trim(),
    });
  }

  return chapters;
}

/** Split one marker-converted book .md into per-chapter files under `{corpusDir}/{book.id}/`. */
export async function ingestMarkerBook(
  markerMd: string,
  corpusDir: string,
  book: BookSpec,
): Promise<IngestedBook> {
  const bookDir = join(corpusDir, book.id);
  await mkdir(bookDir, { recursive: true });

  const chapters = splitIntoChapters(await readFile(markerMd, "utf-8"));
  for (const { chapter, title, body } of chapters) {
    await writeFile(join(bookDir, `${chapter}.md`), `# ${title}\n\n${body}\n`);
  }

  return { ...book, chapterCount: chapters.length };
}

/** Same as ingestMarkerBook, but yields null (instead of throwing) when the PDF isn't converted yet. */
export async function ingestMarkerBookIfPresent(
  markerMd: string,
  corpusDir: string,
  book: BookSpec,
): Promise<IngestedBook | null> {
  if (!existsSync(markerMd)) return null;
  return ingestMarkerBook(markerMd, corpusDir, book);
}
