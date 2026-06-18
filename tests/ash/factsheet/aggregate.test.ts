// tests/ash/factsheet/aggregate.test.ts
import { test, expect } from "bun:test";
import { aggregate } from "@ash/factsheet/pipeline";
import type { LayerResult, LayerVerifier } from "@ash/factsheet/types";

const stubLayer = (layer: LayerResult["layer"], required: boolean): LayerVerifier => ({
  layer,
  required,
  verify: async () => ({ layer, verdict: "pass", reason: "" }),
});

const res = (layer: LayerResult["layer"], verdict: LayerResult["verdict"]): LayerResult => ({
  layer,
  verdict,
  reason: "",
});

test("all required layers pass => overall pass", () => {
  const layers = [stubLayer("A", true), stubLayer("B", true)];
  expect(aggregate([res("A", "pass"), res("B", "pass")], layers)).toBe("pass");
});

test("any required fail => overall fail (even if others pass)", () => {
  const layers = [stubLayer("A", true), stubLayer("B", true)];
  expect(aggregate([res("A", "pass"), res("B", "fail")], layers)).toBe("fail");
});

test("no fail but a required needs-human-review => overall needs-human-review", () => {
  const layers = [stubLayer("A", true), stubLayer("B", true)];
  expect(aggregate([res("A", "pass"), res("B", "needs-human-review")], layers)).toBe(
    "needs-human-review",
  );
});

test("a required layer with no result => needs-human-review (cannot claim pass unrun)", () => {
  const layers = [stubLayer("A", true), stubLayer("B", true)];
  expect(aggregate([res("A", "pass")], layers)).toBe("needs-human-review");
});

test("an optional layer's fail does NOT fail the overall verdict", () => {
  const layers = [stubLayer("A", true), stubLayer("E", false)];
  expect(aggregate([res("A", "pass"), res("E", "fail")], layers)).toBe("pass");
});

test("required fail + optional fail => fail (fail dominates, optional ignored)", () => {
  const layers = [stubLayer("A", true), stubLayer("E", false)];
  expect(aggregate([res("A", "fail"), res("E", "fail")], layers)).toBe("fail");
});
