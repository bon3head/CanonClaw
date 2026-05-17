import { VaultMetadata } from "./types";

export function parseVaultFile(content: string): VaultMetadata {
  if (content.length < 1024) {
    throw new Error("SUBSTANTIALITY_INVARIANT_VIOLATION");
  }
  
  const idMatch = content.match(/ID:\s*(\w+)/);
  const statusMatch = content.match(/Status:\s*(\w+)/);
  
  if (!idMatch) throw new Error("MISSING_FACT_ID");
  
  return {
    fact_id: idMatch[1],
    label: "Placeholder",
    last_updated: new Date().toISOString(),
    status: statusMatch ? statusMatch[1] as any : 'spec',
    pillars: { tdd_proof: "", adversarial_audit: "", verification_token: "" }
  };
}