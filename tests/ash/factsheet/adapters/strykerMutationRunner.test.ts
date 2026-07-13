// tests/ash/factsheet/adapters/strykerMutationRunner.test.ts
// v2 contract (ledger §B3): conf-file invocation + json-report parse, fail-closed.
import { expect, test } from "bun:test";
import { makeStrykerMutationRunner } from "@ash/factsheet/adapters/strykerMutationRunner";

type RunResult = { code: number; stdout: string; stderr: string };

type FakeWorld = {
  written: Record<string, string>;
  cmds: string[];
};

function makeDeps(opts: { code?: number; report?: string | null }): {
  deps: Parameters<typeof makeStrykerMutationRunner>[0];
  world: FakeWorld;
} {
  const world: FakeWorld = { written: {}, cmds: [] };
  const deps = {
    run: (cmd: string): RunResult => {
      world.cmds.push(cmd);
      return { code: opts.code ?? 0, stdout: "", stderr: "" };
    },
    writeFile: (path: string, content: string): void => {
      world.written[path] = content;
    },
    readFile: (_path: string): string | null =>
      opts.report === undefined ? JSON.stringify({ killed: 0, totalValid: 0 }) : opts.report,
  };
  return { deps, world };
}

// --- Test A ---
test("writes ephemeral stryker.conf.json (command runner wraps testCmd, mutate scoped to target, json reporter) and invokes `npx stryker run stryker.conf.json`", async () => {
  const { deps, world } = makeDeps({});
  const runner = makeStrykerMutationRunner(deps);
  await runner.run("bun test tests/x.test.ts", "src/ash-core/factsheet/layers/mutation.ts");
  expect(world.cmds).toEqual(["npx stryker run stryker.conf.json"]);
  expect(JSON.parse(world.written["stryker.conf.json"] ?? "null")).toEqual({
    testRunner: "command",
    commandRunner: { command: "bun test tests/x.test.ts" },
    mutate: ["src/ash-core/factsheet/layers/mutation.ts"],
    reporters: ["json"],
  });
});

// --- Test B ---
test("parses reports/mutation/mutation.json {killed, totalValid} => {mutantsKilled, mutantsTotal}", async () => {
  const { deps } = makeDeps({ report: JSON.stringify({ killed: 2, totalValid: 3 }) });
  const runner = makeStrykerMutationRunner(deps);
  const result = await runner.run("bun test tests/x.test.ts", "src/file.ts");
  expect(result).toEqual({ mutantsTotal: 3, mutantsKilled: 2 });
});

// --- Test C ---
test("non-zero exit => fail-closed {0,0} even when a valid report file exists", async () => {
  const { deps } = makeDeps({ code: 1, report: JSON.stringify({ killed: 5, totalValid: 6 }) });
  const runner = makeStrykerMutationRunner(deps);
  const result = await runner.run("bun test tests/x.test.ts", "src/file.ts");
  expect(result).toEqual({ mutantsTotal: 0, mutantsKilled: 0 });
});

// --- Test D ---
test("missing report file (readFile null) => fail-closed {0,0}", async () => {
  const { deps } = makeDeps({ report: null });
  const runner = makeStrykerMutationRunner(deps);
  const result = await runner.run("bun test tests/x.test.ts", "src/file.ts");
  expect(result).toEqual({ mutantsTotal: 0, mutantsKilled: 0 });
});

// --- Test E ---
test("malformed JSON in report => fail-closed {0,0}", async () => {
  const { deps } = makeDeps({ report: "not json {{{" });
  const runner = makeStrykerMutationRunner(deps);
  const result = await runner.run("bun test tests/x.test.ts", "src/file.ts");
  expect(result).toEqual({ mutantsTotal: 0, mutantsKilled: 0 });
});

// --- Test F ---
test("report missing killed/totalValid numeric keys => fail-closed {0,0}", async () => {
  const { deps } = makeDeps({ report: JSON.stringify({ mutationScore: 75, killed: "2" }) });
  const runner = makeStrykerMutationRunner(deps);
  const result = await runner.run("bun test tests/x.test.ts", "src/file.ts");
  expect(result).toEqual({ mutantsTotal: 0, mutantsKilled: 0 });
});
