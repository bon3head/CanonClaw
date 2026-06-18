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

export interface VerifyCtx {
  now(): number;
  fs: { exists(path: string): boolean };
  cmd: { run(command: string): { code: number; stdout: string; stderr: string } };
  typeChecker: TypeChecker;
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
