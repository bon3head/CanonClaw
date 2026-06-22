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
