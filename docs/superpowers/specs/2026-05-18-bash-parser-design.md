# ASH Phase 2 — Bash AST Parser — Design Spec

> **Status:** Approved 2026-05-18 · Part of the ASH Deep Security Remediation (12-phase synthesis).
> **Execution:** superpowers:writing-plans (runbook-grade) → superpowers:subagent-driven-development, strict TDD.
> **Predecessor:** Phase 1 (heredoc + quote-validators) — commits `41077be`..`df87357`.

**Goal:** Give ASH a sovereign, zero-runtime-dependency bash AST parser by porting Claude
Code's corpus-validated `bashParser.ts` verbatim, wrapped in a fail-closed typed boundary,
proven correct by a tree-sitter-bash-generated golden corpus, with a minimal AST consumer
that extracts security-relevant structure.

## Governing Principles

- **Source-mapped or it doesn't ship.** Every module maps to a real competitor source file
  (path + line range). See memory `feedback-port-from-real-source`.
- **A parser is correctness-critical infrastructure, not feature code.** A parse divergence
  IS a security hole. The parse logic is ported VERBATIM — never golfed, never "improved."
  "Better" lives strictly at the edges (fail-closed wrapper, types, corpus, consumer).
- **Fail-closed.** Any parse failure surfaces as a typed failure the caller cannot ignore.
- **Zero external RUNTIME dependencies.** `tree-sitter-bash` is used only as a DEV-ONLY,
  one-shot corpus generator; the committed corpus is the runtime-free oracle.
- **`.facts` discipline.** Every deliverable is a granular `.facts` entry, created `[spec]`
  and promoted to `[implemented]` ONLY behind a watched RED→GREEN cycle (memory
  `feedback-facts-require-tdd`). Facts lock decisions against subagent drift.

## Source Mapping (required gate)

| ASH target | Real source | Scope |
|---|---|---|
| `src/ash-core/safety/bash-parser/bashParser.ts` | `~/Claude-Code_OLD/claude-code/src/utils/bash/bashParser.ts` | whole file, 4,436 lines |
| `src/ash-core/safety/bash-parser/security-extract.ts` | `~/Claude-Code_OLD/claude-code/src/utils/bash/ast.ts` | `parseForSecurityFromAst`, `SimpleCommand`, `Redirect`, `ParseForSecurityResult` + the walker-closure helpers it transitively needs (lines ~462–2210), EXCLUDING `checkSemantics` (line 2213+). `parseForSecurity` and `parseCommandRaw` are NOT ported (see Minimal Consumer). |
| `src/ash-core/safety/bash-parser/security-extract.ts` (cont.) | `~/Claude-Code_OLD/claude-code/src/utils/bash/parser.ts` | ONLY `type Node` (which is `export type Node = TsNode` — a trivial alias) and the `PARSE_ABORTED` symbol. Nothing else from `parser.ts` is ported — it imports `bun:bundle` + analytics, which must stay out of ASH. |

`~/Claude-Code_OLD/claude-code` is reached via repo symlink `docs/claw-research/Claude-Code`.

## Locked Design Decisions

1. **Meaning of "better":** verbatim parser core; "better" only at the edges.
2. **Oracle:** `tree-sitter-bash` (MIT, npm) as a dev-only, one-shot corpus generator → committed static `golden-corpus.json`.
3. **Phase boundary:** parser + minimal consumer. The full `ast.ts` semantic layer (`checkSemantics`, structural allowlisting) is a later phase.
4. **Port structure:** the 4,436-line parser is ONE verbatim port task, done by `cp` + surgical `Edit`s.
5. **Wrapper contract:** discriminated result `{ ok: true; ast } | { ok: false; reason; rawCommand }`.
6. **Corpus:** curated (grammar + adversarial/CVE + competitor attack inputs + CC source-comment exploits) + fuzz-generated, scaled toward CC's 3,449-input order of magnitude.

## Architecture & Files

```
src/ash-core/safety/bash-parser/
  bashParser.ts        — VERBATIM port of CC bashParser.ts. CC exports TsNode,
                         ensureParserInitialized, getParserModule, SHELL_KEYWORDS;
                         `parseSource` (line 610) is module-PRIVATE in CC. The port adds
                         exactly one `export` keyword to `parseSource` so the wrapper can
                         call it. Confirmed ZERO imports and ZERO eslint-disable comments —
                         the port is a true `cp` plus that single `export`.
  parse-result.ts      — ParseResult discriminated type + parseShellCommand() fail-closed wrapper.
  security-extract.ts  — minimal AST consumer ported from ast.ts.
  index.ts             — public surface.
scripts/gen-bash-corpus.ts                              — DEV-ONLY corpus generator.
tests/ash/safety/bash-parser/corpus/golden-corpus.json  — committed static oracle.
tests/ash/safety/bash-parser/corpus/inputs.ts           — curated + fuzz input definitions.
tests/ash/safety/bash-parser/*.test.ts                  — corpus / wrapper / consumer / performance suites.
```

