import { describe, expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const SRC = join(import.meta.dir, "..", "..", "tools", "sde-corpus-mcp", "src");
const CORE_FILES = [
  "chunker.ts",
  "bm25.ts",
  "corpus.ts",
  "search.ts",
  "bm25-db.ts",
  "search-sqlite.ts",
];

const IMPORT_SPECIFIER = /(?:^|\n)\s*import\s[^"']*["']([^"']+)["']/g;

/** node: and bun: builtins and relative siblings are allowed; anything else is an external npm package. */
function isAllowed(specifier: string): boolean {
  return specifier.startsWith("node:") || specifier.startsWith("bun:") || specifier.startsWith(".");
}

describe("search/index core", () => {
  test("imports zero external npm packages", async () => {
    const offenders: string[] = [];

    for (const file of CORE_FILES) {
      const source = await readFile(join(SRC, file), "utf-8");
      for (const [, specifier] of source.matchAll(IMPORT_SPECIFIER)) {
        if (!isAllowed(specifier!)) offenders.push(`${file} -> ${specifier}`);
      }
    }

    expect(offenders).toEqual([]);
  });
});
