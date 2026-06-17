import { runDispatch, type DispatchDeps } from "./a0-dispatch";
import type { DispatchTask } from "./lib/a0Dispatch";

export interface FleetJob {
  task: DispatchTask;
  deps: DispatchDeps;
}

export interface FleetResult {
  task: DispatchTask;
  contextId: string;
  passed: boolean;
  repairs: number;
}

/**
 * Run a fleet of dispatch jobs with bounded concurrency.
 * @param jobs Array of jobs containing the task and its dependencies.
 * @param concurrency Maximum number of parallel workers (default 3).
 * @returns Promise resolving to an array of results preserving input order.
 */
export async function runFleet(jobs: FleetJob[], concurrency = 3): Promise<FleetResult[]> {
  const results: FleetResult[] = new Array(jobs.length);
  let next = 0;

  async function worker() {
    while (next < jobs.length) {
      const i = next++;
      const r = await runDispatch(jobs[i].task, jobs[i].deps);
      results[i] = {
        task: jobs[i].task,
        contextId: r.contextId,
        passed: r.passed,
        repairs: r.repairs,
      };
    }
  }

  const n = Math.min(Math.max(1, concurrency), jobs.length);
  await Promise.all(Array.from({ length: n }, () => worker()));
  return results;
}
