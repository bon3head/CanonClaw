/**
 * D5 (spec 2026-07-04, closes O8): repo-owned command template allowlist.
 * Staged fact commands are UNTRUSTED input to the CI bot — they are never
 * executed as shell strings. A command either parses against one of these
 * templates into a shell-free argv invocation, or it is null and the caller
 * MUST route it to needs-human-review.
 */

export interface TemplateInvocation {
  template: "bun-test" | "hub-pytest" | "hub-vitest";
  /** repo-relative; execFileSync(argv[0], argv.slice(1), { cwd }) — NO shell, ever */
  cwd: string;
  argv: string[];
}

const BUN_TEST_PATH = /^tests\/[A-Za-z0-9._/-]+$/;
const HUB_PYTEST_PATH = /^tests\/(backend|e2e)\/[A-Za-z0-9._-]+\.py$/;
// -k selects test NAMES (data, strict charset) — never code. python -c stays null by design.
const HUB_PYTEST_K = / -k (?:'([A-Za-z0-9_ ]+)'|([A-Za-z0-9_]+))$/;
const HUB_PYTEST_PREFIX = "cd stack/ai-hub-manager && .venv/bin/python -m pytest ";
const HUB_VITEST_PATH = /^tests\/[A-Za-z0-9._-]+\.spec\.js$/;
const HUB_VITEST_PREFIX = "cd stack/ai-hub-manager/frontend && npx vitest run ";

/**
 * Fail-closed parse of a staged fact's command string against the repo-owned
 * template set. Returns null for ANY non-conforming input — the caller must
 * treat null as needs-human-review, never execute.
 */
export function parseFactCommand(command: string): TemplateInvocation | null {
  const tokens = command.trim().split(/\s+/);
  if (tokens[0] === "bun" && tokens[1] === "test" && tokens.length > 2) {
    const paths = tokens.slice(2);
    if (paths.every((p) => BUN_TEST_PATH.test(p) && !p.includes(".."))) {
      return { template: "bun-test", cwd: "", argv: ["bun", "test", ...paths] };
    }
  }
  if (command.startsWith(HUB_PYTEST_PREFIX)) {
    let rest = command.slice(HUB_PYTEST_PREFIX.length).trim();
    const argvTail: string[] = [];
    if (rest.endsWith(" -q")) {
      rest = rest.slice(0, -" -q".length).trim();
      argvTail.push("-q");
    }
    const k = rest.match(HUB_PYTEST_K);
    if (k) {
      argvTail.unshift("-k", k[1] ?? k[2]);
      rest = rest.slice(0, k.index).trim();
    }
    const paths = rest === "" ? [] : rest.split(/\s+/);
    if (paths.length > 0 && paths.every((p) => HUB_PYTEST_PATH.test(p) && !p.includes(".."))) {
      return {
        template: "hub-pytest",
        cwd: "stack/ai-hub-manager",
        argv: [".venv/bin/python", "-m", "pytest", ...paths, ...argvTail],
      };
    }
  }
  if (command.startsWith(HUB_VITEST_PREFIX)) {
    const paths = command.slice(HUB_VITEST_PREFIX.length).trim().split(/\s+/);
    if (paths.length > 0 && paths.every((p) => HUB_VITEST_PATH.test(p) && !p.includes(".."))) {
      return {
        template: "hub-vitest",
        cwd: "stack/ai-hub-manager/frontend",
        argv: ["npx", "vitest", "run", ...paths],
      };
    }
  }
  return null;
}
