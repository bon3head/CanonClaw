// tests/ash/factsheet/layers/tamperEvidence.test.ts
import { expect, test } from "bun:test";
import { tamperEvidenceLayer } from "@ash/factsheet/layers/tamperEvidence";
import type { Diff, Fact, GitProvenance, VerifyCtx } from "@ash/factsheet/types";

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
