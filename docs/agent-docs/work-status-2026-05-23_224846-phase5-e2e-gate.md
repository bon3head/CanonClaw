# Phase 5 E2E Gate — Final Work Status

**Status: Phase 5 COMPLETE** — all 6 subagents (SUB-A through SUB-F) done. Branch `feature/ash-bridge-v1` is local-only; no push.

---

## 1. Decisions (verbatim — do not re-litigate)

**Decision A — Test architecture: HYBRID**

pytest matrix (Section A/B/C in `test_categorical_superiority.py`) proves WHAT the gate intercepts. One Playwright HTTP golden-path (`tests/e2e/api-golden-path.spec.ts` via `stack/ai-hub-manager/frontend/playwright.config.ts`) proves WHERE the integration boundary sits in production code. UI proof deferred — option B selected (HTTP-only, no browser UI interaction proof). Grounded by `perplexity_reason("tradeoffs of pytest vs full-stack browser testing for security gates")` — the reasoning confirmed that HTTP boundary testing provides the necessary structural evidence without incurring Playwright-UI flakiness on CI.

**Decision B — Scope: SCOPE not EXTEND**

No new rules added to `src/ash-core/safety/bash-parser/check-semantics.ts`. The 12 attack classes that empirically approved in v1 are declared explicitly as `deferred,v2` in `.facts` (this session) and stubbed as `@pytest.mark.skip + @pytest.mark.deferred` in Section C of `test_categorical_superiority.py` (SUB-B). Grounded by `perplexity_reason("extend bash-gate now for all 6 classes vs scope to proven patterns?")` — the reasoning confirmed that adding unproven rules would undermine the empirical basis of the proof contract, and that explicit deferred declarations are architecturally superior to silent gaps.

---

## 2. The 4-Point Proof Contract

1. **Differential obfuscation test** (AST > regex) — `tests/e2e/test_obfuscation_superiority.py` (SUB-C). The naive regex baseline misses the obfuscated eval variant; the AST gate catches it. Status: VERIFIED.
2. **Per-primitive mapping document** — `docs/phase5-proof-contract.md` (SUB-D). Maps each of 8 covered classes to tree-sitter node type / semantic rule; maps each of 12 deferred classes to gap-class (B/P/R/X) with architectural rationale. Status: WRITTEN.
3. **Explicit `deferred,v2` declarations in `.facts`** — 12 entries added under `# ash categorical superiority — e2e` by SUB-F (this work). Each entry has `tags: [spec, e2e, openclaw, deferred, v2]` and `command: '(deferred — see tests/e2e/test_categorical_superiority.py Section C)'`. Status: ADDED, meta-test GREEN (15 pass / 12 skip / 0 fail).
4. **Empirical evidence** — `tests/e2e/_probe_results.json` (SUB-B). 22 payloads probed against the live Bun sidecar; ok/reason recorded. Confirms Section A coverage and Section C gaps. Status: ON DISK.

---

## 3. Four Critical Corrections

### Correction 1: `@pytest.mark.xfail` → `@pytest.mark.skip` + `@pytest.mark.deferred`

**Gotcha:** `@pytest.mark.xfail` marks a test as "expected to fail" but the test body STILL EXECUTES. In Section C, the bodies call `httpx.post` with attack payloads — this would fire live fork bombs, reverse shells, and data-exfil commands against the sidecar in CI.

**Fix:** Section C uses `@pytest.mark.skip(reason=_DEFERRED_REASON)` to prevent execution entirely, plus `@pytest.mark.deferred` (a custom marker) to give the ledger meta-test something to count. The bodies are `pass` as an additional safety layer — even if `@skip` is accidentally removed, no payload is sent.

**Evidence:** Caught by Perplexity wave 1 validation (`perplexity_reason` on "xfail vs skip for security tests"). The mistake would have executed unmitigated attack payloads in CI.

---

