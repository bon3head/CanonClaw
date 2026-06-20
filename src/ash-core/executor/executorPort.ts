export interface ExecutorTask { projectDir: string; prompt: string; failingTestPath: string; modelName: string; }
export interface ExecutorResult { ok: boolean; diff: string; output: string; }
export interface ExecutorAdapter { readonly name: string; run(task: ExecutorTask, proxyBaseUrl: string): Promise<ExecutorResult>; }
