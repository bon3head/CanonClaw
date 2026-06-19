// Phase 4 — a0:fleet CLI. The pure orchestration mapping: turn N task messages
// into N FleetJobs spread round-robin across the recommended presets, each job
// carrying deps built by an injected factory. (main() is the untested I/O glue.)
import { test, expect } from "bun:test";
import { buildFleetJobs } from "../../scripts/a0-fleet-cli";

function makeDeps() {
  return {
    postMessage: async () => "",
    runGate: async () => ({ ok: true, output: "" }),
  };
}

test("buildFleetJobs spreads tasks across recommended presets round-robin", () => {
  const presets = [{ projectName: "canonclaw-samba" }, { projectName: "canonclaw-groq" }];
  const jobs = buildFleetJobs(["impl A", "impl B", "impl C"], presets as any, makeDeps as any);
  expect(jobs.map((j) => j.task.projectName)).toEqual([
    "canonclaw-samba",
    "canonclaw-groq",
    "canonclaw-samba",
  ]);
  expect(jobs.map((j) => j.task.message)).toEqual(["impl A", "impl B", "impl C"]);
  expect(jobs.length).toBe(3);
});

test("buildFleetJobs returns [] when there are no messages or no presets", () => {
  expect(buildFleetJobs([], [{ projectName: "x" }] as any, makeDeps as any)).toEqual([]);
  expect(buildFleetJobs(["a"], [], makeDeps as any)).toEqual([]);
});
