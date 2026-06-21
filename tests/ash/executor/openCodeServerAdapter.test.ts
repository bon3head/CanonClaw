import { test, expect } from "bun:test";
import { OpenCodeServerAdapter, FALLBACK_MODEL } from "../../../src/ash-core/executor/openCodeServerAdapter";
import type {
  OpencodeClientLike,
  ServerManager,
  PromptArgs,
  PromptResult,
  FileDiff,
} from "../../../src/ash-core/executor/opencodeClient";

interface Rec {
  creates: number;
  prompts: PromptArgs[];
  diffs: string[];
  aborts: string[];
  deletes: string[];
  ensures: number;
}
function newRec(): Rec {
  return { creates: 0, prompts: [], diffs: [], aborts: [], deletes: [], ensures: 0 };
}

function makeClient(
  rec: Rec,
  opts: {
    promptImpl?: (a: PromptArgs) => Promise<PromptResult>;
    diffResult?: FileDiff[];
    deleteThrows?: boolean;
  } = {},
): OpencodeClientLike {
  let n = 0;
  return {
    session: {
      async create() {
        rec.creates++;
        return { id: `s${++n}` };
      },
      async prompt(a) {
        rec.prompts.push(a);
        return opts.promptImpl ? await opts.promptImpl(a) : { text: "did it" };
      },
      async diff(id) {
        rec.diffs.push(id);
        return opts.diffResult ?? [{ path: "add.ts", patch: "+code\n" }];
      },
      async abort(id) {
        rec.aborts.push(id);
      },
      async delete(id) {
        rec.deletes.push(id);
        if (opts.deleteThrows) throw new Error("delete boom");
      },
    },
  };
}

function makeManager(client: OpencodeClientLike, rec: Rec): ServerManager {
  return {
    async ensureServer() {
      rec.ensures++;
      return { baseUrl: "http://localhost:4096", client };
    },
    async dispose() {},
  };
}

const TASK = {
  projectDir: "/wt/p",
  prompt: "implement add",
  failingTestPath: "add.test.ts",
  modelName: "qwen/qwen3-coder:free",
};

test("happy path: create -> prompt -> diff -> delete returns ok + rendered diff", async () => {
  const rec = newRec();
  const client = makeClient(rec, { diffResult: [{ path: "add.ts", patch: "+export const add = (a,b)=>a+b\n" }] });
  const adapter = new OpenCodeServerAdapter(makeManager(client, rec), { writeConfig: () => {} });
  const r = await adapter.run(TASK, "http://localhost:4000/v1");
  expect(r.ok).toBe(true);
  expect(r.diff).toContain("+export const add");
  expect(r.output).toContain("did it");
  expect(rec.creates).toBe(1);
  expect(rec.deletes.length).toBe(1);
});

test("timeout: aborts the session and returns ok:false", async () => {
  const rec = newRec();
  const client = makeClient(rec, {
    promptImpl: () => new Promise<PromptResult>((res) => setTimeout(() => res({ text: "late" }), 50)),
  });
  const adapter = new OpenCodeServerAdapter(makeManager(client, rec), { writeConfig: () => {}, timeoutMs: 5 });
  const r = await adapter.run(TASK, "http://localhost:4000/v1");
  expect(r.ok).toBe(false);
  expect(r.output.toLowerCase()).toContain("timeout");
  expect(rec.aborts.length).toBe(1);
  expect(rec.deletes.length).toBe(1);
});

test("provider error: single fallback to free-any then ok", async () => {
  const rec = newRec();
  const client = makeClient(rec, {
    promptImpl: async (a) =>
      a.model === FALLBACK_MODEL ? { text: "recovered" } : { text: "", errorName: "ProviderError" },
  });
  const adapter = new OpenCodeServerAdapter(makeManager(client, rec), { writeConfig: () => {} });
  const r = await adapter.run(TASK, "http://localhost:4000/v1");
  expect(r.ok).toBe(true);
  expect(rec.prompts.length).toBe(2);
  expect(rec.prompts[1].model).toBe(FALLBACK_MODEL);
});

test("provider error then fallback also fails: ok:false with error output", async () => {
  const rec = newRec();
  const client = makeClient(rec, {
    promptImpl: async () => ({ text: "", errorName: "ProviderError" }),
  });
  const adapter = new OpenCodeServerAdapter(makeManager(client, rec), { writeConfig: () => {} });
  const r = await adapter.run(TASK, "http://localhost:4000/v1");
  expect(r.ok).toBe(false);
  expect(rec.prompts.length).toBe(2);
  expect(rec.deletes.length).toBe(2); // both fresh sessions (primary + fallback) cleaned up
});

