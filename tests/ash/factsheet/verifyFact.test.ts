// tests/ash/factsheet/verifyFact.test.ts
import { test, expect } from "bun:test";
import { verifyFact } from "@ash/factsheet/pipeline";
import type { Diff, Fact, LayerResult, LayerVerifier, VerifyCtx } from "@ash/factsheet/types";

const fact: Fact = { id: "f1", label: "x", lifecycle: "spec", tags: [] };
const diff: Diff = { implHash: "ih", testHash: "th", changedFiles: [] };
const ctx = { now: () => 42 } as unknown as VerifyCtx;

const layer = (
  id: LayerResult["layer"],
  required: boolean,
  verdict: LayerResult["verdict"],
  calls: string[],
): LayerVerifier => ({
  layer: id,
  required,
  verify: async () => {
    calls.push(id);
    return { layer: id, verdict, reason: "" };
  },
});

test("verifyFact runs all layers and records overall pass + hashes + timestamp", async () => {
  const calls: string[] = [];
  const rec = await verifyFact(fact, diff, ctx, [
    layer("A", true, "pass", calls),
    layer("C", true, "pass", calls),
  ]);
  expect(calls).toEqual(["A", "C"]);
  expect(rec.overall).toBe("pass");
  expect(rec.factId).toBe("f1");
  expect(rec.implHash).toBe("ih");
  expect(rec.testHash).toBe("th");
  expect(rec.at).toBe(42);
  expect(rec.results).toHaveLength(2);
});

test("verifyFact short-circuits: a required fail stops later layers from running", async () => {
  const calls: string[] = [];
  const rec = await verifyFact(fact, diff, ctx, [
    layer("A", true, "fail", calls),
    layer("D", true, "pass", calls),
  ]);
  expect(calls).toEqual(["A"]); // D never ran
  expect(rec.overall).toBe("fail");
  expect(rec.results).toHaveLength(1);
});

test("verifyFact does NOT short-circuit on an optional layer fail", async () => {
  const calls: string[] = [];
  const rec = await verifyFact(fact, diff, ctx, [
    layer("A", false, "fail", calls),  // optional fail
    layer("C", true,  "pass", calls),  // required pass — must still run
  ]);
  expect(calls).toEqual(["A", "C"]);   // both ran
  expect(rec.overall).toBe("pass");    // optional fail does not gate
  expect(rec.results).toHaveLength(2);
});