A `bash-parser/` subdirectory (not flat like Phase-1 modules) because this is a multi-file
subsystem. CC filenames are kept where practical so the port stays `diff`-able against source.

## The Oracle — Golden Corpus

`scripts/gen-bash-corpus.ts` is **dev-only, run once**. It loads `tree-sitter-bash` (via a
WASM grammar through `web-tree-sitter`, or the `tree-sitter-wasms` prebuilt grammar — exact
mechanism pinned at planning), feeds every input from `corpus/inputs.ts` through it, and
emits `golden-corpus.json` mapping `input → expected TsNode tree`. That JSON is committed.
`tree-sitter-bash`/`web-tree-sitter` are dev-only and never enter ASH runtime or CI — the
committed corpus is self-sufficient.

**Grammar-version pinning:** the generator MUST pin an exact `tree-sitter-bash` grammar
version (recorded in `gen-bash-corpus.ts` and in `golden-corpus.json` metadata). CC's parser
was validated against one specific grammar revision; a newer grammar can legitimately
produce trees the verbatim CC parser does not match (notably heredoc / `extglob` edge
cases). Therefore: **any corpus-vs-parser mismatch is triaged as grammar-version drift
FIRST, and only treated as a port defect after the verbatim `diff` against source is
confirmed clean.**

**Corpus composition:**
- **Grammar coverage** — every construct: simple commands, pipelines, all redirect forms,
  heredocs (`<<`, `<<-`, quoted/unquoted delimiters), every expansion (`$()`, `${}`,
  backtick, arithmetic `$(())`, process substitution), all control structures (`if`,
  `while`, `for`, `case`, functions, `declare`), `[[ ]]` test, `(( ))` arithmetic, `=~`.
- **Adversarial / CVE** — command-smuggling vectors, the exploit strings embedded in CC's
  own source comments, the OpenClaw / Hermes attack inputs.
- **Fuzz-generated** — thousands of randomized valid/invalid bash snippets, run through
  tree-sitter-bash for their expected ASTs.

## The Parser Port (one verbatim task)

`bashParser.ts` is copied 1-to-1 (`cp` source → target) then surgically `Edit`ed for the
**single sanctioned change**: adding the `export` keyword to `function parseSource` at line
610 (it is module-private in CC; the wrapper must call it). The file has zero imports and
zero `eslint-disable` comments, so there are no other edits. No parse logic is touched.
Validation gate: (a) a structural `diff` against source showing **exactly one added `export`
keyword and nothing else** — zero logic changes; (b) the full golden corpus — every input
must produce the tree-sitter-identical AST.

## ASH Types + Fail-Closed Wrapper

`TsNode` stays **inside** the ported file verbatim (the verbatim port requires it). The new
typed boundary is `parse-result.ts`:

```typescript
export type ParseResult =
  | { ok: true; ast: TsNode }
  | { ok: false; reason: string; rawCommand: string };

export function parseShellCommand(command: string): ParseResult;
```

`parseShellCommand` invokes `parseSource` inside a `try`/`catch`. Failure manifests through
**two channels in the source** and the wrapper must collapse both: (a) `parseSource` returns
`null`; (b) `parseSource` throws `Error('budget')` or `Error('timeout')` (lines 649/655) —
i.e. the 50ms wall-clock timeout and the 50,000-node budget can surface as *either* a `null`
*or* a `throw` depending on code path. Any of these → `{ ok: false, reason, rawCommand }`.
Callers cannot reach `.ast` without first handling the failure branch — fail-closed is
enforced by the type system. CC's 50ms / 50k-node budgets are kept verbatim from the ported
parser.

**Abort handling:** `parseShellCommand` collapses CC's `PARSE_ABORTED` sentinel into
`ok: false` — ASH never surfaces `PARSE_ABORTED` to callers. On the `ok: true` path `ast` is
always a real `TsNode`. (`Node` in CC's `parser.ts` is defined as `export type Node = TsNode`
— they are the same type.)

## Minimal Consumer

`security-extract.ts` ports `ast.ts`'s **`parseForSecurityFromAst`** (the variant that takes
an *already-parsed* AST), the `SimpleCommand` / `Redirect` / `ParseForSecurityResult` types,
and the walker-closure helpers it transitively needs (`ast.ts` lines ~462–2210) — turning a
`TsNode` tree into structured `SimpleCommand[]` (command name, argv, redirects).

