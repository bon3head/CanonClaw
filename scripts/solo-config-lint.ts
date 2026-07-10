#!/usr/bin/env bun
/**
 * solo-config-lint — SOLO arc L3 keystone (spec 2026-07-08 solo-model-selection §4).
 * Deterministic linter for `solo-*` groups in the LiteLLM config:
 *   free-form — every solo deployment model is `nvidia_nim/*` or `openrouter/*` ending `:free`.
 * Exit 0 = clean, exit 1 = violations (one line each).
 */
import { readFileSync } from "node:fs";
import { parse } from "yaml";

const args = process.argv.slice(2);
const configFlag = args.indexOf("--config");
const CONFIG_PATH = configFlag >= 0 ? args[configFlag + 1] : "infra/litellm/litellm-config.yaml";
if (!CONFIG_PATH) {
  console.error("usage: solo-config-lint [--config <path>]");
  process.exit(2);
}

type Deployment = { model_name?: string; litellm_params?: { model?: string } };

function isFreeForm(model: string): boolean {
  if (model.startsWith("nvidia_nim/")) return true;
  return model.startsWith("openrouter/") && model.endsWith(":free");
}

const doc = parse(readFileSync(CONFIG_PATH, "utf-8")) as {
  model_list?: Deployment[];
  router_settings?: { fallbacks?: Array<Record<string, string[]>> };
};

/** Underlying model identity: strip the provider prefix and the :free suffix, so
 * nvidia_nim/nvidia/X and openrouter/nvidia/X:free normalize to the same core. */
function coreModel(model: string): string {
  return model.replace(/^(nvidia_nim|openrouter)\//, "").replace(/:free$/, "");
}

const violations: string[] = [];
const groupCores = new Map<string, string>();
for (const dep of doc.model_list ?? []) {
  const group = dep.model_name ?? "";
  if (!group.startsWith("solo-")) continue;
  const model = dep.litellm_params?.model ?? "";
  if (!isFreeForm(model)) {
    violations.push(
      `${group}: non-free deployment model '${model}' (must be nvidia_nim/* or openrouter/*:free)`,
    );
  }
  const core = coreModel(model);
  const seen = groupCores.get(group);
  if (seen === undefined) {
    groupCores.set(group, core);
  } else if (seen !== core) {
    violations.push(
      `${group}: heterogeneous group — '${core}' vs '${seen}' (a solo group is ONE underlying model)`,
    );
  }
}

// Pure-fallback rule (spec §5): solo groups appear NOWHERE in router fallbacks.
for (const entry of doc.router_settings?.fallbacks ?? []) {
  for (const [source, targets] of Object.entries(entry ?? {})) {
    for (const name of [source, ...(targets ?? [])]) {
      if (typeof name === "string" && name.startsWith("solo-")) {
        violations.push(
          `${name}: present in router_settings.fallbacks (solo groups are pure — honest 429, no substitution)`,
        );
      }
    }
  }
}

if (violations.length > 0) {
  for (const v of violations) console.error(`solo-config-lint: ${v}`);
  process.exit(1);
}
console.log(`solo-config-lint: clean (${CONFIG_PATH})`);
