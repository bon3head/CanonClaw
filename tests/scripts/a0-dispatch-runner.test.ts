// Phase 2 driver: the runDispatch orchestration loop. Tested with injectable fakes
// (no network) — proves dispatch → gate → bounded-repair, and the first-message vs
// continuation invariant (project_name only on the first post).
import { test, expect } from "bun:test";
import { runDispatch } from "../../scripts/a0-dispatch";

function harness(gateSeq: Array<{ ok: boolean; output: string }>) {
  const posts: Array<Record<string, unknown>> = [];
  let g = 0;
  const deps = {
    postMessage: async (body: Record<string, unknown>) => {
      posts.push(body);
      return JSON.stringify({ context_id: "ctx-1", response: "ok", error: null });
    },
    runGate: async () => gateSeq[Math.min(g++, gateSeq.length - 1)],
    maxRepairs: 3,
  };
  return { deps, posts };
}

test("runDispatch: gate passes first try → 0 repairs, 1 post, passed", async () => {
  const { deps, posts } = harness([{ ok: true, output: "" }]);
  const r = await runDispatch({ message: "impl X", projectName: "canonclaw" }, deps);
  expect(r.passed).toBe(true);
  expect(r.repairs).toBe(0);
  expect(posts.length).toBe(1);
  expect(r.contextId).toBe("ctx-1");
});

test("runDispatch: fails once then passes → 1 repair, 2 posts; repair carries context_id not project_name", async () => {
  const { deps, posts } = harness([{ ok: false, output: "FAIL x" }, { ok: true, output: "" }]);
  const r = await runDispatch({ message: "impl X", projectName: "canonclaw" }, deps);
  expect(r.passed).toBe(true);
  expect(r.repairs).toBe(1);
  expect(posts.length).toBe(2);
  expect(posts[1].context_id).toBe("ctx-1");
  expect(posts[1].project_name).toBeUndefined();
});

test("runDispatch: never passes → gives up after maxRepairs, passed=false", async () => {
  const { deps } = harness([{ ok: false, output: "FAIL" }]);
  const r = await runDispatch({ message: "impl X", projectName: "canonclaw" }, { ...deps, maxRepairs: 2 });
  expect(r.passed).toBe(false);
  expect(r.repairs).toBe(2);
});

test("runDispatch: clamps an absurd maxRepairs to the [0,5] ceiling (clampMaxRepairs wired in)", async () => {
  const { deps } = harness([{ ok: false, output: "FAIL" }]);
  const r = await runDispatch({ message: "impl X", projectName: "canonclaw" }, { ...deps, maxRepairs: 99 });
  expect(r.passed).toBe(false);
  expect(r.repairs).toBe(5);
});
