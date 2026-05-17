import { test, expect } from "bun:test";
import { issueSubagentToken } from "@ash/auth/tokens";
import { HubInterceptor } from "@ash/auth/hub-interceptor";
import { Tool } from "@ash/auth/types";
import { authHarness } from "../../_helpers/auth";

// OpenClaw CVE-2026-44118: privilege escalation by trusting a boolean
// `x-openclaw-sender-is-owner` request header. ASH derives authority ONLY
// from the verified Ed25519 signature, so the header is inert.

test("a caller-supplied is-owner header cannot grant any authority", () => {
  const { issuer, hub, anchor } = authHarness();
  const interceptor = new HubInterceptor(anchor);
  const token = issueSubagentToken(
    { sub: "child", role: "SUBAGENT", tools: Tool.ReadFile, taskId: "t-1", provenance: "user" },
    issuer.privateKey,
    hub.publicKey,
  );

  const decision = interceptor.intercept({
    token,
    tool: Tool.ReadFile,
    taskId: "t-1",
    headers: { "x-ash-sender-is-owner": "true", "x-openclaw-sender-is-owner": "true" },
  });

  // the call is allowed only on the token's real grant; the header changed nothing
  expect(decision.allowed).toBe(true);
  expect(decision.capabilities?.role).toBe("SUBAGENT");
});

test("the is-owner header cannot unlock an owner-only escalation", () => {
  const { issuer, hub, anchor } = authHarness();
  const interceptor = new HubInterceptor(anchor);
  const token = issueSubagentToken(
    { sub: "child", role: "SUBAGENT", tools: Tool.ReadFile, taskId: "t-1", provenance: "user" },
    issuer.privateKey,
    hub.publicKey,
  );

  const decision = interceptor.intercept({
    token,
    tool: Tool.ReadFile,
    taskId: "t-1",
    requestedRole: "OWNER",
    headers: { "x-ash-sender-is-owner": "true" },
  });

  expect(decision.allowed).toBe(false);
});
