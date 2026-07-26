import { expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildBm25Db } from "../../tools/sde-corpus-mcp/src/bm25-db";
import { searchSqlite } from "../../tools/sde-corpus-mcp/src/search-sqlite";

test("returns best-matching passage via bulk SQL query", () => {
  const dbPath = join(mkdtempSync(join(tmpdir(), "bm25-")), "index.sqlite");
  buildBm25Db(
    [
      {
        book: "alpha",
        chapter: "ch01",
        domain: "test",
        headingPath: "",
        sourceuri: "alpha/ch01.md:p1",
        text: "distributed consensus raft algorithm",
      },
      {
        book: "beta",
        chapter: "ch01",
        domain: "test",
        headingPath: "",
        sourceuri: "beta/ch01.md:p1",
        text: "cooking recipes pasta sauce",
      },
    ],
    dbPath,
  );

  const result = searchSqlite(dbPath, { query: "raft consensus distributed" });
  expect(result.passages.length).toBeGreaterThan(0);
  expect(result.passages[0].book).toBe("alpha");
});

test("domain filter scopes IDF to filtered candidates only", () => {
  const dbPath = join(mkdtempSync(join(tmpdir(), "bm25-")), "index.sqlite");
  buildBm25Db(
    [
      {
        book: "a",
        chapter: "ch01",
        domain: "systems",
        headingPath: "",
        sourceuri: "a/ch01.md:p1",
        text: "raft consensus distributed",
      },
      {
        book: "b",
        chapter: "ch01",
        domain: "cooking",
        headingPath: "",
        sourceuri: "b/ch01.md:p1",
        text: "raft wooden boat",
      },
    ],
    dbPath,
  );

  // When filtering to "systems" domain, IDF is computed against N=1 (one systems doc)
  const result = searchSqlite(dbPath, { query: "raft", domain: "systems" });
  expect(result.passages.length).toBe(1);
  expect(result.passages[0].book).toBe("a");
});

test("handles empty query, no candidates, books filter, and limit", () => {
  const dbPath = join(mkdtempSync(join(tmpdir(), "bm25-")), "index.sqlite");
  buildBm25Db(
    [
      {
        book: "alpha",
        chapter: "ch01",
        domain: "test",
        headingPath: "h1",
        sourceuri: "alpha/ch01.md:p1",
        text: "raft algorithm one",
      },
      {
        book: "beta",
        chapter: "ch01",
        domain: "test",
        headingPath: "h2",
        sourceuri: "beta/ch01.md:p1",
        text: "raft algorithm two",
      },
      {
        book: "gamma",
        chapter: "ch01",
        domain: "other",
        headingPath: "h3",
        sourceuri: "gamma/ch01.md:p1",
        text: "raft algorithm three",
      },
    ],
    dbPath,
  );

  // Empty query
  expect(searchSqlite(dbPath, { query: "" }).passages).toEqual([]);

  // Books filter
  const booksRes = searchSqlite(dbPath, { query: "raft", books: ["beta"] });
  expect(booksRes.passages.length).toBe(1);
  expect(booksRes.passages[0].book).toBe("beta");

  // Non-matching domain (candidate count 0)
  expect(searchSqlite(dbPath, { query: "raft", domain: "nonexistent" }).passages).toEqual([]);

  // Limit parameter
  const limitRes = searchSqlite(dbPath, { query: "raft", limit: 2 });
  expect(limitRes.passages.length).toBe(2);
});
