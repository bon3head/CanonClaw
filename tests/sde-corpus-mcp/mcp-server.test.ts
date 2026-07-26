import { beforeAll, describe, expect, test } from "bun:test";
import { join } from "node:path";
import { buildBm25Db } from "../../tools/sde-corpus-mcp/src/bm25-db";
import { loadCorpus } from "../../tools/sde-corpus-mcp/src/corpus";

const SERVER = join(import.meta.dir, "..", "..", "tools", "sde-corpus-mcp", "src", "index.ts");
const FIXTURE_CORPUS = join(import.meta.dir, "fixtures", "corpus");

beforeAll(async () => {
  const corpus = await loadCorpus(FIXTURE_CORPUS);
  buildBm25Db(corpus.chunks, join(FIXTURE_CORPUS, "bm25.sqlite"));
});

async function connect() {
  const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
  const { StdioClientTransport } = await import("@modelcontextprotocol/sdk/client/stdio.js");

  const transport = new StdioClientTransport({
    command: "bun",
    args: ["run", SERVER],
    env: { ...process.env, SDE_CORPUS_DIR: FIXTURE_CORPUS },
  });

  const client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(transport);
  return client;
}

describe("sde-corpus MCP server", () => {
  test("search tool uses SQLite backend", async () => {
    const indexSource = await Bun.file(SERVER).text();
    expect(indexSource).toContain("searchSqlite");
    expect(indexSource).not.toContain("searchBooks");
  });

  test("search_architecture_books returns cited passages over stdio", async () => {
    const client = await connect();

    const result = await client.callTool({
      name: "search_architecture_books",
      arguments: { query: "sorted string table merging segments" },
    });

    const payload = JSON.parse((result.content as Array<{ text: string }>)[0]!.text);

    expect(payload.passages[0]).toMatchObject({
      book: "ddia",
      chapter: "ch03",
      sourceuri: "ddia/ch03.md:p2",
    });

    await client.close();
  }, 20000);

  test("list_corpus_books returns the book catalog over stdio", async () => {
    const client = await connect();

    const result = await client.callTool({ name: "list_corpus_books", arguments: {} });
    const payload = JSON.parse((result.content as Array<{ text: string }>)[0]!.text);

    expect(payload.books.map((b: { id: string }) => b.id)).toEqual(["ddia", "gentleman"]);

    await client.close();
  }, 20000);

  test("read_chapter returns a single section over stdio", async () => {
    const client = await connect();

    const result = await client.callTool({
      name: "read_chapter",
      arguments: { book: "ddia", chapter: "ch03", section: "sstables-and-lsm-trees" },
    });
    const payload = JSON.parse((result.content as Array<{ text: string }>)[0]!.text);

    expect(payload.content).toContain("Sorted String Table");
    expect(payload.content).not.toContain("additional structure derived");

    await client.close();
  }, 20000);

  test("search_architecture_books honours the books filter over stdio", async () => {
    const client = await connect();

    const result = await client.callTool({
      name: "search_architecture_books",
      arguments: {
        query: "dependencies point inward toward higher-level policies",
        books: ["ddia"],
      },
    });
    const payload = JSON.parse((result.content as Array<{ text: string }>)[0]!.text);

    expect(payload.passages.every((p: { book: string }) => p.book === "ddia")).toBe(true);

    await client.close();
  }, 20000);

  test("search_architecture_books honours the domain filter over stdio", async () => {
    const client = await connect();

    const result = await client.callTool({
      name: "search_architecture_books",
      arguments: {
        query: "index sorted merging dependency policies",
        domain: "software-architecture",
      },
    });
    const payload = JSON.parse((result.content as Array<{ text: string }>)[0]!.text);

    expect(payload.passages.length).toBeGreaterThan(0);
    expect(payload.passages.every((p: { book: string }) => p.book === "gentleman")).toBe(true);

    await client.close();
  }, 20000);

  test("search_architecture_books caps results at the requested limit", async () => {
    const client = await connect();

    const result = await client.callTool({
      name: "search_architecture_books",
      arguments: { query: "index sorted merging dependency policies structure", limit: 1 },
    });
    const payload = JSON.parse((result.content as Array<{ text: string }>)[0]!.text);

    expect(payload.passages).toHaveLength(1);

    await client.close();
  }, 20000);
});
