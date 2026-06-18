// tests/ash/factsheet/layers/specProvenance.test.ts
import { test, expect } from "bun:test";
import { specProvenanceLayer } from "@ash/factsheet/layers/specProvenance";
import type { Diff, Fact, VerifyCtx } from "@ash/factsheet/types";

const diff: Diff = { implHash: "i", testHash: "t", changedFiles: [] };
const ctxWith = (existing: string[]): VerifyCtx =>
  ({ fs: { exists: (p: string) => existing.includes(p) } }) as unknown as VerifyCtx;

const fact = (specRef?: string): Fact => ({
  id: "f",
  label: "x",
  lifecycle: "spec",
  tags: [],
  specRef,
});

test("fact with no specRef fails layer A", async () => {
  const r = await specProvenanceLayer.verify(fact(undefined), diff, ctxWith([]));
  expect(r.verdict).toBe("fail");
  expect(r.reason).toMatch(/no specRef/i);
});

test("fact whose specRef file is missing fails with a precise reason", async () => {
  const r = await specProvenanceLayer.verify(
    fact("openspec/specs/factsheet/spec.md#x"),
    diff,
    ctxWith([]),
  );
  expect(r.verdict).toBe("fail");
  expect(r.reason).toMatch(/openspec\/specs\/factsheet\/spec\.md/);
});

test("fact whose specRef file exists passes layer A (anchor stripped)", async () => {
  const r = await specProvenanceLayer.verify(
    fact("openspec/specs/factsheet/spec.md#clause-1"),
    diff,
    ctxWith(["openspec/specs/factsheet/spec.md"]),
  );
  expect(r.verdict).toBe("pass");
});
