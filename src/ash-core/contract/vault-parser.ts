import { VaultMetadata } from "./types";

export function parseVaultFile(content: string): VaultMetadata {
  if (content.length < 1024) {
    throw new Error("SUBSTANTIALITY_INVARIANT_VIOLATION");
  }
  
  // Minimal regex extraction of fact_id and status from hypothetical Markdown
  const idMatch = content.match(/ID:\s*(\w+)/i);
  const statusMatch = content.match(/Status:\s*(spec|implemented)/i);
  
  const tddProofMatch = content.match(/TDD Proof:\s*([\s\S]*?)(?=Adversarial Audit:|$)/i);
  const auditMatch = content.match(/Adversarial Audit:\s*([\s\S]*?)(?=Verification Token:|$)/i);
  const tokenMatch = content.match(/Verification Token:\s*([a-f0-9]+)/i);

  if (!idMatch) throw new Error("MISSING_FACT_ID");
  
  return {
    fact_id: idMatch[1],
    label: "Placeholder",
    last_updated: new Date().toISOString(),
    status: statusMatch ? statusMatch[1].toLowerCase() as 'spec' | 'implemented' : 'spec',
    pillars: { 
      tdd_proof: tddProofMatch ? tddProofMatch[1].trim() : "", 
      adversarial_audit: auditMatch ? auditMatch[1].trim() : "", 
      verification_token: tokenMatch ? tokenMatch[1].trim() : "" 
    }
  };
}
