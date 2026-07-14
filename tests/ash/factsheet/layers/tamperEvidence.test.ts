// tests/ash/factsheet/layers/tamperEvidence.test.ts
import { expect, test } from "bun:test";
import { tamperEvidenceLayer } from "@ash/factsheet/layers/tamperEvidence";
import type {
  Diff,
  EvidenceChainEntry,
  Fact,
  GitProvenance,
  VerifyCtx,
} from "@ash/factsheet/types";

const fact: Fact = { id: "fact-42", label: "my fact", lifecycle: "implemented", tags: [] };
const diff: Diff = {
  implHash: "aabbcc",
  testHash: "ddeeff",
  commitRef: "c123",
  changedFiles: [],
};

/** Build a minimal VerifyCtx with a canned GitProvenance. */
const ctxWithGit = (git: GitProvenance): VerifyCtx => ({ git }) as unknown as VerifyCtx;

/** VerifyCtx with no git port at all. */
const ctxNoGit: VerifyCtx = {} as unknown as VerifyCtx;

/** GitProvenance whose hashes match diff and has the given identity. */
const matchingGit = (identity: string): GitProvenance => ({
  implHashAt: (_commit: string) => diff.implHash,
  testHashAt: (_commit: string) => diff.testHash,
  promotedByIdentity: (_factId: string) => identity,
});

test("layer is H and required", () => {
  expect(tamperEvidenceLayer.layer).toBe("H");
  expect(tamperEvidenceLayer.required).toBe(true);
});

test("no git => needs-human-review (absent provenance signal)", async () => {
  const r = await tamperEvidenceLayer.verify(fact, diff, ctxNoGit);
  expect(r.layer).toBe("H");
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/no provenance signal/i);
});

test("bot identity + matching hashes => pass with evidence", async () => {
  const r = await tamperEvidenceLayer.verify(fact, diff, ctxWithGit(matchingGit("facts-bot[bot]")));
  expect(r.verdict).toBe("pass");
  expect(r.reason).toMatch(/CI-ratified by facts-bot\[bot\]/);
  expect(r.evidence).toMatch(/aabbcc/);
  expect(r.evidence).toMatch(/ddeeff/);
});

test("local-promote + matching hashes => needs-human-review", async () => {
  const r = await tamperEvidenceLayer.verify(fact, diff, ctxWithGit(matchingGit("local-promote")));
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/locally promoted/i);
});

test("impl hash mismatch => fail", async () => {
  const badImplGit: GitProvenance = {
    implHashAt: (_c: string) => "DIFFERENT_IMPL_HASH",
    testHashAt: (_c: string) => diff.testHash,
    promotedByIdentity: (_id: string) => "facts-bot[bot]",
  };
  const r = await tamperEvidenceLayer.verify(fact, diff, ctxWithGit(badImplGit));
  expect(r.verdict).toBe("fail");
  expect(r.reason).toMatch(/hash mismatch/i);
  expect(r.evidence).toMatch(/aabbcc/);
  expect(r.evidence).toMatch(/DIFFERENT_IMPL_HASH/);
});

test("test hash mismatch => fail", async () => {
  const badTestGit: GitProvenance = {
    implHashAt: (_c: string) => diff.implHash,
    testHashAt: (_c: string) => "DIFFERENT_TEST_HASH",
    promotedByIdentity: (_id: string) => "facts-bot[bot]",
  };
  const r = await tamperEvidenceLayer.verify(fact, diff, ctxWithGit(badTestGit));
  expect(r.verdict).toBe("fail");
  expect(r.reason).toMatch(/hash mismatch/i);
  expect(r.evidence).toMatch(/ddeeff/);
  expect(r.evidence).toMatch(/DIFFERENT_TEST_HASH/);
});

test("unknown identity => fail naming the identity", async () => {
  const r = await tamperEvidenceLayer.verify(fact, diff, ctxWithGit(matchingGit("rogue-actor")));
  expect(r.verdict).toBe("fail");
  expect(r.reason).toMatch(/unknown promotion identity/i);
  expect(r.reason).toMatch(/rogue-actor/);
});

test("git method throws => needs-human-review (tool-failure-closed)", async () => {
  const throwingGit: GitProvenance = {
    implHashAt: (_c: string) => {
      throw new Error("git exploded");
    },
    testHashAt: (_c: string) => diff.testHash,
    promotedByIdentity: (_id: string) => "facts-bot[bot]",
  };
  const r = await tamperEvidenceLayer.verify(fact, diff, ctxWithGit(throwingGit));
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/git error/i);
});

test("testHashAt throws => needs-human-review (tool-failure-closed)", async () => {
  const ctx = ctxWithGit({
    implHashAt: (_c: string) => diff.implHash,
    testHashAt: (_c: string) => {
      throw new Error("git boom");
    },
    promotedByIdentity: (_id: string) => "facts-bot[bot]",
  });
  const r = await tamperEvidenceLayer.verify(fact, diff, ctx);
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/git error/i);
});

test("promotedByIdentity throws => needs-human-review (tool-failure-closed)", async () => {
  const ctx = ctxWithGit({
    implHashAt: (_c: string) => diff.implHash,
    testHashAt: (_c: string) => diff.testHash,
    promotedByIdentity: (_id: string) => {
      throw new Error("git boom");
    },
  });
  const r = await tamperEvidenceLayer.verify(fact, diff, ctx);
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/git error/i);
});

