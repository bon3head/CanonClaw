import { expect, test } from "bun:test";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { parseVaultFile } from "../../../src/ash-core/contract/vault-parser";
import { verifyEvidenceToken } from "../../../src/ash-core/contract/crypto";

test("Facts Vault Sentinel: at least one Markdown fact must exist", async () => {
  const vaultPath = join(import.meta.dir, "../../../docs/facts-vault");
  const files = await readdir(vaultPath);
  const markdownFiles = files.filter(f => f.endsWith(".md"));
  
  expect(markdownFiles.length).toBeGreaterThan(0);
});

test("Parser must reject trivial vault files (<1KB)", async () => {
  const trivialContent = "ID: k0c\nStatus: implemented";
  expect(() => parseVaultFile(trivialContent)).toThrow("SUBSTANTIALITY_INVARIANT_VIOLATION");
});

test("Sentinel must invalidate faked verification tokens", () => {
  const isValid = verifyEvidenceToken("k0c", "fake-token", "fake-key");
  expect(isValid).toBe(false);
});
