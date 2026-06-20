import { test, expect } from "bun:test";
import { OpenCodeAdapter } from "../../../src/ash-core/executor/openCodeAdapter";

test("runs opencode headless in projectDir and recovers the git diff", async () => {
  const calls: any[] = [];
  const spawn = (cmd: string, args: string[], opts: any) => {
    calls.push({ cmd, args, cwd: opts?.cwd });
    if (cmd === "git" && args[0] === "rev-parse") return { status: 0, stdout: "BEFORESHA\n", stderr: "" };
    if (cmd === "opencode") return { status: 0, stdout: "{}", stderr: "" };
    if (cmd === "git" && args[0] === "diff") return { status: 0, stdout: "DIFF-BODY", stderr: "" };
    return { status: 0, stdout: "", stderr: "" };
  };
  const a = new OpenCodeAdapter(spawn as any, () => {}); // 2nd arg = no-op writeConfig (avoid touching disk in unit)
  const r = await a.run(
    { projectDir: "/wt/p", prompt: "impl snake", failingTestPath: "t.test.ts", modelName: "prox/free-coder" },
    "http://localhost:4000/v1",
  );
  const oc = calls.find((c) => c.cmd === "opencode");
  expect(oc.args).toEqual(["run", "--dir", "/wt/p", "--model", "prox/free-coder", "--format", "json", "impl snake"]);
  expect(oc.cwd).toBe("/wt/p");
  expect(r.ok).toBe(true);
  expect(r.diff).toBe("DIFF-BODY");
});

test("ok is false and stderr captured when opencode exits non-zero", async () => {
  const spawn = (cmd: string, args: string[], _opts: any) => {
    if (cmd === "git" && args[0] === "rev-parse") return { status: 0, stdout: "S\n", stderr: "" };
    if (cmd === "opencode") return { status: 1, stdout: "", stderr: "boom" };
    if (cmd === "git" && args[0] === "diff") return { status: 0, stdout: "", stderr: "" };
    return { status: 0, stdout: "", stderr: "" };
  };
  const a = new OpenCodeAdapter(spawn as any, () => {});
  const r = await a.run({ projectDir: "/wt/p", prompt: "x", failingTestPath: "t", modelName: "prox/free-coder" }, "http://localhost:4000/v1");
  expect(r.ok).toBe(false);
  expect(r.output).toContain("boom");
});
