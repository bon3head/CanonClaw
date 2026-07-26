export interface ChunkMeta {
  book: string;
  chapter: string;
  domain: string;
  title?: string;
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
/** A numbered reference-list entry, e.g. `[1] Consistent hashing: https://…`. */
const CITATION = /^\[\d+\]\s/;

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
  // Counts every prose paragraph, including skipped ones, so a sourceuri always points at the
  // same paragraph of the source file no matter what the index chooses to keep.
  let ordinal = 0;
  const prefix = meta.title ? `[Source: ${meta.title}]\n` : "";

  for (const block of blocks) {
    const heading = block.match(HEADING);
    if (heading) {
      headingPath = slugify(heading[1]!);
      continue;
    }

    ordinal += 1;

    // Reference entries are keyword-dense and information-poor: indexing them lets a bare
    // citation outrank the prose that actually explains the concept.
    if (CITATION.test(block)) continue;

    chunks.push({
      book: meta.book,
      chapter: meta.chapter,
      domain: meta.domain,
      headingPath,
      sourceuri: `${meta.book}/${meta.chapter}.md:p${ordinal}`,
      text: `${prefix}${block}`,
    });
  }

  return chunks;
}
