import { expect, test } from "bun:test";
import { readdir } from "node:fs/promises";
import { join } from "node:path";

test("Facts Vault Sentinel: at least one Markdown fact must exist", async () => {
  const vaultPath = join(import.meta.dir, "../../../docs/facts-vault");
  const files = await readdir(vaultPath);
  const markdownFiles = files.filter(f => f.endsWith(".md"));
  
  expect(markdownFiles.length).toBeGreaterThan(0);
});
