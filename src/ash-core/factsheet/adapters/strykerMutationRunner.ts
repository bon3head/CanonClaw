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

export function makeStrykerMutationRunner(deps: StrykerMutationRunnerDeps): MutationRunner {
  return {
    async run(testCmd: string, target: string): Promise<MutationResult> {
      deps.writeFile(
        CONF_PATH,
        JSON.stringify({
          testRunner: "command",
          commandRunner: { command: testCmd },
          mutate: [target],
          reporters: ["json"],
        }),
      );

      const { code } = deps.run(`npx stryker run ${CONF_PATH}`);
      if (code !== 0) return FAIL_CLOSED;

      const raw = deps.readFile(REPORT_PATH);
      if (raw === null) return FAIL_CLOSED;

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        return FAIL_CLOSED;
      }

      const j = parsed as { killed?: unknown; totalValid?: unknown };
      if (
        typeof j.killed !== "number" ||
        typeof j.totalValid !== "number" ||
        !Number.isFinite(j.killed) ||
        !Number.isFinite(j.totalValid)
      ) {
        return FAIL_CLOSED;
      }

      return { mutantsTotal: j.totalValid, mutantsKilled: j.killed };
    },
  };
}
