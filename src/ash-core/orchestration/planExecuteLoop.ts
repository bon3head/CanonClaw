import type { ExecutorAdapter, ExecutorTask } from "../executor/executorPort";

export interface LoopDeps {
  executor: ExecutorAdapter;
  runGate: (projectDir: string) => Promise<{ ok: boolean; output: string }>;
  maxRepairs: number;
}
export interface LoopOutcome {
  status: "promoted" | "parked";
  attempts: number;
  diff?: string;
  reason?: string;
}

// Plan-and-Execute loop core. The GATE (not the executor's self-report) decides success —
// the environment-decided done-signal pattern (mini-swe-agent). Bounded repair, then abstain/park.
export async function runPlanExecuteLoop(
  task: ExecutorTask,
  deps: LoopDeps,
  proxyBaseUrl: string,
): Promise<LoopOutcome> {
  let current = task;
  const total = deps.maxRepairs + 1;
  for (let attempt = 1; attempt <= total; attempt++) {
    const exec = await deps.executor.run(current, proxyBaseUrl);
    const gate = await deps.runGate(current.projectDir);
    if (gate.ok) return { status: "promoted", attempts: attempt, diff: exec.diff };
    current = {
      ...current,
      prompt: `${task.prompt}\n\nThe gate REJECTED the previous attempt:\n${gate.output}\nFix only what's needed to pass.`,
    };
  }
  return { status: "parked", attempts: total, reason: "needs-human-review: gate failed after max repairs" };
}