// W3 review 🔴 fix (2026-07-10): the layer previously passed diff.implHash itself as the
// commit argument — verifying the claim against itself (tautology). Independent
// verification requires a commit ref distinct from the claimed hashes.
test("no commitRef => needs-human-review (cannot independently verify)", async () => {
  const noRef: Diff = { implHash: "aabbcc", testHash: "ddeeff", changedFiles: [] };
  const r = await tamperEvidenceLayer.verify(
    fact,
    noRef,
    ctxWithGit(matchingGit("facts-bot[bot]")),
  );
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/commit ref/i);
});

// B2 item 3: layer H gains a chain-consistency check over `.facts.evidence` — walking the
// whole ledger, not just this fact's own record. A broken link (stored prev_hash !=
// independently recomputed expected prev_hash) fails closed, naming the broken record.
test("broken evidence chain => fail naming the broken record", async () => {
  const chain: EvidenceChainEntry[] = [
    { factId: "older-fact", storedPrevHash: "genesis-hash", expectedPrevHash: "genesis-hash" },
    { factId: "fact-42", storedPrevHash: "TAMPERED_HASH", expectedPrevHash: "real-expected-hash" },
  ];
  const ctx: VerifyCtx = {
    git: matchingGit("facts-bot[bot]"),
    evidenceChain: chain,
  } as unknown as VerifyCtx;

  const r = await tamperEvidenceLayer.verify(fact, diff, ctx);
  expect(r.verdict).toBe("fail");
  expect(r.reason).toMatch(/evidence chain broken/i);
  expect(r.reason).toContain("fact-42");
});

// B2 item 3: a record written BEFORE the prev_hash chain existed has no `storedPrevHash`
// at all — fail-CLOSED migration posture (needs-human-review, not a hard fail, since it's
// not evidence of tampering, just of predating the chain).
test("legacy evidence record without prev_hash => needs-human-review (fail-closed migration)", async () => {
  const chain: EvidenceChainEntry[] = [
    { factId: "ancient-fact", expectedPrevHash: "genesis-hash" }, // storedPrevHash omitted
  ];
  const ctx: VerifyCtx = {
    git: matchingGit("facts-bot[bot]"),
    evidenceChain: chain,
  } as unknown as VerifyCtx;

  const r = await tamperEvidenceLayer.verify(fact, diff, ctx);
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/prev_hash/i);
  expect(r.reason).toContain("ancient-fact");
});

// B2 item 3 (regression/confirmatory — see report): an intact chain must NOT change the
// outcome of the existing hash/identity checks below it. Not independently red-able: the
// chain-check's designed fall-through (do nothing when every link matches) already makes
// this true as soon as the walk loop exists — asserted here to pin the contract.
test("intact evidence chain + CI-ratified identity => pass (chain check does not block)", async () => {
  const chain: EvidenceChainEntry[] = [
    { factId: "older-fact", storedPrevHash: "genesis-hash", expectedPrevHash: "genesis-hash" },
    { factId: "fact-42", storedPrevHash: "hash-of-older", expectedPrevHash: "hash-of-older" },
  ];
  const ctx: VerifyCtx = {
    git: matchingGit("facts-bot[bot]"),
    evidenceChain: chain,
  } as unknown as VerifyCtx;

  const r = await tamperEvidenceLayer.verify(fact, diff, ctx);
  expect(r.verdict).toBe("pass");
  expect(r.reason).toMatch(/CI-ratified by facts-bot\[bot\]/);
});

// A2-6: a mixed ledger — some records predate the prev_hash chain (legacy), others don't.
// DO NOT "fix" the legacy branch itself (that's the specced fail-closed migration posture,
// A2-3) — this pins that a legacy record ENCOUNTERED MID-WALK still triggers
// needs-human-review (not misclassified as a chain-break "fail") even though an earlier,
// properly-chained entry in the SAME ledger checked out fine.
test("mixed ledger: an intact chained entry followed by a legacy entry => needs-human-review, not fail", async () => {
  const chain: EvidenceChainEntry[] = [
    { factId: "chained-fact", storedPrevHash: "genesis-hash", expectedPrevHash: "genesis-hash" },
    { factId: "legacy-fact", expectedPrevHash: "whatever-hash" }, // storedPrevHash omitted
  ];
  const ctx: VerifyCtx = {
    git: matchingGit("facts-bot[bot]"),
    evidenceChain: chain,
  } as unknown as VerifyCtx;

  const r = await tamperEvidenceLayer.verify(fact, diff, ctx);
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/prev_hash/i);
  expect(r.reason).toContain("legacy-fact");
});

test("local-promote + hash mismatch => fail (hash check precedes identity)", async () => {
  const ctx = ctxWithGit({
    implHashAt: (_c: string) => "WRONG_HASH",
    testHashAt: (_c: string) => diff.testHash,
    promotedByIdentity: (_id: string) => "local-promote",
  });
  const r = await tamperEvidenceLayer.verify(fact, diff, ctx);
  expect(r.verdict).toBe("fail");
  expect(r.reason).toMatch(/hash mismatch/i);
});
