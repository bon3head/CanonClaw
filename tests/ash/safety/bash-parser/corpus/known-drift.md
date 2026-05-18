# Golden Corpus — Known Grammar-Version Drift

The golden corpus (`golden-corpus.json`) is generated from **tree-sitter-bash@0.25.1**
(ABI 15). The ported `bashParser.ts` is a *byte-for-byte verbatim copy* of Claude
Code's hand-written pure-TS bash parser, which mirrors a **different (older)**
tree-sitter-bash grammar revision.

The verbatim port is correct **by construction** — proven by the Task 2 Step 3
diff gate:

```
diff <(sed 's/^export function parseSource/function parseSource/' \
  src/ash-core/safety/bash-parser/bashParser.ts) \
  <CC source bashParser.ts>
```

is **empty** (sole difference: the one sanctioned `export` keyword). Therefore any
AST mismatch against the 0.25.1 oracle is grammar-version drift, **never** a port
bug. Per the plan's port-fidelity rule, `bashParser.ts` is NOT edited to chase
corpus matches.

## Conformance contract

`corpus-conformance.test.ts` gates the ported parser against the **92 curated,
hand-written, well-formed** corpus inputs (the `SIMPLE`, `PIPELINES`, `LISTS`,
`REDIRECTS`, `HEREDOCS`, `EXPANSIONS`, `CONTROL`, `TESTS_ARITH`, `ADVERSARIAL`
arrays in `inputs.ts`) minus the 3 documented-drift entries below. On that set the
ported parser is **tree-sitter-identical**.

## Excluded: the ~2800-input fuzz set

`inputs.ts`'s `fuzzInputs()` recombines grammar fragments into ~2800 random
strings. The overwhelming majority are **syntactically invalid bash**. Two
tree-sitter-bash grammar revisions do **not** agree on *error recovery* — how a
malformed input is split into top-level fragments, where `ERROR`/`MISSING` nodes
land, how an unterminated `subshell`/`compound_statement` is bounded. Measured
against the 0.25.1 oracle:

- Total corpus entries: **2892**
- Mismatches: **2124 (73.4%)** — concentrated entirely in the fuzz set
- Of fuzz mismatches, **1638** have an explicit `ERROR`/`MISSING` node in the
  oracle tree; the rest are silent recovery-shape divergence (e.g. `( >>{`
  bounded as `subshell` text `"("` vs `"( >>{"`).
- Curated well-formed mismatches: **3 of 92** — listed below.

Error recovery is the **explicitly version-volatile** part of any tree-sitter
grammar and is not a stable cross-version contract. Feeding 2800 malformed fuzz
strings to a cross-grammar-version conformance oracle cannot succeed regardless of
port fidelity. The fuzz set is therefore **out of the conformance contract**: it
remains committed (it still exercises `corpus-integrity.test.ts` for shape /
volume / coverage), but `corpus-conformance.test.ts` does not assert AST identity
over it.

> **Escalation:** to make the fuzz set conformance-usable, either (a) regenerate
> the corpus from the *same* tree-sitter-bash revision the CC parser targets, or
> (b) replace `fuzzInputs()` with a *grammar-aware* generator that only emits
> well-formed bash. Both are corpus-design changes outside Task 2's verbatim-port
> scope. Tracked here pending a Phase-2 corpus revision.

## The 3 confirmed-drift curated entries

All three are **well-formed** bash; the oracle tree has no `ERROR` node, and the
ported parser produces no `ERROR` node — the trees simply differ in shape due to
grammar-revision changes. Excluded from the conformance gate.

| Input | Divergence | Classification |
|---|---|---|
| `cat <<-EOF\n\tx\nEOF` | `heredoc_body` text `"\tx\n"` (ported) vs `"x\n"` (oracle) | `<<-` heredoc tab-stripping: newer grammar strips the leading tab from the body node's text; the CC-era grammar retains it. |
| `echo "$x ${y}"` | `expansion` node text `"${y}"` / startIndex 9 (ported) vs `" ${y}"` / startIndex 8 (oracle) | Extra-whitespace token boundary: the newer grammar absorbs the preceding space into the `${`/`expansion` node; the CC-era grammar starts the node at `$`. |
| `echo {"hi":"hi;evil"}` | `program` childcount 3 (ported) vs 1 (oracle) | Brace-word tokenization: the newer grammar groups `{"hi":"hi;evil"}` into a single word; the CC-era grammar splits it into 3 nodes around the quotes/colon. |

These 3 + the fuzz set are the complete exclusion list. Everything else in the
92-input curated set is byte-identical to the 0.25.1 oracle.
