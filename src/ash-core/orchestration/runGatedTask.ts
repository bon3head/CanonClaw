import type { ExecutorTask } from "../executor/executorPort";
import { runPlanExecuteLoop, type LoopDeps, type LoopOutcome } from "./planExecuteLoop";

export type GatedOutcome = LoopOutcome | { status: "skipped-already-green"; attempts: 0 };

// FAILING-TEST-FIRST enforcement (Sacred Principle): the deterministic gate must be RED before
// any free executor is allowed to modify the code. If the gate is already GREEN there is no
// genuine failing test to satisfy — skip execution rather than let the model invent busywork.
export async function runGatedTask(
  task: ExecutorTask,
  deps: LoopDeps,
  proxyBaseUrl: string,
): Promise<GatedOutcome> {
  const pre = await deps.runGate(task.projectDir);
  if (pre.ok) return { status: "skipped-already-green", attempts: 0 };
  return runPlanExecuteLoop(task, deps, proxyBaseUrl);
}
