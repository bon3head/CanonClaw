import type { ExecutorTask, ExecutorResult, ExecutorAdapter } from "./executorPort";

export type DispatchFn = (
  task: { message: string; projectName?: string; lifetimeHours?: number },
  deps: unknown,
) => Promise<{ contextId: string; passed: boolean; repairs: number }>;

export interface A0AdapterOpts {
  projectName?: string; // A0 project (preset); default "canonclaw"
  deps?: unknown;       // DispatchDeps passed through to runDispatch
}

// LEGACY adapter: Agent Zero behind the executor port. A0 runs its own KAME inference,
// so proxyBaseUrl and task.modelName are intentionally ignored here. Not extended.
export class A0Adapter implements ExecutorAdapter {
  readonly name = "agent-zero";
  constructor(private dispatch: DispatchFn, private opts: A0AdapterOpts = {}) {}

  async run(task: ExecutorTask, _proxyBaseUrl: string): Promise<ExecutorResult> {
    const r = await this.dispatch(
      { message: task.prompt, projectName: this.opts.projectName ?? "canonclaw" },
      this.opts.deps ?? {},
    );
    return {
      ok: r.passed,
      diff: "", // A0 host gate validates in its own bind-mounted worktree; diff recovery is out-of-band (legacy)
      output: `a0 context=${r.contextId} repairs=${r.repairs} passed=${r.passed}`,
    };
  }
}
