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

test("both A0 CLIs wire the REAL host gate (fleet no longer stubs runGate)", () => {
  const fleet = readFileSync("scripts/a0-fleet-cli.ts", "utf-8");
  const dispatch = readFileSync("scripts/a0-dispatch-cli.ts", "utf-8");
  expect(fleet).toContain("runHostGate");
  expect(dispatch).toContain("runHostGate");
  // the fleet CLI must NOT stub the gate as always-ok
  expect(fleet).not.toMatch(/runGate:\s*async\s*\(\)\s*=>\s*\(\{\s*ok:\s*true/);
});
