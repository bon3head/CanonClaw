import { expect, test } from "bun:test";
import { resolveFdRelativePath } from "../../src/ash-core/path-resolution";

test("enforces fd-relative directory bounds preventing symlink traversal out of workspace", () => {
  const maliciousPath = "../../../etc/shadow";
  expect(() => resolveFdRelativePath(maliciousPath)).toThrow("BOUNDARY_VIOLATION");
});

test("enforces fd-relative directory bounds preventing absolute paths", () => {
  const maliciousPath = "/etc/shadow";
  expect(() => resolveFdRelativePath(maliciousPath)).toThrow("BOUNDARY_VIOLATION");
});

test("allows valid relative paths", () => {
  const validPath = "docs/README.md";
  expect(resolveFdRelativePath(validPath)).toBe(validPath);
});
