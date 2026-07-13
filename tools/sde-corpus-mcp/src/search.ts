import { bm25Search, buildBm25Index } from "./bm25";
import type { Corpus } from "./corpus";

export interface SearchParams {
  query: string;
  domain?: string;
  books?: string[];
  limit?: number;
}

export interface Passage {
  book: string;
  chapter: string;
  headingPath: string;
  passage: string;
  sourceuri: string;
  score: number;
}

export function searchBooks(corpus: Corpus, params: SearchParams): { passages: Passage[] } {
  const books = params.books?.length ? new Set(params.books) : undefined;
  const candidates = corpus.chunks.filter(
    (chunk) =>
      (!books || books.has(chunk.book)) &&
      (!params.domain || chunk.domain === params.domain),
  );

  const index = buildBm25Index(
    candidates.map((chunk) => ({ id: chunk.sourceuri, text: chunk.text })),
  );
  const hits = bm25Search(index, params.query, params.limit ?? 10);

  const bySourceuri = new Map(candidates.map((chunk) => [chunk.sourceuri, chunk]));

  const passages: Passage[] = [];
  for (const hit of hits) {
    const chunk = bySourceuri.get(hit.id);
    if (!chunk) continue;
    passages.push({
      book: chunk.book,
      chapter: chunk.chapter,
      headingPath: chunk.headingPath,
      passage: chunk.text,
      sourceuri: chunk.sourceuri,
      score: hit.score,
    });
  }

  return { passages };
}
