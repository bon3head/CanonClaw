/**
 * Agentic Fact Sheet — domain types (SP1).
 * Pure: no I/O. All adapters are injected via VerifyCtx.
 * See docs/superpowers/specs/2026-06-18-agentic-fact-sheet-design.md §2-§4.
 */
export type Lifecycle = "draft" | "spec" | "implemented";
export type Verdict = "pass" | "fail" | "needs-human-review";
export type LayerId = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H";

export interface Fact {
  id: string;
  label: string;
  command?: string;
  specRef?: string;
  lifecycle: Lifecycle;
  tags: string[];
}

export interface ChangedFile {
  path: string;
  lang: "ts" | "go" | "rust" | "other";
}

export interface Diff {
  implHash: string;
  testHash: string;
  changedFiles: ChangedFile[];
  testCommittedAt?: number;
  implCommittedAt?: number;
  /** Commit ref the claimed hashes are independently verified AGAINST (layer H).
   * Absent ⇒ H abstains (fail-closed) — never verify a claim against itself. */
  commitRef?: string;
}

export interface LayerResult {
  layer: LayerId;
  verdict: Verdict;
  score?: number;
  reason: string;
  evidence?: string;
}

export interface TypeDiag {
  file: string;
  line: number;
  code: string;
  message: string;
  missingSymbol: boolean;
}

export interface TypeChecker {
  check(files: ChangedFile[]): TypeDiag[];
}

export interface LlmClient {
  complete(prompt: string, opts?: { model?: string }): Promise<string>;
}

export interface Sampler {
  sample(task: string, n: number): Promise<string[]>;
}

export interface MutationResult {
  mutantsTotal: number;
  mutantsKilled: number;
}

export interface MutationRunner {
  run(testCmd: string, target: string): Promise<MutationResult>;
}

export interface GitProvenance {
  implHashAt(commit: string): string;
  testHashAt(commit: string): string;
  promotedByIdentity(factId: string): string;
}

/**
 * One `.facts.evidence` record's chain-consistency inputs for layer H (B2). `storedPrevHash`
 * is the `prev_hash` field literally read off the record on disk — absent on a legacy
 * (pre-migration) record. `expectedPrevHash` is independently recomputed OUTSIDE the layer
 * (sha256 of the predecessor's canonical stored form, or the genesis hash for the first
 * record) — the layer stays pure and never imports `node:crypto`; it only compares.
 */
export interface EvidenceChainEntry {
  factId: string;
  storedPrevHash?: string;
  expectedPrevHash: string;
}

export interface VerifyCtx {
  now(): number;
  fs: { exists(path: string): boolean };
  cmd: { run(command: string): { code: number; stdout: string; stderr: string } };
  typeChecker: TypeChecker;
  llm?: LlmClient;
  sampler?: Sampler;
  mutation?: MutationRunner;
  git?: GitProvenance;
  /** Whole `.facts.evidence` ledger in file order (append-only), for layer H's
   * chain-consistency walk. Absent ⇒ layer H skips the chain check entirely. */
  evidenceChain?: EvidenceChainEntry[];
}

export interface LayerVerifier {
  layer: LayerId;
  required: boolean;
  verify(fact: Fact, diff: Diff, ctx: VerifyCtx): Promise<LayerResult>;
}

export interface VerificationRecord {
  factId: string;
  implHash: string;
  testHash: string;
  results: LayerResult[];
  overall: Verdict;
  promotedBy?: string;
  at: number;
}
