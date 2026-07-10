import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const HOOK = resolve(process.cwd(), ".claude/hooks/protect-facts.sh");

function runHook(input: object): { stdout: string; exitCode: number } {
  const result = spawnSync("bash", [HOOK], {
    input: JSON.stringify(input),
    encoding: "utf-8",
  });
  return { stdout: result.stdout ?? "", exitCode: result.status ?? -1 };
}

describe("protect-facts hook", () => {
  test("blocks Write to .facts", () => {
    const r = runHook({ tool_name: "Write", tool_input: { file_path: ".facts" } });
    expect(r.stdout).toContain('"permissionDecision":"deny"');
    expect(r.exitCode).toBe(0);
  });

  test("blocks Edit to .facts.staging", () => {
    const r = runHook({ tool_name: "Edit", tool_input: { file_path: ".facts.staging" } });
    expect(r.stdout).toContain('"permissionDecision":"deny"');
  });

  test("blocks MultiEdit to .facts", () => {
    const r = runHook({ tool_name: "MultiEdit", tool_input: { file_path: ".facts" } });
    expect(r.stdout).toContain('"permissionDecision":"deny"');
  });

  test("blocks Bash redirect to .facts", () => {
    const r = runHook({ tool_name: "Bash", tool_input: { command: "echo foo >> .facts" } });
    expect(r.stdout).toContain('"permissionDecision":"deny"');
  });

  test("blocks Bash tee to .facts.staging", () => {
    const r = runHook({
      tool_name: "Bash",
      tool_input: { command: "echo foo | tee -a .facts.staging" },
    });
    expect(r.stdout).toContain('"permissionDecision":"deny"');
  });

  test("blocks Bash sed -i on .facts", () => {
    const r = runHook({ tool_name: "Bash", tool_input: { command: "sed -i 's/old/new/' .facts" } });
    expect(r.stdout).toContain('"permissionDecision":"deny"');
  });

  test("blocks git mv against .facts.staging", () => {
    const r = runHook({ tool_name: "Bash", tool_input: { command: "git mv .facts.staging x" } });
    expect(r.stdout).toContain('"permissionDecision":"deny"');
  });

  test("blocks git checkout -- .facts", () => {
    const r = runHook({
      tool_name: "Bash",
      tool_input: { command: "git checkout main -- .facts" },
    });
    expect(r.stdout).toContain('"permissionDecision":"deny"');
  });

  test("blocks git commit --no-verify", () => {
    const r = runHook({
      tool_name: "Bash",
      tool_input: { command: "git commit --no-verify -m foo" },
    });
    expect(r.stdout).toContain('"permissionDecision":"deny"');
  });

  test("strips bash -c wrapper before checking", () => {
    const r = runHook({
      tool_name: "Bash",
      tool_input: { command: 'bash -c "echo foo >> .facts"' },
    });
    expect(r.stdout).toContain('"permissionDecision":"deny"');
  });

  test("allows unrelated Bash command", () => {
    const r = runHook({ tool_name: "Bash", tool_input: { command: "ls -la" } });
    expect(r.stdout).toBe("");
    expect(r.exitCode).toBe(0);
  });

  test("allows Write to unrelated file", () => {
    const r = runHook({ tool_name: "Write", tool_input: { file_path: "src/foo.ts" } });
    expect(r.stdout).toBe("");
    expect(r.exitCode).toBe(0);
  });

  test("allows Read on .facts (not blocked — read is fine)", () => {
    const r = runHook({ tool_name: "Read", tool_input: { file_path: ".facts" } });
    expect(r.stdout).toBe("");
    expect(r.exitCode).toBe(0);
  });

  // D2 sidecar (spec 2026-07-04): .facts.evidence carries the layer-H evidence
  // bundles and gets the same deny semantics as .facts/.facts.staging.
  test("denies Write to .facts.evidence (sidecar has same protection as the ledger)", () => {
    const r = runHook({ tool_name: "Write", tool_input: { file_path: ".facts.evidence" } });
    expect(r.stdout).toContain('"permissionDecision":"deny"');
  });

  // FP-4 (docs/agent-docs/HOOK-FALSE-POSITIVE-REGISTER.md): the redirect rule must fire
  // only on a redirect OPERATOR. A `->` arrow inside quoted message text is prose, not a
  // redirect — the 2026-07-08 close-out commit was denied for exactly this phrasing.
  test("allows arrow-in-quoted-text mentioning .facts (FP-4: not a redirect)", () => {
    const r = runHook({
      tool_name: "Bash",
      tool_input: {
        command: `printf 'promote: staging -> .facts + evidence verdicts' > /tmp/commit-msg.txt`,
      },
    });
    expect(r.stdout).toBe("");
    expect(r.exitCode).toBe(0);
  });

  // FP-1 (docs/agent-docs/HOOK-FALSE-POSITIVE-REGISTER.md): echo/awk as separators or
  // pipe filters in a READ-ONLY compound command must not trip the mutation-verb rule.
  test("allows read-only compound with echo separator and .facts grep", () => {
    const r = runHook({
      tool_name: "Bash",
      tool_input: { command: 'echo "---"; grep -n "tier5" .facts | head -5' },
    });
    expect(r.stdout).toBe("");
    expect(r.exitCode).toBe(0);
  });
});
