import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// SOLO arc L3 keystone (spec 2026-07-08 solo-model-selection §4/§9): deterministic
// config linter over litellm-config.yaml. A solo-* group must be free-form
// (nvidia_nim/* or openrouter/*:free), homogeneous (one underlying model), and
// absent from router fallbacks. Exit 0 = clean, exit 1 = violations listed.

const LINTER = resolve(process.cwd(), "scripts/solo-config-lint.ts");

function lint(configYaml: string): { exitCode: number; out: string } {
  const dir = mkdtempSync(join(tmpdir(), "solo-lint-"));
  const p = join(dir, "config.yaml");
  writeFileSync(p, configYaml);
  const r = spawnSync("bun", ["run", LINTER, "--config", p], { encoding: "utf-8" });
  return { exitCode: r.status ?? -1, out: `${r.stdout ?? ""}${r.stderr ?? ""}` };
}

test("valid dual-provider solo group (same model, NIM+OR, :free) passes clean", () => {
  const cfg = [
    "model_list:",
    "  - { model_name: solo-nemotron-super, litellm_params: { model: nvidia_nim/nvidia/nemotron-3-super-120b-a12b, api_key: os.environ/NIM_KEY_1 } }",
    "  - { model_name: solo-nemotron-super, litellm_params: { model: openrouter/nvidia/nemotron-3-super-120b-a12b:free, api_key: os.environ/OPENROUTER_KEY_1 } }",
    "  - { model_name: free-coder, litellm_params: { model: groq/llama-3.3-70b-versatile, api_key: os.environ/GROQ_KEY_1 } }",
    "router_settings:",
    "  fallbacks:",
    "    - { free-coder: [free-chat] }",
    "",
  ].join("\n");
  const r = lint(cfg);
  expect(r.exitCode).toBe(0);
});

test("heterogeneous solo group (two different underlying models) fails the linter", () => {
  // Same-model-different-provider is LEGAL (dual-provider solo): the underlying model
  // must match after stripping the provider prefix and :free suffix. Two genuinely
  // different models under one solo alias defeats "use exactly this model".
  const cfg = [
    "model_list:",
    "  - { model_name: solo-mixed, litellm_params: { model: nvidia_nim/nvidia/nemotron-3-super-120b-a12b, api_key: os.environ/NIM_KEY_1 } }",
    "  - { model_name: solo-mixed, litellm_params: { model: openrouter/nvidia/nemotron-3-ultra-550b-a55b:free, api_key: os.environ/OPENROUTER_KEY_1 } }",
    "",
  ].join("\n");
  const r = lint(cfg);
  expect(r.exitCode).toBe(1);
  expect(r.out).toContain("solo-mixed");
});

test("solo group appearing in router fallbacks fails the linter (pure fallback rule)", () => {
  // Spec §5: solo = "exactly this model"; silently substituting another model via
  // fallbacks defeats the point. Solo groups must appear NOWHERE in fallbacks —
  // neither as source nor as target.
  const cfg = [
    "model_list:",
    "  - { model_name: solo-venice, litellm_params: { model: openrouter/cognitivecomputations/dolphin-mistral-24b-venice-edition:free, api_key: os.environ/OPENROUTER_KEY_1 } }",
    "  - { model_name: free-chat, litellm_params: { model: openrouter/x:free, api_key: os.environ/OPENROUTER_KEY_2 } }",
    "router_settings:",
    "  fallbacks:",
    "    - { free-chat: [solo-venice] }",
    "",
  ].join("\n");
  const r = lint(cfg);
  expect(r.exitCode).toBe(1);
  expect(r.out).toContain("solo-venice");
});

test("solo group with a non-free slug fails the linter", () => {
  const cfg = [
    "model_list:",
    "  - { model_name: solo-bad, litellm_params: { model: openrouter/openai/gpt-4o, api_key: os.environ/OPENROUTER_KEY_1 } }",
    "",
  ].join("\n");
  const r = lint(cfg);
  expect(r.exitCode).toBe(1);
  expect(r.out).toContain("solo-bad");
});
