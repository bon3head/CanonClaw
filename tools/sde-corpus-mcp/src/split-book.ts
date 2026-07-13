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
/** The book's own chapter marker, e.g. `# **CHAPTER 15: DESIGN GOOGLE DRIVE**`. */
const CHAPTER_MARKER = /^#{1,6}\s+\**\s*CHAPTER\s+(\d+)\b/i;

/** Marker emits headings like `# **Cache**`; strip the emphasis to get a clean title. */
function cleanTitle(raw: string): string {
  return raw.replace(/[*_`]/g, "").trim();
}

/**
 * Split a marker-converted book into chapters.
 *
 * When the book numbers its own chapters (`# CHAPTER 15: ...`), split on those and take the
 * chapter number from the book itself, so corpus chapters map 1-1 onto printed chapters.
 * Marker promotes ordinary section headers to `#` too, so splitting on every `#` would
 * shred a 16-chapter book into hundreds of fragments.
 *
 * Books with no chapter markers fall back to splitting on each top-level heading.
 */
export function splitIntoChapters(markdown: string): BookChapter[] {
  const lines = markdown.split("\n");
  const hasChapterMarkers = lines.filter((l) => CHAPTER_MARKER.test(l)).length >= 2;

  const chapters: BookChapter[] = [];
  let current: { chapter: string; title: string; lines: string[] } | undefined;

  const flush = () => {
    if (current) {
      chapters.push({
        chapter: current.chapter,
        title: current.title,
        body: current.lines.join("\n").trim(),
      });
    }
  };

  for (const line of lines) {
    const marker = hasChapterMarkers ? line.match(CHAPTER_MARKER) : null;
    const h1 = hasChapterMarkers ? null : line.match(H1);
    const heading = marker ?? h1;

    if (heading) {
      flush();
      const number = marker ? Number(marker[1]) : chapters.length + 1;
      current = {
        chapter: `ch${String(number).padStart(2, "0")}`,
        title: cleanTitle(line.replace(/^#{1,6}\s+/, "")),
        lines: [],
      };
      continue;
    }

    // Front matter before chapter one has no home — drop it rather than misfile it.
    current?.lines.push(line);
  }

  flush();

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
