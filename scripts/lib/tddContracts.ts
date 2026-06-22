/**
 * T5 — Zod contracts for the deterministic TDD pipeline (clean-room of the schema
 * IDEA in tools/tdd-guard/src/contracts/schemas/toolSchemas.ts, scoped to OUR
 * pipeline only). Zod "forces compliance": any payload entering the deterministic
 * logic (e.g. an untrusted hook JSON) is runtime-validated first. The schemas are
 * the single source of truth — TS types are derived via z.infer so they cannot
 * drift from the validators. Idiomatic Zod 4 (no deprecated .strict()/.passthrough()).
 */
import { z } from "zod";

export const DecisionSchema = z.enum(["block", "allow", "needs-human-review"]);
export const TddLangSchema = z.enum(["ts", "js"]);

export const VerdictSchema = z.object({
  decision: DecisionSchema,
  reason: z.string(),
});

export const PreCheckInputSchema = z.object({
  oldContent: z.string(),
  newContent: z.string(),
  lang: TddLangSchema,
  isTestFile: z.boolean(),
});

export type Decision = z.infer<typeof DecisionSchema>;
export type TddLang = z.infer<typeof TddLangSchema>;
export type Verdict = z.infer<typeof VerdictSchema>;
export type PreCheckInput = z.infer<typeof PreCheckInputSchema>;

/** Validate + return a PreCheckInput, throwing ZodError on a malformed payload. */
export function parsePreCheckInput(raw: unknown): PreCheckInput {
  return PreCheckInputSchema.parse(raw);
}

/** Non-throwing variant for callers that want to branch on validity. */
export function safeParsePreCheckInput(raw: unknown) {
  return PreCheckInputSchema.safeParse(raw);
}
