// SP2 ki-fleet-gated-dispatch: the host gate (chown A0-written files -> bun test) is a
// shared, injectable unit so BOTH the single-dispatch and the fleet CLIs run the REAL
// gate (not a stub). Fail-closed: a non-zero `bun test` => gate not ok. spawn is injected
// so this is deterministic (no real docker/bun in the unit test).
import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { runHostGate } from "../../scripts/lib/hostGate";

test("runHostGate chowns the project's files then runs bun test, ok iff status 0", () => {
  const calls: { cmd: string; args: string[] }[] = [];
  const fakeSpawn = ((cmd: string, args: string[]) => {
    calls.push({ cmd, args });
    return cmd === "bun" ? { status: 0, stdout: "PASS", stderr: "" } : { status: 0, stdout: "", stderr: "" };
  }) as any;
  const r = runHostGate("canonclaw-coder", "tests/x.test.ts", fakeSpawn);
  expect(r.ok).toBe(true);
  expect(calls[0].cmd).toBe("docker"); // chown step
  expect(calls[0].args.join(" ")).toContain("canonclaw-coder"); // the preset's project dir
  expect(calls[1].cmd).toBe("bun");
  expect(calls[1].args).toEqual(["test", "tests/x.test.ts"]);
});

test("runHostGate is fail-closed: a non-zero bun test => not ok, output captured", () => {
  const fakeSpawn = ((cmd: string) =>
    cmd === "bun" ? { status: 1, stdout: "", stderr: "FAIL tests/x" } : { status: 0, stdout: "", stderr: "" }) as any;
  const r = runHostGate("canonclaw", "tests/x.test.ts", fakeSpawn);
  expect(r.ok).toBe(false);
  expect(r.output).toContain("FAIL tests/x");
});

test("runHostGate runs `bun test` IN the A0-written worktree (cwd), not the controller cwd", () => {
  // ki-gate-tree-coupling: the decoupling bug was that `bun test` ran with no cwd, so it
  // tested the controller's live repo instead of the worktree A0 actually wrote into. The
  // gate MUST run in the A0 project worktree so it verifies A0's real diff (sub-clause b).
  const calls: { cmd: string; args: string[]; opts: any }[] = [];
  const fakeSpawn = ((cmd: string, args: string[], opts: any) => {
    calls.push({ cmd, args, opts });
    return cmd === "bun" ? { status: 0, stdout: "PASS", stderr: "" } : { status: 0, stdout: "", stderr: "" };
  }) as any;
  // the explicit worktree path (what the fleet passes per preset) is where the gate must run.
  runHostGate("canonclaw-gptoss", "tests/x.test.ts", fakeSpawn, "/wt/canonclaw-gptoss");
  const bunCall = calls.find((c) => c.cmd === "bun");
  expect(bunCall?.opts?.cwd).toBe("/wt/canonclaw-gptoss");
});

test("runHostGate defaults the gate cwd to the project's A0 worktree (per-preset, A0_PROJECTS_DIR-rooted)", () => {
  // The single-dispatch CLI passes no explicit cwd; the fleet passes each preset's projectName.
  // Either way the gate must land in THAT project's bind-mounted worktree — proving each preset
  // job is verified against its own A0-written tree, never the controller's repo.
  const prevBase = process.env.A0_PROJECTS_DIR;
  const prevCwd = process.env.A0_GATE_CWD;
  process.env.A0_PROJECTS_DIR = "/wt-base";
  delete process.env.A0_GATE_CWD;
  try {
    const calls: { cmd: string; opts: any }[] = [];
    const fakeSpawn = ((cmd: string, _args: string[], opts: any) => {
      calls.push({ cmd, opts });
      return { status: 0, stdout: "", stderr: "" };
    }) as any;
    runHostGate("canonclaw-mistral", "tests/x.test.ts", fakeSpawn);
    const bunCall = calls.find((c) => c.cmd === "bun");
    expect(bunCall?.opts?.cwd).toBe("/wt-base/canonclaw-mistral");
  } finally {
    if (prevBase === undefined) delete process.env.A0_PROJECTS_DIR;
    else process.env.A0_PROJECTS_DIR = prevBase;
    if (prevCwd !== undefined) process.env.A0_GATE_CWD = prevCwd;
  }
});

test("both A0 CLIs wire the REAL host gate (fleet no longer stubs runGate)", () => {
  const fleet = readFileSync("scripts/a0-fleet-cli.ts", "utf-8");
  const dispatch = readFileSync("scripts/a0-dispatch-cli.ts", "utf-8");
  expect(fleet).toContain("runHostGate");
  expect(dispatch).toContain("runHostGate");
  // the fleet CLI must NOT stub the gate as always-ok
  expect(fleet).not.toMatch(/runGate:\s*async\s*\(\)\s*=>\s*\(\{\s*ok:\s*true/);
});
