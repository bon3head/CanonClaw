import { createHash } from "node:crypto";

export interface EvidenceBundle {
  label: string;
  id: string;
  command: string;
  tags: string[];
  test_file_shas: string[];
  red_evidence_sha: string;
  green_evidence_sha: string;
}

/**
 * Every test path named in a gate command, INCLUDING the directories leading up to `tests/`.
 *
 * The leading `(?:[\w.-]+\/)*` is load-bearing. Anchoring on the `tests/` segment alone makes the
 * match start mid-path, so a command running `tools/widget/tests/x.test.ts` yields
 * `tests/x.test.ts` — a different file. That silently hashes the wrong test (or none), and the
 * tamper evidence would still verify after the real test was gutted.
 *
 * Both promote paths (local `facts-promote` and the CI bot `ci-promote-facts`) MUST share this —
 * the two had drifted copies of the same broken pattern.
 */
export function testPathsIn(command: string): string[] {
  return command.match(/(?:[\w.-]+\/)*tests\/[\w./-]+\.test\.ts/g) ?? [];
}

// Normalize line endings so a fact hashes identically across a Windows (CRLF)
// and WSL (LF) checkout — see [[wsl2_dual_dev_environment]]. Without this, the
// SAME logical @implemented fact yields a different layer-H bundle hash per OS.
function normalizeEol(s: string): string {
  return s.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

export function computeBundleHash(bundle: EvidenceBundle): string {
  const sortedTags = [...bundle.tags].map(normalizeEol).sort().join(",");
  const sortedShas = [...bundle.test_file_shas].map(normalizeEol).sort().join(",");
  const canonical = [
    normalizeEol(bundle.label),
    normalizeEol(bundle.id),
    normalizeEol(bundle.command),
    sortedTags,
    sortedShas,
    normalizeEol(bundle.red_evidence_sha),
    normalizeEol(bundle.green_evidence_sha),
  ].join("\n");

  return createHash("sha256").update(canonical, "utf-8").digest("hex");
}

// D6 (closes O9): v2 folds the IDENTITY fields into the hash so a tampered
// promoted_by/spec_sha/code_sha breaks the bundle. v1 hashes on already-promoted
// facts stay valid (no retro-rewrite); verifiers select the formula by bundle_schema.
export interface EvidenceBundleV2 extends EvidenceBundle {
  bundle_schema: 2;
  promoted_by: string;
  spec_sha: string;
  code_sha: string;
}

export function computeBundleHashV2(bundle: EvidenceBundleV2): string {
  const sortedTags = [...bundle.tags].map(normalizeEol).sort().join(",");
  const sortedShas = [...bundle.test_file_shas].map(normalizeEol).sort().join(",");
  const canonical = [
    String(bundle.bundle_schema),
    normalizeEol(bundle.label),
    normalizeEol(bundle.id),
    normalizeEol(bundle.command),
    sortedTags,
    sortedShas,
    normalizeEol(bundle.red_evidence_sha),
    normalizeEol(bundle.green_evidence_sha),
    normalizeEol(bundle.promoted_by),
    normalizeEol(bundle.spec_sha),
    normalizeEol(bundle.code_sha),
  ].join("\n");

  return createHash("sha256").update(canonical, "utf-8").digest("hex");
}
