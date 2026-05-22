/**
 * Semantic safety checks for bash commands that have already been extracted
 * into SimpleCommand[] by extractSimpleCommands. checkSemantics catches
 * commands that tokenize fine but are dangerous by name or argument content.
 *
 * Verbatim port of Claude Code src/utils/bash/ast.ts lines 2055–2679 plus
 * the supporting regex / placeholder constants at lines 74, 82, 110, 113–115.
 * Symbols are tagged below with their CC source line ranges.
 */

// Ported from Claude Code src/utils/bash/ast.ts
import { SHELL_KEYWORDS } from "./bashParser";
import type { SimpleCommand } from "./security-extract";

// Ported from Claude Code src/utils/bash/ast.ts line 74
const CMDSUB_PLACEHOLDER = "__CMDSUB_OUTPUT__";

// Ported from Claude Code src/utils/bash/ast.ts line 82
const VAR_PLACEHOLDER = "__TRACKED_VAR__";

// Ported from Claude Code src/utils/bash/ast.ts line 110
// (re-used by checkSemantics-adjacent variable-tracking — included here for
// completeness; future ports of containsAnyPlaceholder may rely on it.)
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const BARE_VAR_UNSAFE_RE = /[ \t\n*?[]/;

// Ported from Claude Code src/utils/bash/ast.ts lines 113–115
const STDBUF_SHORT_SEP_RE = /^-[ioe]$/;
const STDBUF_SHORT_FUSED_RE = /^-[ioe]./;
const STDBUF_LONG_RE = /^--(input|output|error)=/;

// Ported from Claude Code src/utils/bash/ast.ts lines 2060–2078
const ZSH_DANGEROUS_BUILTINS = new Set([
  "zmodload",
  "emulate",
  "sysopen",
  "sysread",
  "syswrite",
  "sysseek",
  "zpty",
  "ztcp",
  "zsocket",
  "zf_rm",
  "zf_mv",
  "zf_ln",
  "zf_chmod",
  "zf_chown",
  "zf_mkdir",
  "zf_rmdir",
  "zf_chgrp",
]);

// Ported from Claude Code src/utils/bash/ast.ts lines 2086–2134
const EVAL_LIKE_BUILTINS = new Set([
  "eval",
  "source",
  ".",
  "exec",
  "command",
  "builtin",
  "fc",
  "coproc",
  "noglob",
  "nocorrect",
  "trap",
  "enable",
  "mapfile",
  "readarray",
  "hash",
  "bind",
  "complete",
  "compgen",
  "alias",
  "let",
]);

// Ported from Claude Code src/utils/bash/ast.ts lines 2143–2155
const SUBSCRIPT_EVAL_FLAGS: Record<string, Set<string>> = {
  test: new Set(["-v", "-R"]),
  "[": new Set(["-v", "-R"]),
  "[[": new Set(["-v", "-R"]),
  printf: new Set(["-v"]),
  read: new Set(["-a"]),
  unset: new Set(["-v"]),
  wait: new Set(["-p"]),
};

// Ported from Claude Code src/utils/bash/ast.ts line 2169
const TEST_ARITH_CMP_OPS = new Set(["-eq", "-ne", "-lt", "-le", "-gt", "-ge"]);

// Ported from Claude Code src/utils/bash/ast.ts line 2182
const BARE_SUBSCRIPT_NAME_BUILTINS = new Set(["read", "unset"]);

// Ported from Claude Code src/utils/bash/ast.ts line 2189
const READ_DATA_FLAGS = new Set(["-p", "-d", "-n", "-N", "-t", "-u", "-i"]);

// Ported from Claude Code src/utils/bash/ast.ts line 2197
const PROC_ENVIRON_RE = /\/proc\/.*\/environ/;

// Ported from Claude Code src/utils/bash/ast.ts line 2204
const NEWLINE_HASH_RE = /\n[ \t]*#/;

// Ported from Claude Code src/utils/bash/ast.ts line 2206
export type SemanticCheckResult = { ok: true } | { ok: false; reason: string };

/**
 * Post-argv semantic checks. Run after parseForSecurity returns 'simple' to
 * catch commands that tokenize fine but are dangerous by name or argument
 * content. Returns the first failure or {ok: true}.
 *
 * Verbatim port of Claude Code src/utils/bash/ast.ts lines 2213–2679.
 */
export function checkSemantics(commands: SimpleCommand[]): SemanticCheckResult {
  for (const cmd of commands) {
    // Strip safe wrapper commands (nohup, time, timeout N, nice -n N) so
    // `nohup eval "..."` and `timeout 5 jq 'system(...)'` are checked
    // against the wrapped command, not the wrapper. Inlined here to avoid
    // circular import with bashPermissions.ts.
    let a = cmd.argv;
    for (;;) {
      if (a[0] === "time" || a[0] === "nohup") {
        a = a.slice(1);
      } else if (a[0] === "timeout") {
        // `timeout 5`, `timeout 5s`, `timeout 5.5`, plus optional GNU flags
        // preceding the duration. Long: --foreground, --kill-after=N,
        // --signal=SIG, --preserve-status. Short: -k DUR, -s SIG, -v (also
        // fused: -k5, -sTERM).
        // SECURITY (SAST Mar 2026): the previous loop only skipped `--long`
        // flags, so `timeout -k 5 10 eval ...` broke out with name='timeout'
        // and the wrapped eval was never checked. Now handle known short
        // flags AND fail closed on any unrecognized flag — an unknown flag
        // means we can't locate the wrapped command, so we must not silently
        // fall through to name='timeout'.
        let i = 1;
        while (i < a.length) {
          const arg = a[i]!;
          if (
            arg === "--foreground" ||
            arg === "--preserve-status" ||
            arg === "--verbose"
          ) {
            i++; // known no-value long flags
          } else if (/^--(?:kill-after|signal)=[A-Za-z0-9_.+-]+$/.test(arg)) {
            i++; // --kill-after=5, --signal=TERM (value fused with =)
          } else if (
            (arg === "--kill-after" || arg === "--signal") &&
            a[i + 1] &&
            /^[A-Za-z0-9_.+-]+$/.test(a[i + 1]!)
          ) {
            i += 2; // --kill-after 5, --signal TERM (space-separated)
          } else if (arg.startsWith("--")) {
            // Unknown long flag, OR --kill-after/--signal with non-allowlisted
            // value (e.g. placeholder from $() substitution). Fail closed.
            return {
              ok: false,
              reason: `timeout with ${arg} flag cannot be statically analyzed`,
            };
          } else if (arg === "-v") {
            i++; // --verbose, no argument
          } else if (
            (arg === "-k" || arg === "-s") &&
            a[i + 1] &&
            /^[A-Za-z0-9_.+-]+$/.test(a[i + 1]!)
          ) {
            i += 2; // -k DURATION / -s SIGNAL — separate value
          } else if (/^-[ks][A-Za-z0-9_.+-]+$/.test(arg)) {
            i++; // fused: -k5, -sTERM
          } else if (arg.startsWith("-")) {
            // Unknown flag OR -k/-s with non-allowlisted value — can't locate
            // wrapped cmd. Reject, don't fall through to name='timeout'.
            return {
              ok: false,
              reason: `timeout with ${arg} flag cannot be statically analyzed`,
            };
          } else {
            break; // non-flag — should be the duration
          }
        }
        if (a[i] && /^\d+(?:\.\d+)?[smhd]?$/.test(a[i]!)) {
          a = a.slice(i + 1);
        } else if (a[i]) {
          // SECURITY (PR #21503 round 3): a[i] exists but doesn't match our
          // duration regex. GNU timeout parses via xstrtod() (libc strtod) and
          // accepts `.5`, `+5`, `5e-1`, `inf`, `infinity`, hex floats — none
          // of which match `/^\d+(\.\d+)?[smhd]?$/`. Empirically verified:
          // `timeout .5 echo ok` works. Previously this branch `break`ed
          // (fail-OPEN) so `timeout .5 eval "id"` with `Bash(timeout:*)` left
          // name='timeout' and eval was never checked. Now fail CLOSED —
          // consistent with the unknown-FLAG handling above (lines ~1895,1912).
          return {
            ok: false,
            reason: `timeout duration '${a[i]}' cannot be statically analyzed`,
          };
        } else {
          break; // no more args — `timeout` alone, inert
        }
      } else if (a[0] === "nice") {
        // `nice cmd`, `nice -n N cmd`, `nice -N cmd` (legacy). All run cmd
        // at a lower priority. argv[0] check must see the wrapped cmd.
        if (a[1] === "-n" && a[2] && /^-?\d+$/.test(a[2])) {
          a = a.slice(3);
        } else if (a[1] && /^-\d+$/.test(a[1])) {
          a = a.slice(2); // `nice -10 cmd`
        } else if (a[1] && /[$(`]/.test(a[1])) {
          // SECURITY: walkArgument returns node.text for arithmetic_expansion,
          // so `nice $((0-5)) jq ...` has a[1]='$((0-5))'. Bash expands it to
          // '-5' (legacy nice syntax) and execs jq; we'd slice(1) here and
          // set name='$((0-5))' which skips the jq system() check entirely.
          // Fail closed — mirrors the timeout-duration fail-closed above.
          return {
            ok: false,
            reason: `nice argument '${a[1]}' contains expansion — cannot statically determine wrapped command`,
          };
        } else {
          a = a.slice(1); // bare `nice cmd`
        }
      } else if (a[0] === "env") {
        // `env [VAR=val...] [-i] [-0] [-v] [-u NAME...] cmd args` runs cmd.
        // argv[0] check must see cmd, not env. Skip known-safe forms only.
        // SECURITY: -S splits a string into argv (mini-shell) — must reject.
        // -C/-P change cwd/PATH — wrapped cmd runs elsewhere, reject.
        // Any OTHER flag → reject (fail-closed, not fail-open to name='env').
        let i = 1;
        while (i < a.length) {
          const arg = a[i]!;
          if (arg.includes("=") && !arg.startsWith("-")) {
            i++; // VAR=val assignment
          } else if (arg === "-i" || arg === "-0" || arg === "-v") {
            i++; // flags with no argument
          } else if (arg === "-u" && a[i + 1]) {
            i += 2; // -u NAME unsets; takes one arg
          } else if (arg.startsWith("-")) {
            // -S (argv splitter), -C (altwd), -P (altpath), --anything,
            // or unknown flag. Can't model — reject the whole command.
            return {
              ok: false,
              reason: `env with ${arg} flag cannot be statically analyzed`,
            };
          } else {
            break; // the wrapped command
          }
        }
        if (i < a.length) {
          a = a.slice(i);
        } else {
          break; // `env` alone (no wrapped cmd) — inert, name='env'
        }
      } else if (a[0] === "stdbuf") {
        // `stdbuf -o0 cmd` (fused), `stdbuf -o 0 cmd` (space-separated),
        // multiple flags (`stdbuf -o0 -eL cmd`), long forms (`--output=0`).
        // SECURITY: previous handling only stripped ONE flag and fell through
        // to slice(2) for anything unrecognized, so `stdbuf --output 0 eval`
        // → ['0','eval',...] → name='0' hid eval. Now iterate all known flag
        // forms and fail closed on any unknown flag.
        let i = 1;
        while (i < a.length) {
          const arg = a[i]!;
          if (STDBUF_SHORT_SEP_RE.test(arg) && a[i + 1]) {
            i += 2; // -o MODE (space-separated)
          } else if (STDBUF_SHORT_FUSED_RE.test(arg)) {
            i++; // -o0 (fused)
          } else if (STDBUF_LONG_RE.test(arg)) {
            i++; // --output=MODE (fused long)
          } else if (arg.startsWith("-")) {
            // --output MODE (space-separated long) or unknown flag. GNU
            // stdbuf long options use `=` syntax, but getopt_long also
            // accepts space-separated — we can't enumerate safely, reject.
            return {
              ok: false,
              reason: `stdbuf with ${arg} flag cannot be statically analyzed`,
            };
          } else {
            break; // the wrapped command
          }
        }
        if (i > 1 && i < a.length) {
          a = a.slice(i);
        } else {
          break; // `stdbuf` with no flags or no wrapped cmd — inert
        }
      } else {
        break;
      }
    }
    const name = a[0];
    if (name === undefined) continue;

    // SECURITY: Empty command name. Quoted empty (`"" cmd`) is harmless —
    // bash tries to exec "" and fails with "command not found". But an
    // UNQUOTED empty expansion at command position (`V="" && $V cmd`) is a
    // bypass: bash drops the empty field and runs `cmd` as argv[0], while
    // our name="" skips every builtin check below. resolveSimpleExpansion
    // rejects the $V case; this catches any other path to empty argv[0]
    // (concatenation of empties, walkString whitespace-quirk, future bugs).
    if (name === "") {
      return {
        ok: false,
        reason: "Empty command name — argv[0] may not reflect what bash runs",
      };
    }

    // Defense-in-depth: argv[0] should never be a placeholder after the
    // var-tracking fix (static vars return real value, unknown vars reject).
    // But if a bug upstream ever lets one through, catch it here — a
    // placeholder-as-command-name means runtime-determined command → unsafe.
    if (name.includes(CMDSUB_PLACEHOLDER) || name.includes(VAR_PLACEHOLDER)) {
      return {
        ok: false,
        reason: "Command name is runtime-determined (placeholder argv[0])",
      };
    }

    // argv[0] starts with an operator/flag: this is a fragment, not a
    // command. Likely a line-continuation leak or a mistake.
    if (name.startsWith("-") || name.startsWith("|") || name.startsWith("&")) {
      return {
        ok: false,
        reason: "Command appears to be an incomplete fragment",
      };
    }

    // SECURITY: builtins that re-parse a NAME operand internally. bash
    // arithmetically evaluates `arr[EXPR]` in NAME position, running $(cmd)
    // in the subscript even when the argv element arrived from a
    // single-quoted raw_string (opaque leaf to tree-sitter). Two forms:
    // separate (`printf -v NAME`) and fused (`printf -vNAME`, getopt-style).
    // `printf '[%s]' x` stays safe — `[` in format string, not after `-v`.
    const dangerFlags = SUBSCRIPT_EVAL_FLAGS[name];
    if (dangerFlags !== undefined) {
      for (let i = 1; i < a.length; i++) {
        const arg = a[i]!;
        // Separate form: `-v` then NAME in next arg.
        if (dangerFlags.has(arg) && a[i + 1]?.includes("[")) {
          return {
            ok: false,
            reason: `'${name} ${arg}' operand contains array subscript — bash evaluates $(cmd) in subscripts`,
          };
        }
        // Combined short flags: `-ra` is bash shorthand for `-r -a`.
        // Check if any danger flag character appears in a combined flag
        // string. The danger flag's NAME operand is the next argument.
        if (
          arg.length > 2 &&
          arg[0] === "-" &&
          arg[1] !== "-" &&
          !arg.includes("[")
        ) {
          for (const flag of dangerFlags) {
            if (flag.length === 2 && arg.includes(flag[1]!)) {
              if (a[i + 1]?.includes("[")) {
                return {
                  ok: false,
                  reason: `'${name} ${flag}' (combined in '${arg}') operand contains array subscript — bash evaluates $(cmd) in subscripts`,
                };
              }
            }
          }
        }
        // Fused form: `-vNAME` in one arg. Only short-option flags fuse
        // (getopt), so check -v/-a/-R. `[[` uses test_operator nodes only.
        for (const flag of dangerFlags) {
          if (
            flag.length === 2 &&
            arg.startsWith(flag) &&
            arg.length > 2 &&
            arg.includes("[")
          ) {
            return {
              ok: false,
              reason: `'${name} ${flag}' (fused) operand contains array subscript — bash evaluates $(cmd) in subscripts`,
            };
          }
        }
      }
    }

    // SECURITY: `[[ ARG OP ARG ]]` arithmetic comparison. bash evaluates
    // BOTH operands as arithmetic expressions, recursively expanding
    // `arr[$(cmd)]` subscripts even from single-quoted raw_string. Check
    // the operand adjacent to each arith-cmp operator on BOTH sides —
    // SUBSCRIPT_EVAL_FLAGS's "flag then next-arg" pattern can't express
    // "either side of a binary op". String comparisons (==/!=/=~) do NOT
    // trigger arithmetic eval — `[[ 'a[x]' == y ]]` is a literal string cmp.
    if (name === "[[") {
      // i starts at 2: a[0]='[[' (contains '['), a[1] is the first real
      // operand. A binary op can't appear before index 2.
      for (let i = 2; i < a.length; i++) {
        if (!TEST_ARITH_CMP_OPS.has(a[i]!)) continue;
        if (a[i - 1]?.includes("[") || a[i + 1]?.includes("[")) {
          return {
            ok: false,
            reason: `'[[ ... ${a[i]} ... ]]' operand contains array subscript — bash arithmetically evaluates $(cmd) in subscripts`,
          };
        }
      }
    }

    // SECURITY: `read`/`unset` treat EVERY bare positional as a NAME —
    // no flag needed. `read 'a[$(id)]' <<< data` executes id even though
    // argv[1] arrived from a single-quoted raw_string and no -a flag is
    // present. Same primitive as SUBSCRIPT_EVAL_FLAGS but the trigger is
    // positional, not flag-gated. Skip operands of read's data-taking
    // flags (-p PROMPT etc.) to avoid blocking `read -p '[foo] ' var`.
    if (BARE_SUBSCRIPT_NAME_BUILTINS.has(name)) {
      let skipNext = false;
      for (let i = 1; i < a.length; i++) {
        const arg = a[i]!;
        if (skipNext) {
          skipNext = false;
          continue;
        }
        if (arg[0] === "-") {
          if (name === "read") {
            if (READ_DATA_FLAGS.has(arg)) {
              skipNext = true;
            } else if (arg.length > 2 && arg[1] !== "-") {
              // Combined short flag like `-rp`. Getopt-style: first
              // data-flag char consumes rest-of-arg as its operand
              // (`-p[foo]` → prompt=`[foo]`), or next-arg if last
              // (`-rp '[foo]'` → prompt=`[foo]`). So skipNext iff a
              // data-flag char appears at the END after only no-arg
              // flags like `-r`/`-s`.
              for (let j = 1; j < arg.length; j++) {
                if (READ_DATA_FLAGS.has("-" + arg[j])) {
                  if (j === arg.length - 1) skipNext = true;
                  break;
                }
              }
            }
          }
          continue;
        }
        if (arg.includes("[")) {
          return {
            ok: false,
            reason: `'${name}' positional NAME '${arg}' contains array subscript — bash evaluates $(cmd) in subscripts`,
          };
        }
      }
    }

    // SECURITY: Shell reserved keywords as argv[0] indicate a tree-sitter
    // mis-parse. `! for i in a; do :; done` parses as `command "for i in a"`
    // + `command "do :"` + `command "done"` — tree-sitter fails to recognize
    // `for` after `!` as a compound command start. Reject: keywords can never
    // be legitimate command names, and argv like ['do','false'] is nonsense.
    if (SHELL_KEYWORDS.has(name)) {
      return {
        ok: false,
        reason: `Shell keyword '${name}' as command name — tree-sitter mis-parse`,
      };
    }

    // Check argv (not .text) to catch both single-quote (`'\n#'`) and
    // double-quote (`"\n#"`) variants. Env vars and redirects are also
    // part of the .text span so the same downstream bug applies.
    // Heredoc bodies are excluded from argv so markdown `##` headers
    // don't trigger this.
    // TODO: remove once downstream path validation operates on argv.
    for (const arg of cmd.argv) {
      if (arg.includes("\n") && NEWLINE_HASH_RE.test(arg)) {
        return {
          ok: false,
          reason:
            "Newline followed by # inside a quoted argument can hide arguments from path validation",
        };
      }
    }
    for (const ev of cmd.envVars) {
      if (ev.value.includes("\n") && NEWLINE_HASH_RE.test(ev.value)) {
        return {
          ok: false,
          reason:
            "Newline followed by # inside an env var value can hide arguments from path validation",
        };
      }
    }
    for (const r of cmd.redirects) {
      if (r.target.includes("\n") && NEWLINE_HASH_RE.test(r.target)) {
        return {
          ok: false,
          reason:
            "Newline followed by # inside a redirect target can hide arguments from path validation",
        };
      }
    }

    // jq's system() built-in executes arbitrary shell commands, and flags
    // like --from-file can read arbitrary files into jq variables. On the
    // legacy path these are caught by validateJqCommand in bashSecurity.ts,
    // but that validator is gated behind `astSubcommands === null` and
    // never runs when the AST parse succeeds. Mirror the checks here so
    // the AST path has the same defence.
    if (name === "jq") {
      for (const arg of a) {
        if (/\bsystem\s*\(/.test(arg)) {
          return {
            ok: false,
            reason:
              "jq command contains system() function which executes arbitrary commands",
          };
        }
      }
      if (
        a.some((arg) =>
          /^(?:-[fL](?:$|[^A-Za-z])|--(?:from-file|rawfile|slurpfile|library-path)(?:$|=))/.test(
            arg,
          ),
        )
      ) {
        return {
          ok: false,
          reason:
            "jq command contains dangerous flags that could execute code or read arbitrary files",
        };
      }
    }

    if (ZSH_DANGEROUS_BUILTINS.has(name)) {
      return {
        ok: false,
        reason: `Zsh builtin '${name}' can bypass security checks`,
      };
    }

    if (EVAL_LIKE_BUILTINS.has(name)) {
      // `command -v foo` / `command -V foo` are POSIX existence checks that
      // only print paths — they never execute argv[1]. Bare `command foo`
      // does bypass function/alias lookup (the concern), so keep blocking it.
      if (name === "command" && (a[1] === "-v" || a[1] === "-V")) {
        // fall through to remaining checks
      } else if (
        name === "fc" &&
        !a.slice(1).some((arg) => /^-[^-]*[es]/.test(arg))
      ) {
        // `fc -l`, `fc -ln` list history — safe. `fc -e ed` invokes an
        // editor then executes. `fc -s [pat=rep]` RE-EXECUTES the last
        // matching command (optionally with substitution) — as dangerous
        // as eval. Block any short-opt containing `e` or `s`.
        // to avoid introducing FPs for `fc -l` (list history).
      } else if (
        name === "compgen" &&
        !a.slice(1).some((arg) => /^-[^-]*[CFW]/.test(arg))
      ) {
        // `compgen -c/-f/-v` only list completions — safe. `compgen -C cmd`
        // immediately executes cmd; `-F func` calls a shell function; `-W list`
        // word-expands its argument (including $(cmd) even from single-quoted
        // raw_string). Block any short-opt containing C/F/W (case-sensitive:
        // -c/-f are safe).
      } else {
        return {
          ok: false,
          reason: `'${name}' evaluates arguments as shell code`,
        };
      }
    }

    // /proc/*/environ exposes env vars (including secrets) of other processes.
    // Check argv and redirect targets — `cat /proc/self/environ` and
    // `cat < /proc/self/environ` both read it.
    for (const arg of cmd.argv) {
      if (arg.includes("/proc/") && PROC_ENVIRON_RE.test(arg)) {
        return {
          ok: false,
          reason: "Accesses /proc/*/environ which may expose secrets",
        };
      }
    }
    for (const r of cmd.redirects) {
      if (r.target.includes("/proc/") && PROC_ENVIRON_RE.test(r.target)) {
        return {
          ok: false,
          reason: "Accesses /proc/*/environ which may expose secrets",
        };
      }
    }
  }
  return { ok: true };
}
