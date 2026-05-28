// scripts/lib/tddGuardBunReporter.ts
// Pure transform library: Bun JUnit XML -> tdd-guard TestResult JSON.
// Zero new dependencies; hand-rolled regex parser.

import { mkdirSync, writeFileSync, renameSync } from "node:fs";
import { dirname } from "node:path";

export const DEFAULT_TDD_GUARD_TARGET = ".claude/tdd-guard/data/test.json";

export type TestState = "passed" | "failed" | "skipped";

export interface JunitTestcase {
  name: string;
  classname: string;
  file: string;
  state: TestState;
  failureMessage?: string;
}

export interface JunitDoc {
  testcases: JunitTestcase[];
}

export interface TddGuardTestError {
  message: string;
  stack?: string;
}

export interface TddGuardTest {
  name: string;
  fullName: string;
  state: TestState;
  errors?: TddGuardTestError[];
}

export interface TddGuardModule {
  moduleId: string;
  tests: TddGuardTest[];
}

export interface TddGuardReport {
  testModules: TddGuardModule[];
  reason: "passed" | "failed" | "interrupted";
}

function normalizePath(p: string): string {
  return p.replace(/\\/g, "/");
}

export function buildTddGuardReport(doc: JunitDoc): TddGuardReport {
  const moduleMap = new Map<string, TddGuardModule>();
  let anyFailed = false;
  for (const tc of doc.testcases) {
    const moduleId = normalizePath(tc.file);
    let mod = moduleMap.get(moduleId);
    if (!mod) {
      mod = { moduleId, tests: [] };
      moduleMap.set(moduleId, mod);
    }
    if (tc.state === "failed") anyFailed = true;
    const test: TddGuardTest = {
      name: tc.name,
      fullName: `${tc.classname} > ${tc.name}`,
      state: tc.state,
    };
    if (tc.state === "failed") {
      test.errors = [{ message: tc.failureMessage ?? "test failed" }];
    }
    mod.tests.push(test);
  }
  return {
    testModules: [...moduleMap.values()],
    reason: anyFailed ? "failed" : "passed",
  };
}

export function writeTddGuardReport(
  report: TddGuardReport,
  path: string = DEFAULT_TDD_GUARD_TARGET,
): void {
  mkdirSync(dirname(path), { recursive: true });
  // Atomic: write to a sibling tmp file, then rename into place.
  const tmp = `${path}.tmp-${process.pid}-${Date.now()}`;
  writeFileSync(tmp, JSON.stringify(report));
  renameSync(tmp, path);
}

function unescapeXml(s: string): string {
  return s
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function getAttr(attrs: string, name: string): string {
  const m = attrs.match(new RegExp(`${name}="([^"]*)"`));
  return m ? unescapeXml(m[1]) : "";
}

export function parseJunitXml(xml: string): JunitDoc {
  const testcases: JunitTestcase[] = [];
  const re = /<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    const attrs = m[1];
    const body = m[3] ?? "";
    let state: TestState = "passed";
    let failureMessage: string | undefined;
    const failure = body.match(/<failure\b([^>]*)/);
    if (failure) {
      state = "failed";
      failureMessage = getAttr(failure[1], "message") || getAttr(failure[1], "type") || "test failed";
    } else if (/<skipped\b/.test(body)) {
      state = "skipped";
    }
    testcases.push({
      name: getAttr(attrs, "name"),
      classname: getAttr(attrs, "classname"),
      file: getAttr(attrs, "file"),
      state,
      ...(failureMessage ? { failureMessage } : {}),
    });
  }
  return { testcases };
}
