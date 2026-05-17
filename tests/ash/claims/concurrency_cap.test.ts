import { test, expect } from "bun:test";
import { ClaimRegistry } from "@ash/claims/claim-registry";
import { ClaimError } from "@ash/claims/types";
import { mutableClock } from "../../_helpers/clock";

test("max_concurrent_arms blocks a new claim once the Hub concurrency limit is reached", () => {
  const reg = new ClaimRegistry(mutableClock().now, { maxConcurrentArms: 2 });
  reg.claim("agent-A", { kind: "file", id: "f1" });
  reg.claim("agent-A", { kind: "file", id: "f2" });

  expect(() => reg.claim("agent-A", { kind: "file", id: "f3" })).toThrow(ClaimError);
});

test("releasing a claim frees a concurrency slot for a new claim", () => {
  const reg = new ClaimRegistry(mutableClock().now, { maxConcurrentArms: 1 });
  const claim = reg.claim("agent-A", { kind: "file", id: "f1" });
  reg.release(claim.claimId);
  expect(reg.claim("agent-A", { kind: "file", id: "f2" })).toBeTruthy();
});
