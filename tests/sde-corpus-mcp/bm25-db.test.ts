import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildBm25Db } from "../../tools/sde-corpus-mcp/src/bm25-db";

test("builds SQLite BM25 index with raw TF and doc lengths", () => {
  const dbPath = join(mkdtempSync(join(tmpdir(), "bm25-")), "index.sqlite");
  const chunks = [
    {
      book: "a",
      chapter: "ch01",
      domain: "test",
      headingPath: "",
      sourceuri: "a/ch01.md:p1",
      text: "hello world foo bar",
    },
    {
      book: "b",
      chapter: "ch01",
      domain: "other",
      headingPath: "",
      sourceuri: "b/ch01.md:p1",
      text: "foo baz qux hello",
    },
  ];
  buildBm25Db(chunks, dbPath);

  const db = new Database(dbPath, { readonly: true });
  // Verify chunk count
  expect((db.query("SELECT COUNT(*) as n FROM chunks").get() as any).n).toBe(2);
  // Verify term frequencies stored (not IDF)
  const fooFreq = db
    .query("SELECT freq FROM terms WHERE term = 'foo' AND sourceuri = 'a/ch01.md:p1'")
    .get() as any;
  expect(fooFreq.freq).toBe(1);
  // Verify doc lengths stored
  const docLen = db
    .query("SELECT length FROM doc_lengths WHERE sourceuri = 'a/ch01.md:p1'")
    .get() as any;
  expect(docLen.length).toBe(4); // "hello world foo bar" = 4 tokens
  // Verify meta
  expect((db.query("SELECT value FROM meta WHERE key = 'totalDocs'").get() as any).value).toBe("2");
  db.close();
});