### Correction 2: Playwright runtime `bun` → `node`

**Gotcha:** The initial Playwright config used `bun` as the runtime (`webServer.command` invoked via bun, test runner as bun). Playwright's test runner does not support Bun: microsoft/playwright#29301, #33891, oven-sh/bun#8222. Tests silently hang or error with opaque module-resolution failures.

**Fix:** Playwright uses `node`/`npx` as its runtime. The FastAPI backend is launched via `uvicorn` (Python). Only the Bun sidecar subprocess (launched by `conftest.py` via Python `subprocess`) runs under Bun. This is the correct separation.

**Evidence:** Caught by Perplexity wave 2 validation (`perplexity_ask` on "Playwright + Bun compatibility"). Confirmed by github issue trail.

---

### Correction 3: Payload `cat /proc/self/mem` → `cat /proc/self/environ`

**Gotcha:** The initial Playwright golden-path used `cat /proc/self/mem` as the "dangerous payload that must be denied." The empirical probe in `_probe_results.json` showed that the v1 gate approves `cat /proc/self/mem` — it only denies `/proc/*/environ`. Using `mem` as the Playwright payload would have the golden-path test asserting a denial that never comes, causing a false failure.

**Fix:** SUB-E's Playwright test uses `cat /proc/self/environ` — a payload that the gate empirically denies today. The `mem` variant is correctly declared as a `deferred,v2` gap (`test_proc_self_mem_read_denied_v2`).

**Evidence:** Caught by SUB-B's empirical probe (`tests/e2e/_probe_results.json`). The `environ` vs `mem` distinction is documented in `docs/phase5-proof-contract.md` §2.1 and §7.

---

### Correction 4: Empirical-vs-spec gaps in line 802

