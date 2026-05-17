import { test, expect } from "bun:test";
import { ClaimRegistry } from "@ash/claims/claim-registry";
import { mutableClock } from "../../_helpers/clock";

test("a crashed agent's lease expires and its resource is auto-released", () => {
  const clock = mutableClock();
  const reg = new ClaimRegistry(clock.now, { leaseMs: 30_000 });
  reg.claim("agent-A", { kind: "file", id: "/sandbox/x" });
  expect(reg.isClaimed({ kind: "file", id: "/sandbox/x" })).toBe(true);

  clock.advance(31_000); // agent-A crashed — no heartbeat, lease lapses
  expect(reg.isClaimed({ kind: "file", id: "/sandbox/x" })).toBe(false);

  // the resource is free again for another agent
  expect(reg.claim("agent-B", { kind: "file", id: "/sandbox/x" })).toBeTruthy();
});

test("a heartbeat extends the lease so a live agent keeps its claim", () => {
  const clock = mutableClock();
  const reg = new ClaimRegistry(clock.now, { leaseMs: 30_000 });
  const claim = reg.claim("agent-A", { kind: "file", id: "/sandbox/y" });

  clock.advance(20_000);
  reg.heartbeat(claim.claimId);
  clock.advance(20_000); // 40s elapsed, but the heartbeat reset the lease at 20s

  expect(reg.isClaimed({ kind: "file", id: "/sandbox/y" })).toBe(true);
});
