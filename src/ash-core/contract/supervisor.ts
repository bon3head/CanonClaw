import { spawnSync } from "node:child_process";
import { parseVaultFile } from "./vault-parser";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export function authorizePromotion(factId: string) {
  const vaultPath = resolve(process.cwd(), "docs/facts-vault", `${factId}.md`);
  const content = readFileSync(vaultPath, "utf-8");
  const metadata = parseVaultFile(content);
  
  if (metadata.pillars.tdd_proof && metadata.pillars.verification_token) {
    console.log(`Promoting ${factId} to implemented...`);
    spawnSync("facts", ["edit", factId, "--remove-tag", "spec", "--add-tag", "implemented"], { stdio: "inherit" });
  } else {
    throw new Error(`CONTRACT_VIOLATION: ${factId} lacks sufficient evidence.`);
  }
}
