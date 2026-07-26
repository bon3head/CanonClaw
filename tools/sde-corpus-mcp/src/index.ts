#!/usr/bin/env bun
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readChapter } from "./read-chapter";
import { searchSqlite } from "./search-sqlite";

const CORPUS_DIR = process.env.SDE_CORPUS_DIR ?? "docs/corpus";
const DB_PATH = join(CORPUS_DIR, "bm25.sqlite");

const manifestPath = join(CORPUS_DIR, "manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf-8")) as { books: unknown[] };

const server = new McpServer({ name: "sde-corpus", version: "0.1.0" });

server.registerTool(
  "search_architecture_books",
  {
    description:
      "Search the SDE architecture book corpus for passages relevant to a question. " +
      "Returns ranked passages, each with the book, chapter, heading, and a sourceuri you can cite.",
    inputSchema: {
      query: z.string().describe("What to look for, in natural language or keywords."),
      domain: z
        .string()
        .optional()
        .describe("Restrict to one domain, e.g. 'distributed-systems'."),
      books: z
        .array(z.string())
        .optional()
        .describe("Restrict to these book ids, e.g. ['ddia']. See list_corpus_books."),
      limit: z.number().optional().describe("Max passages to return (default 10)."),
    },
  },
  async (params) => {
    const result = searchSqlite(DB_PATH, params);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  },
);

server.registerTool(
  "list_corpus_books",
  {
    description:
      "List the books available in the SDE architecture corpus, with their id, title, author, " +
      "domain, and chapter count. Use the ids to scope search_architecture_books.",
    inputSchema: {},
  },
  async () => ({
    content: [{ type: "text", text: JSON.stringify({ books: manifest.books }, null, 2) }],
  }),
);

server.registerTool(
  "read_chapter",
  {
    description:
      "Read a whole chapter from a corpus book, or just one section of it. " +
      "Use this after search_architecture_books to pull the full context around a cited passage.",
    inputSchema: {
      book: z.string().describe("Book id, e.g. 'ddia'."),
      chapter: z.string().describe("Chapter id, e.g. 'ch03'."),
      section: z
        .string()
        .optional()
        .describe("Heading slug, e.g. 'sstables-and-lsm-trees'. Omit for the whole chapter."),
    },
  },
  async (params) => {
    const result = await readChapter(CORPUS_DIR, params);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  },
);

await server.connect(new StdioServerTransport());

