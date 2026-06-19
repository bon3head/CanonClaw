// Phase 1 bridge proof: a real helper the Phase 2 a0-dispatch driver needs.
// buildDispatchBody encodes the A0 /api/api_message invariant that project_name +
// agent_profile are accepted ONLY on the first message; on a continuation you send
// context_id and must NOT resend them.
import { test, expect } from "bun:test";
import {
  buildDispatchBody,
  parseApiResponse,
  parseLogProgress,
  nextRepairMessage,
} from "../../scripts/lib/a0Dispatch";

test("nextRepairMessage embeds the failure output and the minimal-change + no-edit-test rules", () => {
  const m = nextRepairMessage("FAIL tests/x.test.ts: expected 5, got 4");
  expect(m).toContain("FAIL tests/x.test.ts: expected 5, got 4");
  expect(m.toLowerCase()).toContain("minimal");
  expect(m.toLowerCase()).toContain("do not edit the test");
});

test("parseLogProgress extracts log.progress from an api_log_get response", () => {
  expect(parseLogProgress(JSON.stringify({ context_id: "c", log: { progress: 0.5, items: [] } }))).toBe(0.5);
});

test("parseLogProgress returns undefined when log.progress is absent", () => {
  expect(parseLogProgress(JSON.stringify({ log: {} }))).toBeUndefined();
});

test("parseApiResponse returns contextId + response on success", () => {
  const r = parseApiResponse(JSON.stringify({ context_id: "c1", response: "done", error: null }));
  expect(r).toEqual({ contextId: "c1", response: "done" });
});

test("parseApiResponse throws including the error text when error is present", () => {
  expect(() =>
    parseApiResponse(JSON.stringify({ context_id: "c1", response: null, error: "boom" })),
  ).toThrow("boom");
});

test("buildDispatchBody puts project_name + agent_profile on the FIRST message", () => {
  const body = buildDispatchBody({
    message: "implement X",
    projectName: "canonclaw",
    agentProfile: "facts-tdd-implementer",
  });
  expect(body).toEqual({
    message: "implement X",
    lifetime_hours: 24,
    project_name: "canonclaw",
    agent_profile: "facts-tdd-implementer",
  });
});

test("buildDispatchBody uses context_id and OMITS project_name/agent_profile on continuation", () => {
  const body = buildDispatchBody({
    message: "fix the failure",
    contextId: "ctx-123",
    projectName: "canonclaw",
    agentProfile: "facts-tdd-implementer",
  });
  expect(body).toEqual({
    message: "fix the failure",
    lifetime_hours: 24,
    context_id: "ctx-123",
  });
});

test("buildDispatchBody respects a custom lifetimeHours and defaults to 24", () => {
  expect(buildDispatchBody({ message: "hi", lifetimeHours: 6 })).toEqual({
    message: "hi",
    lifetime_hours: 6,
  });
  expect(buildDispatchBody({ message: "hi" })).toEqual({
    message: "hi",
    lifetime_hours: 24,
  });
});
