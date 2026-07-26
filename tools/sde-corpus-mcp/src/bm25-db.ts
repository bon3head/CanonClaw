import { existsSync, unlinkSync } from "node:fs";
import { Database } from "bun:sqlite";
import { tokenize } from "./bm25";
import type { Chunk } from "./chunker";

export function buildBm25Db(chunks: Chunk[], dbPath: string): void {
  if (existsSync(dbPath)) {
    unlinkSync(dbPath);
  }
  const db = new Database(dbPath);
  db.exec(`
    CREATE TABLE chunks (sourceuri TEXT PRIMARY KEY, book TEXT, chapter TEXT, domain TEXT, headingPath TEXT, text TEXT);
    CREATE TABLE terms (term TEXT, sourceuri TEXT, freq INTEGER, PRIMARY KEY (term, sourceuri));
    CREATE TABLE doc_lengths (sourceuri TEXT PRIMARY KEY, length INTEGER);
    CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
    CREATE INDEX idx_terms_term ON terms(term);
    CREATE INDEX idx_chunks_domain ON chunks(domain);
    CREATE INDEX idx_chunks_book ON chunks(book);
  `);

  const insertChunk = db.prepare("INSERT INTO chunks VALUES (?,?,?,?,?,?)");
  const insertTerm = db.prepare("INSERT INTO terms VALUES (?,?,?)");
  const insertLen = db.prepare("INSERT INTO doc_lengths VALUES (?,?)");

  let totalLength = 0;
  const txn = db.transaction(() => {
    for (const c of chunks) {
      insertChunk.run(c.sourceuri, c.book, c.chapter, c.domain, c.headingPath, c.text);
      const tokens = tokenize(c.text);
      insertLen.run(c.sourceuri, tokens.length);
      totalLength += tokens.length;
      const freqs = new Map<string, number>();
      for (const t of tokens) freqs.set(t, (freqs.get(t) ?? 0) + 1);
      for (const [term, freq] of freqs) insertTerm.run(term, c.sourceuri, freq);
    }
    // Meta INSIDE transaction (Audit Concern 4 fix)
    const avgLen = chunks.length > 0 ? totalLength / chunks.length : 0;
    db.prepare("INSERT INTO meta VALUES (?,?)").run("totalDocs", String(chunks.length));
    db.prepare("INSERT INTO meta VALUES (?,?)").run("avgLength", String(avgLen));
  });
  txn();
  db.close();
}
