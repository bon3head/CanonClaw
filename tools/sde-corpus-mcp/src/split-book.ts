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
const BACKMATTER = /^(References|Appendix|Acknowledge?ments?|Supplementary)\b/i;

/**
 * Marker decorates headings with emphasis and page anchors —
 * `# <span id="page-24-0"></span>**Replication**` — neither of which is part of the title.
 */
function cleanTitle(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, "")
    .replace(/[*_`]/g, "")
    .trim();
}

export interface SplitOptions {
  /**
   * The book's chapter titles, in print order. Required for books (DDIA and most O'Reilly
   * titles) whose chapter headings are typographically identical to their section headings —
   * nothing in the markdown distinguishes them, so only the contents page knows.
   */
  chapterTitles?: string[];
  /** Heading at which the chapters stop, e.g. "Glossary". Everything after it is back matter. */
  endAt?: string;
}

/**
 * Split a marker-converted book into chapters, 1-1 with the printed book.
 *
 * Marker promotes ordinary section headers to `#`, so splitting on every `#` shreds a
 * 16-chapter book into hundreds of fragments. Three strategies, most reliable first:
 *
 *  1. `chapterTitles` declared by the book spec — ground truth, and the only thing that works
 *     for books whose chapter headings look exactly like section headings.
 *  2. The book's own `# CHAPTER 15: ...` markers — self-describing (System Design Interview);
 *     the chapter number is taken from the book itself.
 *  3. Every top-level heading — last resort, for books with no chapter structure to recover.
 */
export function splitIntoChapters(markdown: string, options: SplitOptions = {}): BookChapter[] {
  const lines = markdown.split("\n");
  const declared = new Map(options.chapterTitles?.map((title, i) => [title.toLowerCase(), i + 1]));
  const endAt = options.endAt?.toLowerCase();
  const hasChapterMarkers =
    declared.size === 0 && lines.filter((line) => CHAPTER_MARKER.test(line)).length >= 2;

  const chapters: BookChapter[] = [];
  let current: { chapter: string; title: string; lines: string[] } | undefined;
  let inBackmatter = false;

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
    const h1 = line.match(H1);
    const title = h1 ? cleanTitle(h1[1]!) : undefined;

    // Back matter is a top-level heading like any other; only the spec knows where it starts.
    if (endAt && title?.toLowerCase() === endAt) break;

    // `undefined` = not a chapter start. `null` = a chapter start that numbers itself by
    // position, which can only be resolved after the previous chapter is flushed.
    let number: number | null | undefined;
    if (declared.size > 0) {
      number = title ? declared.get(title.toLowerCase()) : undefined;
    } else if (hasChapterMarkers) {
      const marker = line.match(CHAPTER_MARKER);
      if (marker) number = Number(marker[1]);
    } else if (h1) {
      const isBackmatter = BACKMATTER.test(title ?? "");
      if (isBackmatter) {
        if (!inBackmatter) {
          inBackmatter = true;
          number = null; // start backmatter chapter
        } else {
          // Fold subsequent backmatter headings into current chapter
          current?.lines.push(line);
          continue;
        }
      } else {
        // Non-backmatter heading resets the flag
        inBackmatter = false;
        number = null;
      }
    }

    if (number !== undefined) {
      flush();
      current = {
        chapter: `ch${String(number ?? chapters.length + 1).padStart(2, "0")}`,
        title: title ?? "",
        lines: [],
      };
      continue;
    }

    // Front matter precedes chapter one and belongs to no chapter — drop, never misfile.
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
  split: SplitOptions = {},
): Promise<IngestedBook> {
  const bookDir = join(corpusDir, book.id);
  await mkdir(bookDir, { recursive: true });

  const chapters = splitIntoChapters(await readFile(markerMd, "utf-8"), split);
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
  split: SplitOptions = {},
): Promise<IngestedBook | null> {
  if (!existsSync(markerMd)) return null;
  return ingestMarkerBook(markerMd, corpusDir, book, split);
}