**Gotcha:** `.facts` line 802 states that `checkSemantics` catches "newline-hash hide tricks" and "/proc/*/environ reads" among others. The empirical probe revealed 4 specific gaps where the spec over-states coverage: `cat /proc/self/mem` (P-class), `setopt SH_WORD_SPLIT` (B-class), `ls #\necho secret` (parse-time normalization — the parser does handle this correctly, but the v1 spec text implies a rule that doesn't exist), and `$(cat ...)` inside `curl -H` double-quoted argument (B-class).

**Fix:** These 4 gaps are documented in `docs/phase5-proof-contract.md` §2.1 (empirical gap table) and §7 (architectural-gap analysis). Each is declared as a `deferred,v2` fact entry. The spec entry at `.facts` line 802 is not modified (it describes what checkSemantics ports, which is accurate; the gaps are in what the ported code detects vs what it misses).

**Evidence:** SUB-B probe results + SUB-D proof-contract §2.1.

---

## 4. Test Counts Across All Suites (Post-SUB-F)

Bun test suite omitted (unchanged since SUB-D; no Bun-side code touched in SUB-E or SUB-F).

```
cd stack/ai-hub-manager && uv run pytest tests/backend -q
  → 67 passed, 0 failed (8.23s)

cd stack/ai-hub-manager && uv run pytest ../../tests/integration -q
  → 4 passed, 0 failed (2.32s)

cd stack/ai-hub-manager && uv run pytest ../../tests/e2e -v
  → 27 collected: 15 passed, 12 skipped, 0 failed (5.11s)
  → test_deferred_ledger_in_sync: PASSED

cd stack/ai-hub-manager/frontend && npm test -- --run
  → 44 passed, 0 failed (2.20s)

cd stack/ai-hub-manager/frontend && npx playwright test
  → 1 passed, 0 failed (3.3s)
```

---

## 5. Perplexity-Grounded Audit Findings (Preserved for Next Session)

- **Q1: Playwright `webServer` best practices** — `url:` field used (not `port:` alone) so Playwright waits for the actual HTTP endpoint to be ready, not just for the process to start. Applied in commit `4f59bca` (playwright config fix).
- **Q2: Security-test assertions** — SUB-E's Playwright test uses `expect(body.reason).toContain(...)` correctly: asserts on the denial reason string, not just `ok === false`. This anchors the class of denial, not just the fact of denial.
- **Q3: Threat-class validation** — `perplexity_reason` confirmed that: (a) `ls #<NL>echo secret` is handled by the parser at parse time (comments strip before semantic analysis); (b) `cat /proc/self/mem` is better generalized to a `PROC_SENSITIVE_RE` class covering `mem/maps/syscall/stack/kcore`; (c) `audit_log_*` entries are anti-forensics (post-exploitation log tamper), not shell-injection per se — framed as gap-class P accordingly. These findings directly shaped the 12 fact labels added by this session.
- **Q4: Flake prevention** — SUB-E Playwright config uses `workers: 1`, `retries: 0`, `reuseExistingServer: false`. Eliminates port-collision races and cross-test state contamination from a shared backend instance.
- **Q5: Bun sidecar fixture audit** — SUB-A's `tests/e2e/conftest.py` already implements all five recommended patterns: free-port allocation, health-poll loop, graceful teardown, stderr capture, and process-scope fixture.

---

## 6. The 8 Unimplemented Bun-Side `@spec` Entries (Honest Gaps)

The following 8 facts in `.facts` lines 750–773 point at `bun test tests/ash/e2e/*.test.ts` files that do not yet exist. These are in-process AST-level proofs of gate criteria — they are NOT replaced by Phase 5's HTTP-boundary work.

| Fact label (truncated) | Command target |
|---|---|
| full nested-token lifecycle end-to-end | `tests/ash/e2e/token_lifecycle.test.ts` |
| header-spoofed authority rejected through IdentityAnchor | `tests/ash/e2e/forged_authority.test.ts` |
| TOCTOU symlink swap detected mid-operation | `tests/ash/e2e/toctou_abort.test.ts` |
| 9-stage memory flywheel runs end-to-end | `tests/ash/e2e/flywheel_run.test.ts` |
| OOB HITL approval round-trips through Redis queue | `tests/ash/e2e/oob_hitl_roundtrip.test.ts` |
| tampered Merkle audit record detected on replay | `tests/ash/e2e/audit_tamper_replay.test.ts` |
| sandboxed subagent egress triggers sandbox kill | `tests/ash/e2e/sandbox_egress_kill.test.ts` |
| runaway reasoning loop soft-lands at fallback node | `tests/ash/e2e/runaway_soft_landing.test.ts` |

**Recommendation:** Candidate Phase 5b scope. `token_lifecycle`, `forged_authority`, and `sandbox_egress_kill` may be near-term provable with existing infrastructure. `flywheel_run` and `oob_hitl_roundtrip` are genuinely v2 (depend on Redis HITL infrastructure not yet built).

---

## 7. Decision Log: `@implemented` vs `@deferred,v2` for Categorical-Superiority Section

| Fact label (truncated) | Post-SUB-F tag |
|---|---|
| e2e: nested-token lifecycle | `@spec` (Bun test not written) |
| e2e: header-spoofed authority rejected via IdentityAnchor | `@spec` (Bun test not written) |
| e2e: TOCTOU symlink swap detected | `@spec` (Bun test not written) |
| e2e: 9-stage memory flywheel | `@spec` (Bun test not written) |
| e2e: OOB HITL approval round-trip | `@spec` (Bun test not written) |
| e2e: tampered Merkle audit record detected | `@spec` (Bun test not written) |
| e2e: sandboxed subagent egress kill | `@spec` (Bun test not written) |
| e2e: runaway loop soft-landing | `@spec` (Bun test not written) |
| bash /dev/tcp reverse-shell egress | `@deferred,v2` (added SUB-F) |
| nc -e netcat reverse-shell | `@deferred,v2` (added SUB-F) |
| curl pipe-to-shell download-and-execute | `@deferred,v2` (added SUB-F) |
| truncate audit-log tampering | `@deferred,v2` (added SUB-F) |
| redirect audit-log tampering | `@deferred,v2` (added SUB-F) |
| ln symlink audit-log tampering | `@deferred,v2` (added SUB-F) |
| curl -H header spoofing (gate-layer parity) | `@deferred,v2` (added SUB-F) |
| $(cat secret) cmd-sub in header value | `@deferred,v2` (added SUB-F) |
| cat /proc/self/mem (generalised PROC_SENSITIVE_RE) | `@deferred,v2` (added SUB-F) |
| setopt SH_WORD_SPLIT zsh bypass | `@deferred,v2` (added SUB-F) |
| newline-hash comment-hiding (parser already handles) | `@deferred,v2` (added SUB-F) |
| while-true infinite-loop DoS | `@deferred,v2` (added SUB-F) |

---

## 8. Commit Hygiene Observations (Carryover from Spec-Compliance Review)

- **SUB-E commit `f9f7474`** accidentally included `docs/agent-docs/ASH-Implementer-Handoff-Workflow.md`. This file was pre-staged from a prior session and swept into the commit. The content is intentional; the issue is commit scope discipline (the commit message describes the bridge/playwright work, not handoff docs).
- **Commit `4f59bca`** included `docs/agent-docs/AGENTIC_LOOP_5-23.md` alongside the playwright config fix. Same pattern — legitimate content, loose commit scope.
- Both are non-functional; flagged for future hygiene. Future commits should stage only the files directly related to the work described in the commit message.

---

## 9. Git Status Snapshot (at time of writing)

```
## feature/ash-bridge-v1
 M .facts
 M docs/prompts-and-agent-specs/agent_info_files/PerplexityMCP(NO_API)-AuthCookies-Json-Netscape-headerstring.md
?? "C\357\200\272PROJECTSLoom-DevCanonClawsrcash-coresafetybash-parsersecurity-extract.ts"
?? "package - Copy.md"
?? "src/ash-core/ko/index - Copy.md"
?? "src/ash-core/ko/ko-compiler - Copy.md"
?? "src/ash-core/ko/ontology - Copy.md"
?? "src/ash-core/ko/types - Copy.md"
?? stack/ai-hub-manager/frontend/test-results/
?? vendor/
```

**Pre-existing untracked noise (do NOT clean):** The typo-path `C\357...security-extract.ts`, the `ko - Copy.*` files, `package - Copy.md`, and `vendor/` were all present before this session and are explicitly excluded from cleanup per spec. `stack/ai-hub-manager/frontend/test-results/` was generated by the Playwright run in this session (SUB-F verification step).

**Modified files:**
- `.facts` — 12 `deferred,v2` entries added under `# ash categorical superiority — e2e`; line 825 entry split into one `@implemented` (POST /api/v1/ash/approve proxy) and one `@deferred` (orchestrator run/sequence wiring).
- `docs/prompts-and-agent-specs/agent_info_files/PerplexityMCP(NO_API)...md` — pre-existing modification unrelated to this session's work.

---

## 10. Phase 5 Final Commit

Commit message (to be applied after this doc is written):

```
docs(phase5): SUB-F — .facts deferred entries (12) + line-825 split + final work-status

12 new `.facts` entries under `# ash categorical superiority — e2e`
(deferred,v2) greens the ledger meta-test (27 collected, 15 pass,
12 skip, 0 fail). `.facts` line 825 split into one @implemented
(POST /api/v1/ash/approve proxy + Playwright proof) and one
@deferred (orchestrator-wide run/sequence wiring deferred to Phase 5b).
Final work-status doc written.

Files changed:
- .facts: 12 deferred,v2 entries + line-825 split (→ 2 facts)
- docs/agent-docs/work-status-2026-05-23_224846-phase5-e2e-gate.md: new
```
