import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface MdxChapter {
  id: string;
  order: number;
  name: string;
  body: string;
}

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

function scalar(frontmatter: string, key: string): string {
  const match = frontmatter.match(
    new RegExp(`^${key}:\\s*(?:'([^']*)'|"([^"]*)"|(.+))$`, "m"),
  );
  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? "").trim();
}

export function parseMdxChapter(source: string): MdxChapter {
  const match = source.match(FRONTMATTER);
  if (!match) throw new Error("no frontmatter found");

  const frontmatter = match[1]!;

  return {
    id: scalar(frontmatter, "id"),
    order: Number(scalar(frontmatter, "order")),
    name: scalar(frontmatter, "name"),
    body: source.slice(match[0].length).trim(),
  };
}

export interface BookSpec {
  id: string;
  title: string;
  author: string;
  domain: string;
}

export interface IngestedBook extends BookSpec {
  chapterCount: number;
}

/** Convert every .mdx in srcDir into `{corpusDir}/{book.id}/ch{order}.md`, frontmatter stripped. */
export async function ingestMdxBook(
  srcDir: string,
  corpusDir: string,
  book: BookSpec,
): Promise<IngestedBook> {
  const bookDir = join(corpusDir, book.id);
  await mkdir(bookDir, { recursive: true });

  const sources = (await readdir(srcDir)).filter((f) => f.endsWith(".mdx")).sort();

  let chapterCount = 0;
  for (const file of sources) {
    const parsed = parseMdxChapter(await readFile(join(srcDir, file), "utf-8"));
    const chapter = `ch${String(parsed.order).padStart(2, "0")}`;
    await writeFile(join(bookDir, `${chapter}.md`), `# ${parsed.name}\n\n${parsed.body}\n`);
    chapterCount += 1;
  }

  return { ...book, chapterCount };
}