test("structured output error: ok:false, no fallback retry", async () => {
  const rec = newRec();
  const client = makeClient(rec, {
    promptImpl: async () => ({ text: "", errorName: "StructuredOutputError" }),
  });
  const adapter = new OpenCodeServerAdapter(makeManager(client, rec), { writeConfig: () => {} });
  const r = await adapter.run(TASK, "http://localhost:4000/v1");
  expect(r.ok).toBe(false);
  expect(rec.prompts.length).toBe(1);
});

test("provider-error fallback runs on a FRESH session (no reuse of an errored session)", async () => {
  const rec = newRec();
  const client = makeClient(rec, {
    promptImpl: async (a) =>
      a.model === FALLBACK_MODEL ? { text: "recovered" } : { text: "", errorName: "ProviderError" },
  });
  const adapter = new OpenCodeServerAdapter(makeManager(client, rec), { writeConfig: () => {} });
  const r = await adapter.run(TASK, "http://localhost:4000/v1");
  expect(r.ok).toBe(true);
  expect(rec.creates).toBe(2); // primary + fallback each get their own session
  expect(rec.prompts[0].sessionId).not.toBe(rec.prompts[1].sessionId);
  expect(rec.deletes.length).toBe(2); // both sessions cleaned up
});

test("writes proxy config and sends prompt text + model as a text part", async () => {
  const rec = newRec();
  const cfgCalls: Array<{ dir: string; base: string; model: string; plugins?: string[] }> = [];
  const adapter = new OpenCodeServerAdapter(makeManager(makeClient(rec), rec), {
    writeConfig: (dir, base, model, plugins) => cfgCalls.push({ dir, base, model, plugins }),
  });
  await adapter.run(TASK, "http://localhost:4000/v1");
  expect(cfgCalls[0]).toEqual({
    dir: "/wt/p",
    base: "http://localhost:4000/v1",
    model: "qwen/qwen3-coder:free",
    plugins: [],
  });
  expect(rec.prompts[0].parts).toEqual([{ type: "text", text: "implement add" }]);
  expect(rec.prompts[0].model).toBe("qwen/qwen3-coder:free");
});

test("paid model is rejected before any server interaction", async () => {
  const rec = newRec();
  const adapter = new OpenCodeServerAdapter(makeManager(makeClient(rec), rec), { writeConfig: () => {} });
  await expect(
    adapter.run({ ...TASK, modelName: "openai/gpt-4o" }, "http://localhost:4000/v1"),
  ).rejects.toThrow(/free-only/i);
  expect(rec.ensures).toBe(0);
  expect(rec.creates).toBe(0);
});

test("no leak: session deleted even when prompt throws, and a throwing delete is swallowed", async () => {
  const rec = newRec();
  const client = makeClient(rec, {
    promptImpl: async () => {
      throw new Error("prompt exploded");
    },
    deleteThrows: true,
  });
  const adapter = new OpenCodeServerAdapter(makeManager(client, rec), { writeConfig: () => {} });
  const r = await adapter.run(TASK, "http://localhost:4000/v1");
  expect(r.ok).toBe(false);
  expect(rec.deletes.length).toBe(2); // primary + fallback sessions both attempted-cleanup
});

test("runs with an explicit empty plugin list", async () => {
  const rec = newRec();
  const cfgPlugins: Array<string[] | undefined> = [];
  const adapter = new OpenCodeServerAdapter(makeManager(makeClient(rec), rec), {
    plugins: [],
    writeConfig: (_d, _b, _m, p) => cfgPlugins.push(p),
  });
  const r = await adapter.run(TASK, "http://localhost:4000/v1");
  expect(r.ok).toBe(true);
  expect(cfgPlugins[0]).toEqual([]);
});

test("plugin config failure degrades to zero plugins (run still succeeds)", async () => {
  const rec = newRec();
  const cfgPlugins: Array<string[] | undefined> = [];
  const adapter = new OpenCodeServerAdapter(makeManager(makeClient(rec), rec), {
    plugins: ["opencode-vibeguard"],
    writeConfig: (_d, _b, _m, p) => {
      cfgPlugins.push(p);
      if (p && p.length > 0) throw new Error("plugin install failed");
    },
  });
  const r = await adapter.run(TASK, "http://localhost:4000/v1");
  expect(r.ok).toBe(true);
  // tried with plugins, the write threw, then degraded to a no-plugin write
  expect(cfgPlugins).toEqual([["opencode-vibeguard"], []]);
});

test("renders a unified diff by concatenating FileDiff patches", async () => {
  const rec = newRec();
  const client = makeClient(rec, {
    diffResult: [
      { path: "a.ts", patch: "+A\n" },
      { path: "b.ts", patch: "+B\n" },
    ],
  });
  const adapter = new OpenCodeServerAdapter(makeManager(client, rec), { writeConfig: () => {} });
  const r = await adapter.run(TASK, "http://localhost:4000/v1");
  expect(r.diff).toContain("+A");
  expect(r.diff).toContain("+B");
});
