export interface ChunkMeta {
  book: string;
  chapter: string;
  domain: string;
}

export interface Chunk {
  book: string;
  chapter: string;
  domain: string;
  headingPath: string;
  sourceuri: string;
  text: string;
}

const HEADING = /^#{1,6}\s+(.+)$/;

/** Slug a heading for section addressing. Unicode letters/numbers survive; all else collapses to hyphens. */
export function slugify(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function chunkMarkdown(markdown: string, meta: ChunkMeta): Chunk[] {
  const blocks = markdown
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter((b) => b.length > 0);

  const chunks: Chunk[] = [];
  let headingPath = "";

  for (const block of blocks) {
    const heading = block.match(HEADING);
    if (heading) {
      headingPath = slugify(heading[1]!);
      continue;
    }

    chunks.push({
      book: meta.book,
      chapter: meta.chapter,
      domain: meta.domain,
      headingPath,
      sourceuri: `${meta.book}/${meta.chapter}.md:p${chunks.length + 1}`,
      text: block,
    });
  }

  return chunks;
}
