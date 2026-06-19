import { test, expect } from "bun:test";
import { roundTripLayer } from "@ash/factsheet/layers/roundTrip";
import type { Diff, Fact, VerifyCtx } from "@ash/factsheet/types";

const fact: Fact = { id: "f", label: "save user to DB", lifecycle: "spec", tags: [] };
const diff: Diff = { implHash: "i", testHash: "t", changedFiles: [] };

const ctxLlm = (response: string): VerifyCtx =>
  ({ llm: { complete: async () => response } }) as unknown as VerifyCtx;

test("layer E is advisory (required === false)", () => {
  expect(roundTripLayer.required).toBe(false);
});

test("MATCH:0.95 => pass (score >= 0.7)", async () => {
  const r = await roundTripLayer.verify(fact, diff, ctxLlm("MATCH:0.95"));
  expect(r.verdict).toBe("pass");
  expect(r.reason).toMatch(/0\.9[0-9]/);
});

test("MATCH:0.3 => needs-human-review (score < 0.7)", async () => {
  const r = await roundTripLayer.verify(fact, diff, ctxLlm("MATCH:0.3"));
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/0\.3/);
});

test("no llm => needs-human-review (no consistency signal)", async () => {
  const r = await roundTripLayer.verify(fact, diff, {} as VerifyCtx);
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/llm absent/i);
});

test("llm throws => needs-human-review (tool-failure-closed)", async () => {
  const ctx = { llm: { complete: async () => { throw new Error("timeout"); } } } as unknown as VerifyCtx;
  const r = await roundTripLayer.verify(fact, diff, ctx);
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/consistency signal unavailable/i);
  expect(r.reason).toContain("timeout");
});

test("unparseable response => needs-human-review", async () => {
  const r = await roundTripLayer.verify(fact, diff, ctxLlm("garbage text no match token"));
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/unparseable/i);
});

test("MATCH: with a non-numeric score => needs-human-review (unparseable)", async () => {
  const r = await roundTripLayer.verify(fact, diff, ctxLlm("MATCH:abc"));
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/unparseable/i);
});

test("advisory layer never returns fail — all non-pass outcomes are needs-human-review", async () => {
  const cases = [
    ctxLlm("garbage"),
    ctxLlm("MATCH:0.1"),
    {} as VerifyCtx,
  ];
  for (const ctx of cases) {
    const r = await roundTripLayer.verify(fact, diff, ctx);
    expect(r.verdict).not.toBe("fail");
  }
});
