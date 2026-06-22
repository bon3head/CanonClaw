import { test, expect } from "bun:test";
import { judgeLayer } from "@ash/factsheet/layers/judge";
import type { Diff, Fact, VerifyCtx } from "@ash/factsheet/types";

const fact: Fact = {
  id: "f1",
  label: "store user to DB",
  lifecycle: "spec",
  tags: [],
};
const diff: Diff = { implHash: "i1", testHash: "t1", changedFiles: [] };

/** Fake LLM that returns responses from a queue, one per call. */
const ctxQueue = (...responses: string[]): VerifyCtx => {
  const q = [...responses];
  return {
    llm: {
      complete: async () => {
        const r = q.shift();
        if (r === undefined) throw new Error("unexpected extra call");
        return r;
      },
    },
  } as unknown as VerifyCtx;
};

test("layer G is advisory (required === false)", () => {
  expect(judgeLayer.required).toBe(false);
  expect(judgeLayer.layer).toBe("G");
});

test("both votes VERDICT:pass => pass", async () => {
  const r = await judgeLayer.verify(
    fact,
    diff,
    ctxQueue("VERDICT:pass", "VERDICT:pass"),
  );
  expect(r.verdict).toBe("pass");
  expect(r.layer).toBe("G");
});

test("split vote (pass + fail) => needs-human-review (fail-closed)", async () => {
  const r = await judgeLayer.verify(
    fact,
    diff,
    ctxQueue("VERDICT:pass", "VERDICT:fail"),
  );
  expect(r.verdict).toBe("needs-human-review");
});

test("any unsure => needs-human-review", async () => {
  const r = await judgeLayer.verify(
    fact,
    diff,
    ctxQueue("VERDICT:pass", "VERDICT:unsure"),
  );
  expect(r.verdict).toBe("needs-human-review");
});

test("both votes VERDICT:fail => needs-human-review (advisory, never gates)", async () => {
  const r = await judgeLayer.verify(
    fact,
    diff,
    ctxQueue("VERDICT:fail", "VERDICT:fail"),
  );
  // G2 is advisory: even both-fail emits needs-human-review, NOT fail
  expect(r.verdict).toBe("needs-human-review");
  expect(r.verdict).not.toBe("fail");
});

test("unparseable vote => needs-human-review", async () => {
  const r = await judgeLayer.verify(
    fact,
    diff,
    ctxQueue("garbage no verdict", "VERDICT:pass"),
  );
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/unparseable/i);
});

test("both votes unparseable => needs-human-review", async () => {
  const r = await judgeLayer.verify(
    fact,
    diff,
    ctxQueue("no token here", "also garbage"),
  );
  expect(r.verdict).toBe("needs-human-review");
});

test("no llm => needs-human-review (no judge signal)", async () => {
  const r = await judgeLayer.verify(fact, diff, {} as VerifyCtx);
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/llm absent/i);
});

test("llm throws => needs-human-review (tool-failure-closed)", async () => {
  const ctx: VerifyCtx = {
    llm: {
      complete: async () => {
        throw new Error("network timeout");
      },
    },
  } as unknown as VerifyCtx;
  const r = await judgeLayer.verify(fact, diff, ctx);
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/judge signal unavailable/i);
  expect(r.reason).toContain("network timeout");
});

test("both pass => pass verdict AND evidence carries both jurors", async () => {
  const r = await judgeLayer.verify(
    fact,
    diff,
    ctxQueue("VERDICT:pass", "VERDICT:pass"),
  );
  expect(r.verdict).toBe("pass");
  expect(r.evidence).toBeDefined();
  expect(r.evidence).toContain("VERDICT:pass");
});

test("both unsure => needs-human-review (fail-closed)", async () => {
  const r = await judgeLayer.verify(
    fact,
    diff,
    ctxQueue("VERDICT:unsure", "VERDICT:unsure"),
  );
  expect(r.verdict).toBe("needs-human-review");
  expect(r.evidence).toBeDefined();
  expect(r.evidence).toContain("VERDICT:unsure");
});

test("evidence includes raw responses on disagreement", async () => {
  const r = await judgeLayer.verify(
    fact,
    diff,
    ctxQueue("VERDICT:pass", "VERDICT:fail"),
  );
  expect(r.evidence).toBeDefined();
  expect(r.evidence).toContain("VERDICT:pass");
  expect(r.evidence).toContain("VERDICT:fail");
});

test("G2 advisory: both-pass evidence carries a semantic juror-agreement score", async () => {
  const r = await judgeLayer.verify(
    fact,
    diff,
    ctxQueue(
      "VERDICT:pass the test asserts real observable behavior",
      "VERDICT:pass because the test checks real observable behavior",
    ),
  );
  expect(r.verdict).toBe("pass");
  expect(r.evidence).toMatch(/agreement=/); // advisory: quantifies how aligned the jurors' reasoning is
});

test("advisory layer NEVER returns fail — all non-pass outcomes are needs-human-review", async () => {
  const cases: VerifyCtx[] = [
    ctxQueue("garbage", "garbage"),
    ctxQueue("VERDICT:fail", "VERDICT:fail"),
    ctxQueue("VERDICT:pass", "VERDICT:fail"),
    ctxQueue("VERDICT:unsure", "VERDICT:pass"),
    {} as VerifyCtx,
  ];
  for (const ctx of cases) {
    const r = await judgeLayer.verify(fact, diff, ctx);
    expect(r.verdict).not.toBe("fail");
  }
});
