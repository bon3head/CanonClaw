import { createHash } from "node:crypto";
import { isMap, isScalar, parseDocument } from "yaml";

// B2 item 1: the FIRST-EVER `.facts.evidence` record has no real predecessor to chain
// prev_hash to, so it chains to a fixed, versioned genesis seed instead.
export const EVIDENCE_GENESIS_SEED = "ash-evidence-genesis-v1";

export function genesisPrevHash(): string {
  return createHash("sha256").update(EVIDENCE_GENESIS_SEED, "utf-8").digest("hex");
}

/** The record persisted per-fact in `.facts.evidence` (D2 sidecar), exactly as stored on
 * disk. B2: gains `prev_hash`, chaining this record to its predecessor for ledger-wide
 * tamper-evidence — see canonicalizeEvidenceRecord/hashEvidenceRecord below. Absent
 * prev_hash marks a legacy (pre-migration) record. */
export interface EvidenceRecord {
  bundle_hash: string;
  promoted_at: string;
  promoted_by: string;
  test_file_shas: string[];
  red_evidence_sha: string;
  green_evidence_sha: string;
  prev_hash?: string;
}

/**
 * Canonical serialization of a stored evidence record, EXACTLY as stored — including its
 * own prev_hash (or its absence on a legacy record). This is the input hashed to produce
 * the NEXT record's prev_hash, so field order is fixed here rather than trusting whatever
 * key order the YAML parser hands back.
 */
const REQUIRED_EVIDENCE_RECORD_FIELDS: (keyof EvidenceRecord)[] = [
  "bundle_hash",
  "promoted_at",
  "promoted_by",
  "test_file_shas",
  "red_evidence_sha",
  "green_evidence_sha",
];

export function canonicalizeEvidenceRecord(record: EvidenceRecord): string {
  // A1-3: fail fast on a malformed predecessor. JSON.stringify silently DROPS an
  // undefined field instead of erroring, so a predecessor missing e.g. bundle_hash would
  // otherwise still hash deterministically — masking corruption instead of catching it.
  for (const field of REQUIRED_EVIDENCE_RECORD_FIELDS) {
    if (record[field] === undefined || record[field] === null) {
      throw new Error(`canonicalizeEvidenceRecord: record missing required field '${field}'`);
    }
  }
  return JSON.stringify({
    bundle_hash: record.bundle_hash,
    promoted_at: record.promoted_at,
    promoted_by: record.promoted_by,
    test_file_shas: record.test_file_shas,
    red_evidence_sha: record.red_evidence_sha,
    green_evidence_sha: record.green_evidence_sha,
    prev_hash: record.prev_hash,
  });
}

/** SHA-256 of a record's canonical serialization — what the NEXT record's prev_hash must
 * equal for that chain link to be intact. */
export function hashEvidenceRecord(record: EvidenceRecord): string {
  return createHash("sha256").update(canonicalizeEvidenceRecord(record), "utf-8").digest("hex");
}

/**
 * The `.facts.evidence` ledger, id -> record, in TRUE FILE ORDER.
 *
 * B2 root-cause fix (A1-1/A1-2/A2-4 — one robust fix): `Object.keys()` on a plain JS
 * object is NOT a safe stand-in for file order. Per ECMA-262, integer-index-like string
 * keys ("0", "12") are ALWAYS enumerated in ascending numeric order ahead of any string
 * keys — regardless of where they actually appear in the file — and this reordering
 * happens at property-ASSIGNMENT time, not merely at `Object.keys()`-call time, so it
 * cannot be patched by reading differently once the ledger is a plain object. A native
 * `Map` has no such special-casing: iteration order is always insertion order, for every
 * key shape. `parseEvidenceLedger` below populates a `Map` by walking the YAML map's own
 * `items` in true file-appearance order.
 */
export type EvidenceLedger = Map<string, EvidenceRecord>;

/**
 * Parse the `.facts.evidence` sidecar's raw YAML text into an order-preserving ledger.
 * Throws on malformed YAML — callers (facts-promote.ts) route that through their own
 * `fail()` rather than letting a raw parser stack trace escape (A2-7).
 */
export function parseEvidenceLedger(content: string): EvidenceLedger {
  if (!content || !content.trim()) return new Map();
  const doc = parseDocument(content);
  if (doc.errors.length > 0) {
    throw new Error(`invalid YAML in evidence ledger: ${doc.errors[0].message}`);
  }
  // Get the RAW node (not toJS/mapAsMap) so `.items` gives the true file-appearance
  // order of ids without recursively turning each RECORD into a Map too (a record still
  // needs plain-object property access — `.bundle_hash`, not `.get("bundle_hash")`).
  const evidenceNode = doc.get("evidence", true);
  if (!isMap(evidenceNode)) return new Map();
  const orderedIds = evidenceNode.items.map((pair) =>
    isScalar(pair.key) ? String(pair.key.value) : String(pair.key),
  );
  const records = (evidenceNode.toJSON() ?? {}) as Record<string, EvidenceRecord>;
  const ledger: EvidenceLedger = new Map();
  for (const id of orderedIds) ledger.set(id, records[id]);
  return ledger;
}

/**
 * The chain predecessor for a record about to be (re-)written under `writingId`: the LAST
 * entry in true ledger order that is NOT `writingId` itself. Excluding self makes a
 * crash-recovery re-promote (the same id written to the ledger a second time) chain onto
 * whatever the ledger's true current tip is, instead of self-referencing its own stale
 * record (A1-1) or an Object.keys()-order artifact (A1-2/A2-4).
 */
export function selectPredecessor(
  ledger: EvidenceLedger,
  writingId: string,
): EvidenceRecord | undefined {
  const ids = [...ledger.keys()];
  for (let i = ids.length - 1; i >= 0; i--) {
    if (ids[i] !== writingId) return ledger.get(ids[i]);
  }
  return undefined;
}

/** prev_hash for a record about to be written under `writingId`: chained to the true
 * predecessor's stored hash, or the genesis hash if there is no OTHER record yet. */
export function nextPrevHash(ledger: EvidenceLedger, writingId: string): string {
  const predecessor = selectPredecessor(ledger, writingId);
  return predecessor ? hashEvidenceRecord(predecessor) : genesisPrevHash();
}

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
