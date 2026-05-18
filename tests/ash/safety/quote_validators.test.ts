import { test, expect } from "bun:test";
import {
  hasUnbalancedQuotes,
  hasMalformedTokens,
  hasShellQuoteSingleQuoteBug,
} from "@ash/safety/quote-validators";

test("hasUnbalancedQuotes is false for balanced quotes", () => {
  expect(hasUnbalancedQuotes('echo "hi"')).toBe(false);
  expect(hasUnbalancedQuotes("echo 'hi'")).toBe(false);
  expect(hasUnbalancedQuotes("echo plain")).toBe(false);
});

test("hasUnbalancedQuotes is true for an odd double-quote count", () => {
  expect(hasUnbalancedQuotes('echo "hi;evil | cat')).toBe(true);
});

test("hasUnbalancedQuotes is true for an odd single-quote count", () => {
  expect(hasUnbalancedQuotes("echo 'hi")).toBe(true);
});

test("hasUnbalancedQuotes treats a backslash-escaped quote as not a quote", () => {
  expect(hasUnbalancedQuotes('echo \\"')).toBe(false);
});

test("hasUnbalancedQuotes ignores backslashes inside single quotes (literal)", () => {
  expect(hasUnbalancedQuotes("echo 'a\\b'")).toBe(false);
});

test("hasShellQuoteSingleQuoteBug is false for an ordinary single-quoted arg", () => {
  expect(hasShellQuoteSingleQuoteBug("echo 'safe'")).toBe(false);
});

test("hasShellQuoteSingleQuoteBug is true for an odd trailing backslash run", () => {
  expect(hasShellQuoteSingleQuoteBug("echo 'abc\\'")).toBe(true);
});

test("hasShellQuoteSingleQuoteBug flags the HackerOne even-backslash + later-quote case", () => {
  expect(
    hasShellQuoteSingleQuoteBug("git ls-remote 'safe\\\\' '--upload-pack=evil' 'repo'"),
  ).toBe(true);
});

test("hasMalformedTokens is false for clean balanced tokens", () => {
  expect(hasMalformedTokens(["echo", "hello"])).toBe(false);
});

test("hasMalformedTokens is true for an unbalanced brace fragment", () => {
  expect(hasMalformedTokens(['{hi:"hi'])).toBe(true);
});

test("hasMalformedTokens is true for an odd unescaped-quote count in a token", () => {
  expect(hasMalformedTokens(['"unclosed'])).toBe(true);
});
