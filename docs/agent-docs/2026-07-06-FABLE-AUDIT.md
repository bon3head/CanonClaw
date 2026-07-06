# Fable Pre-Implementation Audit — Rotation-Guard Arc (2026-07-06)

Arbiter synthesis over 3 read-only Fable investigators (A guard-micros, B harness/config,
C macro+facts-gates), each run to completion (A and B each produced two independent passes —
accidental re-dispatch that became free cross-validation), then a VERIFIER that re-ran every
REPRO command and independently re-derived the highest-stakes ✅ atoms. Dogfood of Fable
hallucination-abatement + TDD-analog rigor: every finding carries OBSERVED-vs-INFERRED
labels, a REPRO command, and a minimal fix. Findings files: `.superpowers/sdd/audit-{A,B,C,VERIFY}-findings.md`.

## 1. Executive verdict

**SHIP-WITH-EDITS.** Architecture is sound — macro fully validated (adapter genuinely
necessary, all four rejections re-derive from installed litellm 1.89.2 source with exact
line matches, no native knob redundant with the harvested KAME patterns). Plan/spec
structural coverage complete. But FIVE concrete edits must land in the plan BEFORE Task 1
dispatch: one CRITICAL (log level) that would silently fail every log-grep test, one
IMPORTANT correctness bug (Retry-After attribute) invisible to the current tests, one
test-ladder defect, one async-ordering flake class, and facts-gate tightening on 4 of 7
staged facts. Verifier: 23 findings checked, 21 VERIFIED, 0 OVERTURNED, 2 honestly ⬜
(barred — need the not-yet-built test suite), spot-checks 3/3 independently agree.

## 2. Findings table (severity-sorted, verifier-confirmed)

| ID | Alt | Sev | Atom | Verdict | Evidence | Failure scenario | Minimal fix |
|----|-----|-----|------|---------|----------|------------------|-------------|
| F1 | micro | CRITICAL | verbose_proxy_logger INFO suppressed by default | ❌→fix | `_logging.py` never `.setLevel`; effective WARNING; `isEnabledFor(INFO)==False` live | Every `action=block/thaw` INFO line dropped → T1-T5,T8 log-grep asserts fail though blocking works | Add `LITELLM_LOG: "INFO"` to `startProxy` spawn env in proxy-harness.ts (plan Task 2) |
| F2 | micro | IMPORTANT | Retry-After read from wrong attribute | 🔧→fix | `RateLimitError` sets `.response.headers` not `.headers`; router uses 3-tier `_get_response_headers` (`exception_mapping_utils.py:173-189`, also `router.py:7101`) | "trust provider Retry-After on first strike" (spec/B4) never fires; prod `base_s:20` overshoots real 1s Retry-After 20× | Guard `_retry_after_seconds` uses 3-tier: `.headers` → `.response.headers` → `.litellm_response_headers` (C's fix; A's 2-tier incomplete — VERIFIER call) |
| F3 | micro | IMPORTANT | daily ladder hardcodes `20.0` base, ignores `floor_s` | ❌→fix | `_deadline()` daily branch `max(floor_s, 20*2^(n-1))`; TEST_POLICY floor_s=5 → first strike blocks 20s not 5s | T-tests' `thawAll()` 5.5s sleep insufficient; masked now by fail-open on solo groups → future mystery flake | Test policy `daily.cap_s: 5` (or promote `20.0` to policy field `daily.base_s`) — align spec §4 formula + policy schema |
| F4 | micro | IMPORTANT | hooks run on decoupled bg queue, not inline | 🔧 | `GLOBAL_LOGGING_WORKER.ensure_initialized_and_enqueue` (`utils.py:1197`) | Guard state mutation NOT ordered vs next test call; no sleep fixes an async race | Apply T8's poll-with-timeout pattern to T1/T4 (and any state-then-immediately-assert test) pre-emptively |
| F5 | macro | IMPORTANT | 4/7 staged facts pass while label false | ❌→fix | C M-A4 + VERIFIER built exploit stubs for facts #3,#4,#6,#7, all passed falsely | grep-based facts green on commented/misconfigured lines; #6 `callbacks` typo-exploitable | Replace 4 commands with tightened versions (§4 below); re-stage via facts:demote+stage or facts:edit |
| F6 | micro | MINOR | T2 immediate "still frozen" check has no timing buffer | 🔧 | B M-I4: only assert where added latency works against it | Under WSL2 load T2 could see mock-a re-selected before block observed | small explicit buffer or hit-count-delta assert instead of wall-clock |
| — | micro | ⬜ | streaming dispatch path (T8) + stress-flake | barred | needs `bun test` on unbuilt files | — | implementer runs the given repro when suite exists |

## 3. What was VALIDATED (upgrades — repo claims now source-confirmed)

- **M-A1/M-A3 ✅:** no litellm 1.89.2 native knob expresses per-kind cooldown DURATION or
  daily-marker awareness. The adapter's core (duration ladders + marker classification) is
  genuinely necessary — not reinventing native capability.
