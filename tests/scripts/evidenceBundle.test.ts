import { describe, expect, test } from "bun:test";
import { computeBundleHash, type EvidenceBundle } from "../../scripts/lib/evidenceBundle";

describe("computeBundleHash", () => {
  const bundle: EvidenceBundle = {
    label: "Test",
    id: "test-1",
    command: "bun test tests/x.test.ts",
    tags: ["implemented", "cluster"],
    test_file_shas: ["abc123", "def456"],
    red_evidence_sha: "red-hash",
    green_evidence_sha: "green-hash",
  };

  test("produces a stable SHA-256 hash for identical input", () => {
    const a = computeBundleHash(bundle);
    const b = computeBundleHash(bundle);
    expect(a).toBe(b);
    expect(a).toMatch(/^[a-f0-9]{64}$/);
  });

  test("differs when label changes", () => {
    const a = computeBundleHash(bundle);
    const b = computeBundleHash({ ...bundle, label: "Different" });
    expect(a).not.toBe(b);
  });

  test("differs when command changes", () => {
    const a = computeBundleHash(bundle);
    const b = computeBundleHash({ ...bundle, command: "different cmd" });
    expect(a).not.toBe(b);
  });

  test("is order-insensitive for tags", () => {
    const a = computeBundleHash(bundle);
    const b = computeBundleHash({ ...bundle, tags: ["cluster", "implemented"] });
    expect(a).toBe(b);
  });

  test("is order-insensitive for test_file_shas", () => {
    const a = computeBundleHash(bundle);
    const b = computeBundleHash({ ...bundle, test_file_shas: ["def456", "abc123"] });
    expect(a).toBe(b);
  });

  test("is byte-stable under CRLF<->LF line endings (D4 cross-checkout determinism)", () => {
    const lf = computeBundleHash({
      ...bundle,
      label: "step one\nstep two",
      command: "bun test a\nbun test b",
    });
    const crlf = computeBundleHash({
      ...bundle,
      label: "step one\r\nstep two",
      command: "bun test a\r\nbun test b",
    });
    // the SAME logical fact must hash identically on a Windows (CRLF) and WSL (LF) checkout
    expect(crlf).toBe(lf);
  });
});

describe("hashEvidenceRecord", () => {
  test("chains identical records to the same hash, and differs when prev_hash differs", async () => {
    const { hashEvidenceRecord } = await import("../../scripts/lib/evidenceBundle");
    const record = {
      bundle_hash: "bh1",
      promoted_at: "2026-07-13T00:00:00.000Z",
      promoted_by: "local-promote",
      test_file_shas: ["sha1", "sha2"],
      red_evidence_sha: "local-promote",
      green_evidence_sha: "gh1",
      prev_hash: "genesis-hash",
    };

    const a = hashEvidenceRecord(record);
    const b = hashEvidenceRecord({ ...record });
    expect(a).toBe(b);
    expect(a).toMatch(/^[a-f0-9]{64}$/);

    // The predecessor is hashed EXACTLY as stored, INCLUDING its own prev_hash — a
    // different prev_hash on an otherwise-identical record must chain differently.
    const c = hashEvidenceRecord({ ...record, prev_hash: "different-hash" });
    expect(c).not.toBe(a);
  });

  test("throws when a predecessor record is missing a required field (A1-3: fail fast, not a silent dropped-undefined hash)", async () => {
    const { canonicalizeEvidenceRecord } = await import("../../scripts/lib/evidenceBundle");
    const broken = {
      // bundle_hash intentionally omitted
      promoted_at: "t",
      promoted_by: "local-promote",
      test_file_shas: [],
      red_evidence_sha: "local-promote",
      green_evidence_sha: "g",
    } as any;
    expect(() => canonicalizeEvidenceRecord(broken)).toThrow(/bundle_hash/);
  });
});

describe("parseEvidenceLedger / selectPredecessor / nextPrevHash (B2 fix: A1-1/A1-2/A2-4)", () => {
  // Root cause (verified live): Object.keys() on a plain JS object enumerates
  // integer-index-like string keys ("0", "12") in ASCENDING NUMERIC order per ECMA-262,
  // regardless of file/insertion order — this reordering happens at property-assignment
  // time, not merely at Object.keys()-call time, so no amount of clever reading fixes it
  // once the ledger is a plain object. A Map has no such special-casing.
  test("preserves TRUE file order for numeric-looking ids, not JS ascending-numeric-key order", async () => {
    const { parseEvidenceLedger } = await import("../../scripts/lib/evidenceBundle");
    const content = `schema-version: 1
evidence:
  "12":
    bundle_hash: h12
    promoted_at: "t"
    promoted_by: local-promote
    test_file_shas: []
    red_evidence_sha: local-promote
    green_evidence_sha: g12
  "0":
    bundle_hash: h0
    promoted_at: "t"
    promoted_by: local-promote
    test_file_shas: []
    red_evidence_sha: local-promote
    green_evidence_sha: g0
`;
    const ledger = parseEvidenceLedger(content);
    expect([...ledger.keys()]).toEqual(["12", "0"]);
  });

  test("malformed YAML throws (caller routes this through fail())", async () => {
    const { parseEvidenceLedger } = await import("../../scripts/lib/evidenceBundle");
    expect(() => parseEvidenceLedger("evidence: {\n  bad")).toThrow();
  });

  test("selectPredecessor excludes the id being written and picks the true last OTHER record", async () => {
    const { selectPredecessor } = await import("../../scripts/lib/evidenceBundle");
    const recA = {
      bundle_hash: "a",
      promoted_at: "t",
      promoted_by: "local-promote",
      test_file_shas: [],
      red_evidence_sha: "local-promote",
      green_evidence_sha: "ga",
    };
    const recB = { ...recA, bundle_hash: "b", green_evidence_sha: "gb" };
    const ledger = new Map([
      ["alpha", recA],
      ["beta", recB],
    ]);
    // Retrying "alpha" (e.g. crash-recovery re-promote) must NOT select alpha's own
    // stale record as its predecessor — it must select beta, the true other tip.
    expect(selectPredecessor(ledger, "alpha")).toBe(recB);
  });

  test("nextPrevHash chains to genesis when the ledger is empty or self-only", async () => {
    const { nextPrevHash, genesisPrevHash } = await import("../../scripts/lib/evidenceBundle");
    expect(nextPrevHash(new Map(), "fresh-id")).toBe(genesisPrevHash());
    const selfOnly = new Map([
      [
        "fresh-id",
        {
          bundle_hash: "stale",
          promoted_at: "t",
          promoted_by: "local-promote",
          test_file_shas: [],
          red_evidence_sha: "local-promote",
          green_evidence_sha: "g",
        },
      ],
    ]);
    expect(nextPrevHash(selfOnly, "fresh-id")).toBe(genesisPrevHash());
  });
});

describe("testPathsIn", () => {
  test("keeps the directories leading up to a nested tests/ dir", async () => {
    const { testPathsIn } = await import("../../scripts/lib/evidenceBundle");

    // Anchoring on the `tests/` segment alone yields "tests/search.test.ts" — a DIFFERENT file —
    // so the tamper evidence would cover the wrong test, or none at all.
    expect(testPathsIn("bun test tools/widget/tests/search.test.ts")).toEqual([
      "tools/widget/tests/search.test.ts",
    ]);
  });
});
