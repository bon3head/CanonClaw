import { test, expect, describe } from "bun:test";
import { mkdtempSync, readFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  parseJunitXml,
  buildTddGuardReport,
  writeTddGuardReport,
} from "../../scripts/lib/tddGuardBunReporter";

describe("parseJunitXml", () => {
  test("parses a passed testcase", () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<testsuites name="bun test" tests="1" failures="0">
  <testsuite name="tests/x.test.ts" file="tests/x.test.ts">
    <testsuite name="myDescribe" file="tests/x.test.ts">
      <testcase name="does a thing" classname="myDescribe" file="tests/x.test.ts" line="5" />
    </testsuite>
  </testsuite>
</testsuites>`;
    const doc = parseJunitXml(xml);
    expect(doc.testcases).toHaveLength(1);
    expect(doc.testcases[0]).toMatchObject({
      name: "does a thing",
      classname: "myDescribe",
      file: "tests/x.test.ts",
      state: "passed",
    });
  });

  test("parses a failed testcase", () => {
    const xml = `<testsuites>
  <testsuite name="tests/y.test.ts" file="tests/y.test.ts">
    <testcase name="breaks" classname="myDescribe" file="tests/y.test.ts" line="3">
      <failure type="AssertionError" message="expected 1 to be 2" />
    </testcase>
  </testsuite>
</testsuites>`;
    const doc = parseJunitXml(xml);
    expect(doc.testcases).toHaveLength(1);
    expect(doc.testcases[0]).toMatchObject({
      name: "breaks",
      state: "failed",
    });
  });

  test("parses a skipped testcase", () => {
    const xml = `<testsuites>
  <testsuite name="tests/z.test.ts" file="tests/z.test.ts">
    <testcase name="not yet" classname="myDescribe" file="tests/z.test.ts" line="7">
      <skipped />
    </testcase>
  </testsuite>
</testsuites>`;
    const doc = parseJunitXml(xml);
    expect(doc.testcases).toHaveLength(1);
    expect(doc.testcases[0]).toMatchObject({
      name: "not yet",
      state: "skipped",
    });
  });

  test("derives classname from describe ancestry (nested), not the testcase attr", () => {
    const xml = `<testsuites>
  <testsuite name="tests/n.test.ts" file="tests/n.test.ts">
    <testsuite name="outer" file="tests/n.test.ts">
      <testsuite name="inner" file="tests/n.test.ts">
        <testcase name="does a thing" classname="WRONG &amp;gt; ATTR" file="tests/n.test.ts" line="9" />
      </testsuite>
    </testsuite>
  </testsuite>
</testsuites>`;
    const doc = parseJunitXml(xml);
    expect(doc.testcases).toHaveLength(1);
    expect(doc.testcases[0].classname).toBe("outer > inner");
  });

  test("keeps a describe whose name equals the file path (depth-based file-suite exclusion)", () => {
    const xml = `<testsuites>
  <testsuite name="tests/n.test.ts" file="tests/n.test.ts">
    <testsuite name="tests/n.test.ts" file="tests/n.test.ts">
      <testcase name="does a thing" file="tests/n.test.ts" line="3" />
    </testsuite>
  </testsuite>
</testsuites>`;
    const doc = parseJunitXml(xml);
    expect(doc.testcases).toHaveLength(1);
    expect(doc.testcases[0].classname).toBe("tests/n.test.ts");
  });
});

describe("buildTddGuardReport", () => {
  test("groups a passed testcase into a module with computed fullName", () => {
    const report = buildTddGuardReport({
      testcases: [
        { name: "does a thing", classname: "myDescribe", file: "tests/x.test.ts", state: "passed" },
      ],
    });
    expect(report.testModules).toHaveLength(1);
    expect(report.testModules[0].moduleId).toBe("tests/x.test.ts");
    expect(report.testModules[0].tests).toHaveLength(1);
    expect(report.testModules[0].tests[0]).toMatchObject({
      name: "does a thing",
      fullName: "myDescribe > does a thing",
      state: "passed",
    });
    expect(report.reason).toBe("passed");
  });

  test("normalizes Windows backslashes in moduleId to forward slashes", () => {
    const report = buildTddGuardReport({
      testcases: [
        { name: "t", classname: "d", file: "tests\\scripts\\win.test.ts", state: "passed" },
      ],
    });
    expect(report.testModules[0].moduleId).toBe("tests/scripts/win.test.ts");
  });

  test("sets reason=failed and populates errors when a test failed", () => {
    const report = buildTddGuardReport({
      testcases: [
        { name: "ok", classname: "d", file: "tests/a.test.ts", state: "passed" },
        { name: "bad", classname: "d", file: "tests/a.test.ts", state: "failed", failureMessage: "boom" },
      ],
    });
    expect(report.reason).toBe("failed");
    const badTest = report.testModules[0].tests.find((t) => t.name === "bad");
    expect(badTest?.errors).toEqual([{ message: "boom" }]);
  });

  test("fullName omits empty classname prefix (testcase with no describe)", () => {
    const report = buildTddGuardReport({
      testcases: [
        { name: "top level test", classname: "", file: "tests/a.test.ts", state: "passed" },
      ],
    });
    expect(report.testModules[0].tests[0].fullName).toBe("top level test");
  });
});

describe("writeTddGuardReport", () => {
  test("writes report JSON, creating parent directories", () => {
    const dir = mkdtempSync(join(tmpdir(), "tddshim-"));
    const target = join(dir, "nested", "deep", "test.json");
    const report = buildTddGuardReport({
      testcases: [
        { name: "t", classname: "d", file: "tests/a.test.ts", state: "passed" },
      ],
    });
    try {
      writeTddGuardReport(report, target);
      expect(existsSync(target)).toBe(true);
      const parsed = JSON.parse(readFileSync(target, "utf8"));
      expect(parsed).toEqual(report);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
