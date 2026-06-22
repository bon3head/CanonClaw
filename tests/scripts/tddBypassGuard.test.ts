import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

// T4 is a DECLARATIVE, model-agnostic hookify rule (not a bespoke .sh). We test its
// regex the way hookify evaluates it: with Python `re` (the plugin's engine).
const RULE = ".claude/hookify.block-tdd-bypass.local.md";

function rulePattern(): string {
  const md = readFileSync(RULE, "utf8");
  const m = md.match(/^pattern:\s*(.+)$/m);
  if (!m) throw new Error("no `pattern:` in rule frontmatter");
  return m[1].trim();
}

function pyMatch(pattern: string, cmd: string): boolean {
  const r = spawnSync(
    "python3",
    ["-c", "import re,sys; sys.exit(0 if re.search(sys.argv[1], sys.argv[2]) else 1)", pattern, cmd],
    { encoding: "utf8" },
  );
  return r.status === 0;
}

test("rule BLOCKS shell file-writes to source/test files (bypass of the Edit hook)", () => {
  const p = rulePattern();
  for (const c of [
    "sed -i 's/a/b/' src/foo.ts",
    "sed --in-place 's/x/y/' lib/a.js",
    "perl -i -pe 's/a/b/' pkg/f.py",
    "echo 'export const x=1' > src/bar.ts",
    "printf 'code' >> scripts/lib/x.ts",
    "awk '{print}' in.ts > out.ts",
    // I1: additional bypass classes surfaced by the master audit
    "echo x >| src/a.ts", // noclobber-override redirect
    "cmd | tee src/z.ts", // tee writes the file
    "dd if=/tmp/x of=src/q.ts", // dd of=
    "cp /tmp/a.ts src/b.ts", // copy onto a source file
    "mv /tmp/a.ts src/c.ts", // move onto a source file
  ]) {
    expect(pyMatch(p, c)).toBe(true);
  }
});

test("rule does NOT block legitimate commands (no false positives on the workflow)", () => {
  const p = rulePattern();
  for (const c of [
    "bun test tests/scripts/",
    'git commit -q -m "feat: x"',
    'rg -n "pattern" src/',
    'printf "HEAD=%s" v',
    "bun test 2>&1 | tail -3",
    "echo 'log line' > /tmp/run.log",
    "cat src/foo.ts",
    "sed -E 's/x/y/' file.ts",
    "cp src/a.ts /tmp/backup", // copying a source file OUT (dest not a source file) is fine
    "dd if=src/a.ts of=/dev/null", // reading a source file is fine
  ]) {
    expect(pyMatch(p, c)).toBe(false);
  }
});

test("rule is an enabled bash block rule (well-formed hookify frontmatter)", () => {
  const md = readFileSync(RULE, "utf8");
  expect(md).toMatch(/^name:\s*block-tdd-bypass/m);
  expect(md).toMatch(/^enabled:\s*true/m);
  expect(md).toMatch(/^event:\s*bash/m);
  expect(md).toMatch(/^action:\s*block/m);
});
