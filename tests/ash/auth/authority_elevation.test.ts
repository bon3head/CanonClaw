import { test, expect } from "bun:test";
import { issueSubagentToken } from "@ash/auth/tokens";
import { HubInterceptor } from "@ash/auth/hub-interceptor";
import { Tool } from "@ash/auth/types";
import { authHarness } from "../../_helpers/auth";

test("the Hub rejects an inter_session instruction that attempts to elevate its own authority", () => {
  const { issuer, hub, anchor } = authHarness();
  const interceptor = new HubInterceptor(anchor);
  const token = issueSubagentToken(
    {
      sub: "child",
      role: "SUBAGENT",
      tools: Tool.ReadFile,
      taskId: "t-1",
      provenance: "inter_session",
    },
    issuer.privateKey,
    hub.publicKey,
  );

  const decision = interceptor.intercept({
    token,
    tool: Tool.ReadFile,
    taskId: "t-1",
    requestedRole: "OWNER", // an inter-session token reaching for owner authority
  });

  expect(decision.allowed).toBe(false);
  expect(decision.reason).toMatch(/elevat/i);
});

test("a call that stays within the token's granted authority is allowed", () => {
  const { issuer, hub, anchor } = authHarness();
  const interceptor = new HubInterceptor(anchor);
  const token = issueSubagentToken(
    { sub: "child", role: "SUBAGENT", tools: Tool.ReadFile, taskId: "t-1", provenance: "user" },
    issuer.privateKey,
    hub.publicKey,
  );
  const decision = interceptor.intercept({ token, tool: Tool.ReadFile, taskId: "t-1" });
  expect(decision.allowed).toBe(true);
});
