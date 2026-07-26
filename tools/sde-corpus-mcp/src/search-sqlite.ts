import { Database } from "bun:sqlite";
import { tokenize } from "./bm25";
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

const K1 = 1.5;
const B = 0.75;

export function searchSqlite(dbPath: string, params: SearchParams): { passages: Passage[] } {
  const db = new Database(dbPath, { readonly: true });
  try {
    const queryTerms = tokenize(params.query);
    if (queryTerms.length === 0) {
      return { passages: [] };
    }

    // Build domain/book WHERE clause for candidate filtering
    const filters: string[] = [];
    const filterParams: any[] = [];
    if (params.domain) {
      filters.push("c.domain = ?");
      filterParams.push(params.domain);
    }
    if (params.books?.length) {
      filters.push(`c.book IN (${params.books.map(() => "?").join(",")})`);
      filterParams.push(...params.books);
    }
    const whereClause = filters.length > 0 ? `AND ${filters.join(" AND ")}` : "";

    // Dynamic IDF: count docs in filtered set (Audit Concern 5 fix)
    const candidateCount = (
      db.query(`SELECT COUNT(*) as n FROM chunks c WHERE 1=1 ${whereClause}`).get(...filterParams) as any
    ).n;

    if (candidateCount === 0) {
      return { passages: [] };
    }

    // BULK query: fetch all term frequencies for query terms in candidate docs (Audit Concern 4 fix)
    const termPlaceholders = queryTerms.map(() => "?").join(",");
    const bulkQuery = `
      SELECT t.sourceuri, t.term, t.freq, dl.length
      FROM terms t
      JOIN doc_lengths dl ON dl.sourceuri = t.sourceuri
      JOIN chunks c ON c.sourceuri = t.sourceuri
      WHERE t.term IN (${termPlaceholders}) ${whereClause}
    `;
    const rows = db.query(bulkQuery).all(...queryTerms, ...filterParams) as {
      sourceuri: string;
      term: string;
      freq: number;
      length: number;
    }[];

    // Compute dynamic IDF per term within filtered set
    const dfInSet = new Map<string, number>();
    const docTerms = new Map<string, Map<string, { freq: number; length: number }>>();
    for (const row of rows) {
      // Count distinct docs per term for IDF
      if (!dfInSet.has(row.term)) dfInSet.set(row.term, 0);
      if (!docTerms.has(row.sourceuri)) docTerms.set(row.sourceuri, new Map());
      const doc = docTerms.get(row.sourceuri)!;
      if (!doc.has(row.term)) {
        dfInSet.set(row.term, dfInSet.get(row.term)! + 1);
      }
      doc.set(row.term, { freq: row.freq, length: row.length });
    }

    // Compute average doc length across filtered set
    const avgLenRow = db.query(
      `SELECT AVG(dl.length) as avg FROM doc_lengths dl JOIN chunks c ON c.sourceuri = dl.sourceuri WHERE 1=1 ${whereClause}`
    ).get(...filterParams) as any;
    const avgLen = avgLenRow?.avg || 1;

    // Score documents
    const scores: { sourceuri: string; score: number }[] = [];
    for (const [uri, termMap] of docTerms) {
      let score = 0;
      const docLen = termMap.values().next().value!.length;
      for (const term of queryTerms) {
        const entry = termMap.get(term);
        if (!entry) continue;
        const df = dfInSet.get(term) ?? 0;
        const idf = Math.log(1 + (candidateCount - df + 0.5) / (df + 0.5));
        const norm = entry.freq + K1 * (1 - B + (B * docLen) / avgLen);
        score += idf * ((entry.freq * (K1 + 1)) / norm);
      }
      if (score > 0) scores.push({ sourceuri: uri, score });
    }

    scores.sort((a, b) => b.score - a.score);
    const topN = scores.slice(0, params.limit ?? 10);

    // Fetch full chunk data for top results
    const passages: Passage[] = [];
    for (const { sourceuri, score } of topN) {
      const chunk = db.query("SELECT * FROM chunks WHERE sourceuri = ?").get(sourceuri) as any;
      passages.push({
        book: chunk.book,
        chapter: chunk.chapter,
        headingPath: chunk.headingPath,
        passage: chunk.text,
        sourceuri: chunk.sourceuri,
        score,
      });
    }

    return { passages };
  } finally {
    db.close();
  }
}
