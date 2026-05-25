import { test, expect, describe } from "bun:test";
import {
  CLUSTERS,
  isInScope,
  shapeLint,
} from "../../scripts/facts_driven_tests";
import type { Fact } from "../../scripts/lib/parseFacts";

function fact(partial: Partial<Fact>): Fact {
  return {
    section: partial.section ?? "test-section",
    label: partial.label ?? "test-label",
    id: partial.id,
    command: partial.command,
    tags: partial.tags ?? [],
    shape: partial.shape ?? "A",
    line: partial.line ?? 1,
    file: partial.file ?? "/tmp/test.facts",
  };
}

describe("cluster registry", () => {
  test("registers exactly three Phase 1 clusters", () => {
    expect(CLUSTERS.length).toBe(3);
    expect(CLUSTERS.map((c) => c.name).sort()).toEqual(["approval-gate", "bash-parser", "bridge"]);
  });

  test("bash-parser cluster uses canonical mode and excludes line 845", () => {
    const bp = CLUSTERS.find((c) => c.name === "bash-parser")!;
    expect(bp.mode).toBe("canonical");
    expect(bp.canonicalCommand).toBe("bun test tests/ash/safety/bash-parser");
    expect(bp.excludeLines).toEqual([845]);
  });

  test("approval-gate cluster uses per-fact mode with no exclusions", () => {
    const ag = CLUSTERS.find((c) => c.name === "approval-gate")!;
    expect(ag.mode).toBe("per-fact");
    expect(ag.canonicalCommand).toBeUndefined();
    expect(ag.excludeLines ?? []).toEqual([]);
  });

  test("bridge cluster uses per-fact mode and excludes line 877", () => {
    const br = CLUSTERS.find((c) => c.name === "bridge")!;
    expect(br.mode).toBe("per-fact");
    expect(br.excludeLines).toEqual([877]);
  });
});

describe("isInScope", () => {
  test("returns the matching cluster for an @implemented bash-parser fact", () => {
    const f = fact({ tags: ["implemented", "safety", "bash-parser"], line: 828 });
    const cluster = isInScope(f);
    expect(cluster?.name).toBe("bash-parser");
  });

  test("excludes line 845 from bash-parser even if tags match", () => {
    const f = fact({ tags: ["implemented", "safety", "bash-parser"], line: 845 });
    expect(isInScope(f)).toBeUndefined();
  });

  test("returns approval-gate for the right fact", () => {
    const f = fact({ tags: ["implemented", "safety", "approval-gate"], line: 857 });
    expect(isInScope(f)?.name).toBe("approval-gate");
  });

  test("returns bridge for an @implemented bridge fact", () => {
    const f = fact({ tags: ["implemented", "safety", "bridge"], line: 868 });
    expect(isInScope(f)?.name).toBe("bridge");
  });

  test("excludes line 877 from bridge", () => {
    const f = fact({ tags: ["implemented", "safety", "bridge"], line: 877 });
    expect(isInScope(f)).toBeUndefined();
  });

  test("returns undefined for an @implemented vault fact (not in scope)", () => {
    const f = fact({ tags: ["implemented", "vault"], line: 863 });
    expect(isInScope(f)).toBeUndefined();
  });

  test("returns undefined for a @spec bash-parser fact", () => {
    const f = fact({ tags: ["spec", "safety", "bash-parser"], line: 700 });
    expect(isInScope(f)).toBeUndefined();
  });
});

describe("shapeLint (F3)", () => {
  test("flags a Shape A @implemented fact missing command:", () => {
    const f = fact({ shape: "A", tags: ["implemented", "vault"], command: undefined, line: 100 });
    const violations = shapeLint([f]);
    expect(violations).toHaveLength(1);
    expect(violations[0]!.line).toBe(100);
    expect(violations[0]!.kind).toBe("shape-a-missing-command");
  });

  test("does NOT flag a Shape A @implemented fact with command:", () => {
    const f = fact({ shape: "A", tags: ["implemented", "safety"], command: "bun test x.test.ts" });
    expect(shapeLint([f])).toHaveLength(0);
  });

  test("does NOT flag a Shape A @spec fact missing command (only @implemented is enforced)", () => {
    const f = fact({ shape: "A", tags: ["spec", "safety"], command: undefined });
    expect(shapeLint([f])).toHaveLength(0);
  });

  test("does NOT flag a Shape B @implemented fact missing command (allowed by spec NG3)", () => {
    const f = fact({ shape: "B", tags: ["implemented"], command: undefined });
    expect(shapeLint([f])).toHaveLength(0);
  });

  test("emits one Shape B notice per Shape B @implemented without command (informational)", () => {
    const f = fact({ shape: "B", tags: ["implemented"], command: undefined, line: 200 });
    const notices = shapeLint([f], { includeShapeBNotices: true });
    expect(notices).toHaveLength(1);
    expect(notices[0]!.kind).toBe("shape-b-implemented-no-command");
    expect(notices[0]!.severity).toBe("notice");
  });
});
