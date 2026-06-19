import { buildDispatchBody, parseApiResponse, nextRepairMessage, type DispatchTask } from "./lib/a0Dispatch";
import { clampMaxRepairs } from "./lib/a0Util";

export interface GateResult { ok: boolean; output: string }
export interface DispatchDeps {
  postMessage: (body: Record<string, unknown>) => Promise<string>;
  runGate: () => Promise<GateResult>;
  maxRepairs?: number;
}

export async function runDispatch(task: DispatchTask, deps: DispatchDeps): Promise<{ contextId: string; passed: boolean; repairs: number }> {
  const max = clampMaxRepairs(deps.maxRepairs ?? 3);
  const first = parseApiResponse(await deps.postMessage(buildDispatchBody(task)));
  const contextId = first.contextId;
  let gate = await deps.runGate();
  let repairs = 0;
  while (!gate.ok && repairs < max) {
    repairs++;
    await deps.postMessage(buildDispatchBody({ message: nextRepairMessage(gate.output), contextId }));
    gate = await deps.runGate();
  }
  return { contextId, passed: gate.ok, repairs };
}
