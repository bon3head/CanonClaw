/** Real Stryker MutationRunner adapter (v2 — conf-file invocation + json-report parse).
 * Injects `run` + file IO so unit tests use fakes — NO real Stryker execution in unit tests.
 * Vendor contract (ledger §B3, context7 /stryker-mutator/stryker-js):
 *   - ephemeral stryker.conf.json: {testRunner:"command", commandRunner:{command:testCmd}, mutate:[target], reporters:["json"]}
 *   - invocation: `npx stryker run stryker.conf.json`
 *   - results: reports/mutation/mutation.json (NOT stdout)
 * Fail-closed: non-zero exit OR missing/unparseable report OR missing numeric keys
 * => {mutantsTotal:0, mutantsKilled:0}. NEVER fabricates kill counts.
 */
import type { MutationResult, MutationRunner } from "../types";

type Run = (cmd: string) => { code: number; stdout: string; stderr: string };

export type StrykerMutationRunnerDeps = {
  run: Run;
  writeFile: (path: string, content: string) => void;
  readFile: (path: string) => string | null;
};

const FAIL_CLOSED: MutationResult = { mutantsTotal: 0, mutantsKilled: 0 };
const CONF_PATH = "stryker.conf.json";
const REPORT_PATH = "reports/mutation/mutation.json";

export function makeStrykerMutationRunner(
  deps: StrykerMutationRunnerDeps,
  options?: { ignorePatterns?: string[] },
): MutationRunner {
  return {
    async run(testCmd: string, target: string): Promise<MutationResult> {
      let code: number;
      try {
        const conf: Record<string, unknown> = {
          testRunner: "command",
          commandRunner: { command: testCmd },
          mutate: [target],
          reporters: ["json"],
        };
        if (options?.ignorePatterns) {
          conf.ignorePatterns = options.ignorePatterns;
        }

        deps.writeFile(CONF_PATH, JSON.stringify(conf));

        ({ code } = deps.run(`npx stryker run ${CONF_PATH}`));
      } catch {
        return FAIL_CLOSED;
      }
      if (code !== 0) return FAIL_CLOSED;

      const raw = deps.readFile(REPORT_PATH);
      if (raw === null) return FAIL_CLOSED;

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        return FAIL_CLOSED;
      }

      const j = parsed as { killed?: unknown; totalValid?: unknown; files?: unknown };
      if (
        typeof j.killed === "number" &&
        typeof j.totalValid === "number" &&
        Number.isFinite(j.killed) &&
        Number.isFinite(j.totalValid)
      ) {
        return { mutantsTotal: j.totalValid, mutantsKilled: j.killed };
      }

      // Fallback: mutation-testing-report-schema shape (root has no killed/totalValid;
      // per-mutant statuses live under files[path].mutants[]).
      if (j.files !== null && typeof j.files === "object") {
        const fileEntries = Object.values(j.files as Record<string, unknown>);
        const hasMutantsArray = fileEntries.some((fv) =>
          Array.isArray((fv as { mutants?: unknown } | null)?.mutants),
        );
        if (hasMutantsArray) {
          const KILLED_STATUSES = new Set(["Killed", "Timeout"]);
          const TOTAL_STATUSES = new Set(["Killed", "Timeout", "Survived", "NoCoverage"]);
          let mutantsKilled = 0;
          let mutantsTotal = 0;
          for (const fv of fileEntries) {
            const mutants = (fv as { mutants?: unknown } | null)?.mutants;
            if (!Array.isArray(mutants)) continue;
            for (const m of mutants) {
              const status = (m as { status?: unknown } | null)?.status;
              if (typeof status !== "string") continue;
              if (TOTAL_STATUSES.has(status)) mutantsTotal++;
              if (KILLED_STATUSES.has(status)) mutantsKilled++;
            }
          }
          return { mutantsTotal, mutantsKilled };
        }
      }

      return FAIL_CLOSED;
    },
  };
}
