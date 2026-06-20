import { spawnSync } from "node:child_process";

export interface GateResult {
  ok: boolean;
  output: string;
}

export type SpawnFn = typeof spawnSync;

/** Host directory that the A0 container's `/a0/usr/projects` bind-mount maps to. */
export function a0ProjectsDir(): string {
  return process.env.A0_PROJECTS_DIR ?? `${process.env.HOME}/agent-zero/agent-zero/usr/projects`;
}

/**
 * The real host gate for an A0-implemented diff: chown the A0-written project files to the
 * host uid (so `bun test` can read them), then run `bun test` ON THE WORKTREE A0 WROTE INTO.
 * Fail-closed: a non-zero test exit => { ok: false }. `spawn` is injected for deterministic
 * unit testing.
 *
 * ki-gate-tree-coupling: `bun test` MUST run with `cwd` = the A0 project's host worktree, NOT
 * the controller's cwd. Without it the gate silently tested the controller's live repo while
 * A0 wrote into its own worktree — so A0's diff was never actually verified (sub-clause b).
 * The default cwd is derived from `project` (the bind-mounted worktree); the fleet passes an
 * explicit per-preset path. The container has no `bun`, so the gate runs on the host.
 *
 * Shared by both the single-dispatch CLI and the fleet CLI so every A0 diff — including
 * fleet jobs spread across preset pools — passes the SAME real gate (no stub).
 */
export function runHostGate(
  project = "canonclaw",
  testTarget: string = process.env.A0_GATE_TEST ?? "tests/scripts/",
  spawn: SpawnFn = spawnSync,
  cwd: string = process.env.A0_GATE_CWD ?? `${a0ProjectsDir()}/${project}`,
): GateResult {
  spawn(
    "docker",
    [
      "exec",
      "agent-zero",
      "sh",
      "-c",
      // chown the code dirs A0 implements into (not node_modules) so the host `bun test` can read them.
      `chown -R 1000:1000 /a0/usr/projects/${project}/scripts /a0/usr/projects/${project}/tests /a0/usr/projects/${project}/src 2>/dev/null || true`,
    ],
    { encoding: "utf-8" },
  );
  const r = spawn("bun", ["test", testTarget], { encoding: "utf-8", cwd });
  return { ok: r.status === 0, output: (r.stdout ?? "") + (r.stderr ?? "") };
}
