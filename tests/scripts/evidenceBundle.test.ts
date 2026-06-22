import { test, expect, describe } from "bun:test";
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
    const lf = computeBundleHash({ ...bundle, label: "step one\nstep two", command: "bun test a\nbun test b" });
    const crlf = computeBundleHash({ ...bundle, label: "step one\r\nstep two", command: "bun test a\r\nbun test b" });
    // the SAME logical fact must hash identically on a Windows (CRLF) and WSL (LF) checkout
    expect(crlf).toBe(lf);
  });
});
