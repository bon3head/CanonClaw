import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { slugify } from "./chunker";

export interface ReadChapterParams {
  book: string;
  chapter: string;
  /** Heading slug. Omit to read the whole chapter. */
  section?: string;
}

export interface ChapterContent {
  book: string;
  chapter: string;
  section?: string;
  content: string;
}

const HEADING = /^#{1,6}\s+(.+)$/;

function extractSection(markdown: string, section: string): string {
  const collected: string[] = [];

  for (const line of markdown.split("\n")) {
    const heading = line.match(HEADING);

    if (collected.length === 0) {
      if (heading && slugify(heading[1]!) === section) collected.push(line);
      continue;
    }

    if (heading) break;
    collected.push(line);
  }

  return collected.join("\n").trim();
}

export async function readChapter(
  corpusDir: string,
  params: ReadChapterParams,
): Promise<ChapterContent> {
  const markdown = await readFile(
    join(corpusDir, params.book, `${params.chapter}.md`),
    "utf-8",
  );

  const content = params.section
    ? extractSection(markdown, params.section)
    : markdown.trim();

  return { ...params, content };
}
