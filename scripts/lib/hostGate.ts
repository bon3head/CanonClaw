import { spawnSync } from "node:child_process";

export interface GateResult {
  ok: boolean;
  output: string;
}

export type SpawnFn = typeof spawnSync;

/**
 * The real host gate for an A0-implemented diff: chown the A0-written project files to the
 * host uid (so `bun test` can read them), then run `bun test` on the target. Fail-closed:
 * a non-zero test exit => { ok: false }. `spawn` is injected for deterministic unit testing.
 *
 * Shared by both the single-dispatch CLI and the fleet CLI so every A0 diff — including
 * fleet jobs spread across preset pools — passes the SAME real gate (no stub).
 */
export function runHostGate(
  project = "canonclaw",
  testTarget: string = process.env.A0_GATE_TEST ?? "tests/scripts/",
  spawn: SpawnFn = spawnSync,
): GateResult {
  spawn(
    "docker",
    [
      "exec",
      "agent-zero",
      "sh",
      "-c",
      `chown -R 1000:1000 /a0/usr/projects/${project}/scripts /a0/usr/projects/${project}/tests 2>/dev/null || true`,
    ],
    { encoding: "utf-8" },
  );
  const r = spawn("bun", ["test", testTarget], { encoding: "utf-8" });
  return { ok: r.status === 0, output: (r.stdout ?? "") + (r.stderr ?? "") };
}