**Explicit exclusions (load-bearing for the zero-dependency invariant):**
- **`parseCommandRaw` and `parseForSecurity` are NOT ported.** They are the *raw-string*
  entry points; `parseForSecurity` calls `parseCommandRaw`, which transitively imports
  `bun:bundle` and CC analytics. ASH already has its own raw entry point — `parseShellCommand`
  in `parse-result.ts`. The consumer therefore only ever receives a pre-parsed `TsNode`.
- **`checkSemantics` and the structural-allowlisting layer (`ast.ts` line 2213+) are NOT
  ported** — verified that `parseForSecurityFromAst` and its walker closure never call it.
- **`nodeTypeId` / `DANGEROUS_TYPE_IDS`** are ported ONLY if the transitive closure of
  `parseForSecurityFromAst` actually requires them; they appear to belong to the semantic
  layer and are otherwise deferred.

**Cross-file symbols:** `parseForSecurityFromAst`'s signature is
`(cmd: string, root: Node | typeof PARSE_ABORTED)`. `Node` and `PARSE_ABORTED` come from
`parser.ts`. Port only: the alias `type Node = TsNode` (so the consumer's input type is
exactly the wrapper's `ok: true` `ast`), and the `PARSE_ABORTED` symbol. The
`PARSE_ABORTED` branch inside `parseForSecurityFromAst` is kept **verbatim** (ported logic is
never edited) but is **unreachable in ASH** — `parseShellCommand` collapses abort into
`ok: false`, so the consumer is only ever called with a real `TsNode`. This is a documented,
deliberate consequence of the fail-closed wrapper, not a silent dead branch.

The exact transitive helper closure is pinned at the planning stage by reading `ast.ts` in
full. If it proves unexpectedly large, the consumer is trimmed and the remainder deferred to
the later semantic-layer phase. No port may introduce an external npm dependency.

## Error Handling — Fail-Closed

- `parseShellCommand` never throws — every failure path returns `ok: false`.
- The ported `parseSource` retains CC's internal `null`-on-failure and budget/timeout guards.
- `security-extract` functions are pure; on a malformed/unexpected node shape they return
  empty/partial structure rather than throwing, and the caller treats incomplete extraction
  as requiring manual approval (fail-closed).
- No `any`. Strict mode + `noUncheckedIndexedAccess` apply.

## Testing Strategy

Strict TDD (RED→GREEN watched). Suites:

- **Corpus suite** — every `golden-corpus.json` entry: ported parser output must deep-equal
  the expected tree-sitter tree. This is the core correctness proof.
- **Wrapper suite** — each failure mode yields the correct `ok: false` result; success
  yields `ok: true`. MUST explicitly assert that budget/timeout abort is caught **whether
  `parseSource` returns `null` OR throws `Error('budget'|'timeout')`** — both channels exist
  in the source; a single-path test gives false confidence. MUST assert a parse abort never
  surfaces `PARSE_ABORTED` to the caller (it collapses to `ok: false`).
- **Consumer suite** — adversarial commands yield the correct `SimpleCommand[]` extraction.
- **Performance-shape suite** — O(n) tokenizer behavior on large inputs; the 50ms cap is
  honored on pathological/adversarial input; the 50k-node budget is enforced. This is an
  explicit deliverable: confirmed performance shape.

## `.facts` Integration

Per `FACTS_USAGE.md` and ASH's existing `.facts` conventions (block form:
`- label:` / `command:` / `tags: [...]`). Each deliverable gets a granular fact, created
`[spec]`, promoted to `[implemented]` ONLY behind a watched RED→GREEN cycle. Facts planned:
the golden corpus exists and is non-trivial; the ported parser matches the corpus; the
fail-closed wrapper handles every failure mode; the minimal consumer extracts
`SimpleCommand[]`; the performance shape is confirmed. Facts are authored agentically in the
same TDD vein so they lock long-term decisions against subagent drift and hallucination.

## Out of Scope (later phases)

- The full `ast.ts` `checkSemantics` / structural-allowlisting layer.
- Wiring `parseShellCommand` into `approval-gate.ts`.
- Reconciling Phase-1 `heredoc.ts` with `bashParser`'s native heredoc handling
  (`scanHeredocBodies`) — they coexist for now; reconciliation deferred.
- OpenClaw / Hermes *code* (their analysis layer) — only their attack *inputs* feed the
  corpus this phase.
- The 23 `bashSecurity.ts` validators, Hermes threat patterns, YOLO classifier — later phases.
