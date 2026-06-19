import { test, expect } from "bun:test";
import type { VerifyCtx, MutationResult } from "@ash/factsheet/types";

test("phase-2 ports are part of VerifyCtx (optional) and MutationResult is well-formed", () => {
  const r: MutationResult = { mutantsTotal: 3, mutantsKilled: 2 };
  const ctx: VerifyCtx = {
    now: () => 0, fs: { exists: () => true },
    cmd: { run: () => ({ code: 0, stdout: "", stderr: "" }) },
    typeChecker: { check: () => [] },
    mutation: { run: async () => r },
  };
  expect(ctx.mutation).toBeDefined();
  expect(r.mutantsKilled).toBe(2);
});
