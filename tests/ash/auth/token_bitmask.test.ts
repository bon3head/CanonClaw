import { test, expect } from "bun:test";
import { issueSubagentToken, openSubagentToken } from "@ash/auth/tokens";
import { Tool } from "@ash/auth/types";
import { authHarness } from "../../_helpers/auth";

test("a SUBAGENT_TOKEN encodes permitted tools as a bitmask and is bound to one task_id", () => {
  const { issuer, hub } = authHarness();
  const token = issueSubagentToken(
    {
      sub: "agent-3",
      role: "SUBAGENT",
      tools: Tool.ReadFile | Tool.ShellExec,
      taskId: "task-42",
      provenance: "user",
    },
    issuer.privateKey,
    hub.publicKey,
  );
  const claims = openSubagentToken(token, hub.privateKey, issuer.publicKey);

  expect(claims.tools & Tool.ReadFile).toBe(Tool.ReadFile);
  expect(claims.tools & Tool.ShellExec).toBe(Tool.ShellExec);
  expect(claims.tools & Tool.WriteFile).toBe(0);
  expect(claims.taskId).toBe("task-42");
});
