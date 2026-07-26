import { readdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { chunkMarkdown, type Chunk } from "./chunker";

export interface BookMeta {
  id: string;
  title: string;
  author: string;
  domain: string;
  chapterCount: number;
}

export interface Corpus {
  books: BookMeta[];
  chunks: Chunk[];
}

async function chapterFiles(bookDir: string): Promise<string[]> {
  const entries = await readdir(bookDir, { withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && e.name.endsWith(".md"))
    .map((e) => e.name)
    .sort();
}

export async function loadCorpus(corpusDir: string): Promise<Corpus> {
  const manifest = JSON.parse(
    await readFile(join(corpusDir, "manifest.json"), "utf-8"),
  ) as { books: BookMeta[] };

  const chunks: Chunk[] = [];
  for (const book of manifest.books) {
    const bookDir = join(corpusDir, book.id);
    for (const file of await chapterFiles(bookDir)) {
      const markdown = await readFile(join(bookDir, file), "utf-8");
      chunks.push(
        ...chunkMarkdown(markdown, {
          book: book.id,
          chapter: basename(file, ".md"),
          domain: book.domain,
          title: book.title,
        }),
      );
    }
  }

  return { books: manifest.books, chunks };
}
