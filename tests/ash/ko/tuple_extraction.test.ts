import { test, expect } from "bun:test";
import { KoCompiler } from "@ash/ko/ko-compiler";

test("the KO compiler forces every extraction into a (subject, predicate, object) tuple", () => {
  const ko = new KoCompiler().compile("User", "prefers", "Python");
  expect(ko.subject).toBe("user");
  expect(ko.predicate).toBe("prefers");
  expect(ko.object).toBe("python");
});
