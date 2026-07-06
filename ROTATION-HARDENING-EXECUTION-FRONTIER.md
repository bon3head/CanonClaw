# ROTATION HARDENING — EXECUTION FRONTIER (2026-07-06, session e02514ae, 90% freeze)

**RESOLVED 2026-07-06 (post-compact resume): arc 100% COMPLETE.** §4 executed: direct
per-deployment calls proved sambanova/mistral/NIM all SERVE (HTTP 200 + content, exact
deployment `.model` echo); final FCC 16-wave 16/16 with 0×429/0 fallbacks/0 cooldowns;
teardown by PID, ports clean; 0 raw keys in logs. Evidence: ledger cluster SERVE-PROOF.
Remaining items are operator-lane only (§4 step 4). Historical freeze state below.

**CRITICAL RESUME FACT (historical):** cavecrew rotation-integration arc is 95% done. ONE verification
atom open: prove sambanova/mistral/NIM deployments actually SERVE traffic (registration
proven; serving unproven — log greps returned 0 for ALL hosts incl. openrouter, so grep
method is invalid at default log level, result INCONCLUSIVE not negative). Frozen next
action in §4.

## 1. What this arc did (evidence in ledger + commits)

- 3 cavecrew-investigator maps returned (KAME kame-api-engine, free-llm-gateway, FCC
  resilience surface) + openrouter-mcp map reused from earlier. Verdicts recorded in
  `2026-07-06-OPENROUTER-LEVERAGE-VALIDATION-LEDGER.md` + full text in this session's
  transcript. Headlines: KAME 6/7 mechanisms USEFUL (per-kind cooldown escalation, 60s
  windowing, thaw, daily-marker detection, anti-dogpile); free-llm-gateway = LiteLLM
  competitor, harvest per-key telemetry/pre-flight token checks/penalty decay; FCC has
  strong client-side resilience (sliding window 40/60s, exp backoff ×5, early+midstream
  stream recovery ×5), GAP = no per-provider circuit breaker (LiteLLM covers).
- **Arbiter decision (seqthinking thought #4):** keep layered FCC→LiteLLM core; harvest
  PATTERNS not codebases; KAME/free-llm-gateway do NOT replace LiteLLM. Code-level
  harvest (KAME cooldown kinds, penalty decay, openrouter-mcp scoring) = operator-gated
  next arc.
- **Stress results:** 51/51 client calls OK pre-hardening (1 heavy + 10 sequential heavy
  + 8 burst + 32 double-wave); gateway internally ate 6×429, 24 cooldowns, 30 fallbacks.
  Break point = thin groups, NOT machinery.
- **Hardening shipped (config, operator-authorized):** widened groups in
  `infra/litellm/litellm-config.yaml` with live-verified ids: free-coder +
  `sambanova/Meta-Llama-3.3-70B-Instruct` (SAMBANOVA_KEY_1), free-chat + sambanova
  (KEY_2) + `mistral/mistral-small-latest` (MISTRAL_KEY_1), free-util +
  `nvidia_nim/nvidia/nemotron-3-super-120b-a12b` (NIM_KEY_1). All 3 ids verified alive
  via direct curl (sambanova Llama-3.1-8B REJECTED — do not add). 14 deployments
  registered post-boot (/model/info). Re-stress 16-parallel: 16/16 OK.
- **Harness trap discovered:** zsh builtin `echo "$var"` interprets `\n`/`\t` escapes
  inside JSON → corrupts payloads → jq "control characters" errors. FCC exonerated
  (474/474 payloads valid byte-wise). Use `printf '%s'` or file+python parsing. ALL
  earlier "unparseable(ctrl-chars)" results were this artifact.

## 2. Pillar directives (rebuild persona on resume)

1. Cavecrew delegation: investigators for locate/map with Useful/Not-Useful context
   packages; Fable retains synthesis/decisions/config edits. Caveman wenyan active.
2. Hard invariants: no push; .facts via scripts only; TDD Guard on; no `git add -A`;
   keys NEVER in tracked files (inline env at boot only — .env still unwritten,
   gitignored slot ready); KAME `*.py` reference-only; FREE models only.
3. Environment traps (all memory-backed): quote `=`-separators; PYTHONPATH= prefix;
   teardown by PID never pkill -f self-matching patterns; verify port-owner PID before
   smoke; zsh echo corrupts JSON escapes (use printf/files).
4. §7: classify DEFECT/CONSTRAINT before acting; evidence contradicting a fix = stop
   and read sockets/logs (stale-gateway trap caught this way).
5. Operator context: every unique key = separate account; OpenRouter 7 accounts =
   350/day free; $10×account unlock authorized AFTER e2e confirm (now CONFIRMED —
   remind operator); keys live in session transcript + this frontier's boot commands
   are in shell history of transcript only.

## 3. State on disk

- Committed: `4a64df3` (gemini strip), `7172b93` (arc docs). UNCOMMITTED: hardening
  config edit (litellm-config.yaml — widened groups), ledger updates, this frontier,
  reasoning-trace append, caveman-init files (parked earlier), SESSION_RESUME_PRIMER.md
  (pre-existing drift).
- Ledger: `2026-07-06-OPENROUTER-LEVERAGE-VALIDATION-LEDGER.md` (atoms A1-A9 + E2E +
  gemini-fix clusters). Plan: `docs/agent-docs/2026-07-06-OPENROUTER-FIRST-LEVERAGE-PLAN.md`.
- Memory updated: `inference_rotation_not_wired` (e2e proven, 15/15 keys, per-account),
  `zsh_equals_expansion_bash_errors` (signature #4 pkill self-match).
- All services torn down, ports 4000/8082 free.

## 4. Frozen next actions (in order)

1. **Prove new deployments serve:** boot gateway with `--detailed_debug` (or
   `litellm_settings: set_verbose: true`) OR call each directly through gateway with
   exact deployment model name (`model: "sambanova/Meta-Llama-3.3-70B-Instruct"` via
   /v1/chat/completions) — 1 call per new provider, confirm 200 + content.
2. Re-run one 16-wave through FCC for final green, teardown by PID.
3. Commit hardening: `infra/litellm/litellm-config.yaml` + ledger + frontier +
   reasoning traces (explicit file list, evidence in message).
4. Report to operator: $10 gate condition met; ask commit authorization for
   caveman-init files; propose next arc (KAME-pattern harvest via LiteLLM custom
   router hooks — code-gated).

## 5. Resume protocol

1. Read this file fully. 2. Read ledger findings log. 3. Rebuild persona from §2.
4. Execute §4 step 1 — the frozen next action. Ask operator to re-supply keys
   (or wire .env) before any boot — keys are NOT on disk.
