// tests/ash/factsheet/adapters/strykerMutationRunner.test.ts
import { test, expect } from "bun:test";
import { makeStrykerMutationRunner } from "@ash/factsheet/adapters/strykerMutationRunner";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type RunResult = { code: number; stdout: string; stderr: string };

function makeRun(result: RunResult): (cmd: string) => RunResult {
  return (_cmd: string) => result;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

test("canned report with killed=2, total=3 => {mutantsTotal:3, mutantsKilled:2}", async () => {
  const stdout = `
Stryker 8.x mutation testing report
Mutants killed: 2
Mutants total: 3
mutationScore: 66.67
`;
  const runner = makeStrykerMutationRunner(makeRun({ code: 0, stdout, stderr: "" }));
  const result = await runner.run("bun test", "src/ash-core/factsheet/layers/confidence.ts");
  expect(result).toEqual({ mutantsTotal: 3, mutantsKilled: 2 });
});

test("non-zero exit code => fail-closed {0,0} regardless of output", async () => {
  const stdout = "Mutants killed: 5\nMutants total: 6";
  const runner = makeStrykerMutationRunner(makeRun({ code: 1, stdout, stderr: "" }));
  const result = await runner.run("bun test", "src/ash-core/factsheet/layers/confidence.ts");
  expect(result).toEqual({ mutantsTotal: 0, mutantsKilled: 0 });
});

test("zero exit but unparseable stdout => fail-closed {0,0}", async () => {
  const runner = makeStrykerMutationRunner(
    makeRun({ code: 0, stdout: "no numbers here at all", stderr: "" }),
  );
  const result = await runner.run("bun test", "src/file.ts");
  expect(result).toEqual({ mutantsTotal: 0, mutantsKilled: 0 });
});

test("empty stdout with exit 0 => fail-closed {0,0}", async () => {
  const runner = makeStrykerMutationRunner(makeRun({ code: 0, stdout: "", stderr: "" }));
  const result = await runner.run("bun test", "src/file.ts");
  expect(result).toEqual({ mutantsTotal: 0, mutantsKilled: 0 });
});

test("scopes Stryker command to the target file via --mutate", async () => {
  let capturedCmd = "";
  const run = (cmd: string): RunResult => {
    capturedCmd = cmd;
    return { code: 0, stdout: "Mutants killed: 1\nMutants total: 2", stderr: "" };
  };
  const runner = makeStrykerMutationRunner(run);
  await runner.run("bun test", "src/ash-core/factsheet/layers/mutation.ts");
  expect(capturedCmd).toContain("--mutate");
  expect(capturedCmd).toContain("src/ash-core/factsheet/layers/mutation.ts");
});

test("JSON-style report: killed and total in JSON => parsed correctly", async () => {
  const stdout = `{"mutationScore":75,"killed":3,"total":4}`;
  const runner = makeStrykerMutationRunner(makeRun({ code: 0, stdout, stderr: "" }));
  const result = await runner.run("bun test", "src/file.ts");
  expect(result).toEqual({ mutantsTotal: 4, mutantsKilled: 3 });
});

test("stderr-only output (non-zero exit) => fail-closed {0,0}", async () => {
  const runner = makeStrykerMutationRunner(
    makeRun({ code: 2, stdout: "", stderr: "FATAL: stryker crashed" }),
  );
  const result = await runner.run("bun test", "src/file.ts");
  expect(result).toEqual({ mutantsTotal: 0, mutantsKilled: 0 });
});

test("killed=0 parseable + exit 0 => {mutantsTotal:5, mutantsKilled:0} (zero kills is valid data)", async () => {
  const stdout = "Mutants killed: 0\nMutants total: 5";
  const runner = makeStrykerMutationRunner(makeRun({ code: 0, stdout, stderr: "" }));
  const result = await runner.run("bun test", "src/file.ts");
  expect(result).toEqual({ mutantsTotal: 5, mutantsKilled: 0 });
});

test("does not misread 'totalTimeKilled' as the kill count (fail-open guard)", async () => {
  const stdout = "totalTimeKilled: 1234\nKilled: 3\nTotal: 5";
  const runner = makeStrykerMutationRunner(makeRun({ code: 0, stdout, stderr: "" }));
  const result = await runner.run("bun test", "src/file.ts");
  expect(result).toEqual({ mutantsTotal: 5, mutantsKilled: 3 });
});
