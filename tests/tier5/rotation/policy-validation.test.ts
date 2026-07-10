import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// F2 (W2 review 2026-07-08, deferred to hardening arc): a policy whose ladders have the
// right KINDS but a missing LEAF (floor_s/cap_s/base_s/ceiling_s) passed _load_policy,
// arming the guard with a KeyError bomb in _deadline — contained by try/except, but the
// deployment entry is left with a phantom strike and no applied block. _load_policy must
// reject leaf-incomplete ladders so the guard degrades to its documented NO-OP.

/** Runs _load_policy against a temp policy file; returns the probe's verdict line. */
function probeLoadPolicy(policyYaml: string): string {
  const dir = mkdtempSync(join(tmpdir(), "rg-policy-"));
  const policyPath = join(dir, "policy.yaml");
  writeFileSync(policyPath, policyYaml);
  const python = resolve(process.cwd(), ".venv/bin/python");
  const r = spawnSync(
    python,
    [
      "-c",
      "import sys; sys.path.insert(0, 'infra/litellm'); import rotation_guard as rg; " +
        "print('POLICY_NONE' if rg._load_policy() is None else 'POLICY_LOADED')",
    ],
    {
      encoding: "utf-8",
      env: { ...process.env, ROTATION_POLICY_PATH: policyPath, PYTHONPATH: "" },
    },
  );
  return (r.stdout ?? "").trim();
}

describe("rotation policy leaf validation (F2)", () => {
  test("ladder with missing leaf key is rejected - guard degrades to NO-OP", () => {
    const missingCeiling = [
      "fail_open: true",
      "markers:",
      "  daily:",
      '    - "free-models-per-day"',
      "ladders:",
      "  daily: { floor_s: 20, cap_s: 3600 }",
      "  minute: { base_s: 1 }", // ceiling_s missing — the F2 bomb
      "  server: { base_s: 0.5, ceiling_s: 1 }",
      "",
    ].join("\n");
    expect(probeLoadPolicy(missingCeiling)).toBe("POLICY_NONE");
  });
});