- **M-A2 ✅ (all 4 rejections re-derived):** provider_budget_routing USD+Redis; custom_routing_strategy
  replaces get_available_deployment (`router.py:~11847`); background_health_checks makes real
  upstream calls; Redis single-proc YAGNI. Exact line matches.
- **M-I3a ✅:** shared `model_info.id` across groups TOLERATED — cooldown state + id→index
  map both key on bare id string. Deliberate design works.
- **M-I3c ✅:** `allowed_fails:100` + `cooldown_time:1` provably routes all T1-T8 into inert
  legacy cooldown branch; native cooldown neutralized so guard controls behavior. ~9 max
  fails vs 100 budget — structural headroom, not luck.
- **M-I5 residue CLOSED:** `num_retries:0` + router `max_retries` setdefault (`router.py:618`)
  eliminates retry-driven extra upstream calls → no mock phase-eating. (Boot-traffic sub-atom
  pre-closed earlier: `model_list` handler `proxy_server.py:8198` is config-derived, 0 upstream.)
- **M-I2 ✅:** concurrency safe — no `await` in locked critical sections; `_deadline`/`_retry_after_seconds`
  pure sync; unlocked filter read non-racy under single asyncio loop; `asyncio.Lock()` module-level safe on 3.12.
- **M-I6 ✅:** plan hygiene clean — commit headers ≤120, explicit `git add` lists, callbacks
  wire (Task 8) after guard file exists, Interfaces blocks consistent.
- `openrouter/openrouter/free` double-prefix resolution confirmed via TWO independent code
  paths (`get_llm_provider_logic.py:224-228` + one more). litellm proxy config key is plural `callbacks:` (`proxy_server.py:4066`).
- Ledger B4 (failure kwargs carry exception for marker detection) → ✅ CONFIRMED via source
  (but the EXTRACTION path was buggy — F2).

## 4. Required plan EDITS before Task 1 (apply in order)

1. **F1** — proxy-harness.ts Task 2 `startProxy` env: add `LITELLM_LOG: "INFO"`.
2. **F2** — Task 4 `rotation_guard.py` `_retry_after_seconds`: 3-tier header read
   (`.headers` → `.response.headers` → `.litellm_response_headers`); mirror spec §4.
3. **F3** — Task 2 `TEST_POLICY.ladders.daily.cap_s: 5`; align spec §4 daily formula wording
   (floor_s dominates only above the 20·2^(n-1) escalation; document the base explicitly).
4. **F4** — Tasks 5,7 (T1,T4): use poll-with-timeout (T8 pattern), not bare post-state assert.
5. **F6** — Task 6 (T2): hit-count-delta assert or explicit buffer.
6. **F5** — re-stage 4 facts with tightened commands (sanctioned script only):
   - #3 native-policies: `PYTHONPATH= .venv/bin/python3 -c "import yaml; rs=yaml.safe_load(open('infra/litellm/litellm-config.yaml'))['router_settings']; assert rs['allowed_fails_policy']['RateLimitErrorAllowedFails']==2; assert rs['retry_policy']['RateLimitErrorRetries']==2"`
   - #4 policy-and-adapter: `test -s infra/litellm/rotation_guard.py && grep -q 'class RotationGuard' infra/litellm/rotation_guard.py && grep -q 'guard_instance' infra/litellm/rotation_guard.py && grep -qE 'daily:|minute:|server:' infra/litellm/rotation-policy.yaml`
   - #6 production-wired: `grep -qE '^\s*callbacks:\s*rotation_guard\.guard_instance\s*$' infra/litellm/litellm-config.yaml`
   - #7 preimpl-audit: `grep -qE 'AUDIT: (PASS|COMPLETE|SHIP)' docs/agent-docs/2026-07-06-FABLE-AUDIT.md`

## 5. Residual (⬜ — implementer closes when suite exists)

- T8 streaming failure dispatch reaches router failure callback: run
  `bun test tests/tier5/rotation/rotation-guard.e2e.test.ts -t T8` once built (B gave repro).
- Stress-flake margins on loaded WSL2: observe first real suite run; widen buffers if any red.

## 6. Dogfood assessment (genuine-capability extraction)

Cross-validation held: the Retry-After defect (F2) surfaced INDEPENDENTLY in A and C; the
daily-ladder defect (F3) in two separate B passes via different routes; ZERO worker
contradictions; verifier OVERTURNED nothing but CAUGHT a real inter-worker fix divergence
(A's incomplete 2-tier vs C's correct 3-tier) — precisely the false-confirm class the
verifier exists for. No hallucinated citations found: every REPRO re-ran to identical
output. Granularity enforced: 3 of 5 shippable defects were invisible to the plan's own
tests (F1 silent-drop, F2 timing-coincidence, F3 fail-open-masked) — exactly the defects a
human plan review misses and an implementer would burn cycles on.

AUDIT: SHIP-WITH-EDITS — 14 ✅, 5 🔧, 4 ❌ (critical=1 important=4 minor=1 upgraded=11 unresolved=2)
