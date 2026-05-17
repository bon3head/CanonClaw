export interface FactProofPillars {
  tdd_proof: string;
  adversarial_audit: string;
  verification_token: string;
}

export interface VaultMetadata {
  fact_id: string;
  label: string;
  last_updated: string;
  status: 'spec' | 'implemented';
  pillars: FactProofPillars;
}
