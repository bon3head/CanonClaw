# FABLE RAW REASONING TRACES — 2026-07-05 (session 82fe6869)

**Purpose:** decision residue not in FABLE-REASONING-CHAIN-PRESERVATION.md. Provisional chains,
overridden options, background context. Written for Opus handoff and future Fable sessions.
**Not a ledger artifact. No acceptance facts reference this file.**

---

## T1 — Why the four-part fix was rejected (not just "four is too many")

The candidate fourth part was filesystem ACLs (chmod 400 on `.facts*` paths, owned by a
dedicated facts-user). Rejected for three independent reasons, each sufficient alone:
1. The sanctioned scripts (`facts:stage/promote/demote`) run as the repo owner. ACLs that block
   Lane-2 agents equally block the sanctioned path. You cannot discriminate at the POSIX ACL
   level between "trusted script invoked by operator" and "Lane-2 executor write" — both are the
   same UID. A separate facts-service UID would fix this but is out of scope for W2.
2. D6 merge-time diff-guard + V2 evidence hashes provide downstream tamper DETECTION. The fix
   supplies upstream prevention (writeRefusal + permission block). Two layers. A third
   filesystem layer would be redundant with detection AND conflicting with the sanctioned path.
3. The principle: add the minimum number of parts such that each part closes a distinct gap
   the others don't. Part 1 (writeRefusal) = harness invariant. Part 2 (permission block)
   = executor constraint. Part 3 (checkpoint exclusion) = restore-vector closure. Each closes
   a gap the others leave open. Part 4 (ACLs) would close a gap already closed by parts 1+2
   plus detection. Redundant prevention is complexity without gap-coverage.

## T2 — The commitlint retry (why 120 chars, not arbitrary)

The commit header was 122 characters. Conventional Commits sets no hard limit (72 is advisory);
the project's commitlint config enforces 120 hard (`header-max-length`, verified empirically by
the rejection at `8e20cc4`'s first attempt). The fix: reword "crossing-map findings and
behavioral addendum to governor" to "crossing-map findings + governor addendum." Content
unchanged; pure formatting compliance. The retry consumed the planned reserve action — which is
exactly what the reserve existed for. Lesson: under budget, pre-count header length before
committing; a lint rejection costs a full action.

## T3 — What the governor file's CRLF warning means for Windows parity work

The warning (`CRLF will be replaced by LF`) means the governor file was created or edited
Windows-side at some point. On WSL, git normalized to LF at add time; the file is now LF-clean
in the index. Risk: if the Windows checkout runs without `core.autocrlf=input` (or a
`.gitattributes` text rule), the file reverts to CRLF on Windows checkout, adding noise to
future diffs. Correct fix: `opus-to-fable-behavioral-governor.md text eol=lf` in
`.gitattributes` (or a global `* text=auto` rule if none exists). NFR §6.3 territory; defer to
the Windows parity wave unless CRLF noise creates a hook false-positive (possible if any hook
reads the governor file, e.g., a future UserPromptSubmit re-injection).

## T4 — The "operator leans toward ratifying" framing and its effect on the decision surface

The bridge encoded: "operator leans toward ratifying all four as presented." This changed the
decision-surface structure: instead of building a balanced case per option, the task was to find
the single disqualifying fact that would REVERSE the lean, or confirm none exists. More
efficient — it front-loads the adversarial case rather than exploring the full option space.
Two of four decisions had a disqualifying-fact candidate: D1 (the confirmed crossing — which
STRENGTHENED the lean; the amendment folded it in, no reversal) and D2 (auto-restore abuse
potential — the 3/session cap was the resolution, not a reversal). D3 and D4 had none; they
ratified cleanly.
Lesson for Opus: when the operator provides a lean, the decision task is "find the reversal or
confirm absence." Do not produce balanced options analysis unless asked; it consumes tokens and
adds decision load the operator explicitly disclaimed.

## T5 — Why W1 is not delegatable to a key-reading agent (the deeper constraint)

Surface constraint: "keys must not enter agent context." Deeper constraint: the
`accs_n_keys_AI.txt` file is free-form text (not structured JSON/YAML). Parsing it agentically
means reading the entire file into the transcript. Even if the agent immediately discards the
values, the secrets have transited a transcript that may be: logged by a relay-class operator
(REDACTED — vendor names deliberately masked per standing protocol; the bridge text carried
names and they were kept out of this tracked file), cached by the gateway (New-API stores
completions in SQLite by default), or exposed via the verification layer (if fingerprint probes
run against a compromised relay, the probe+response pair is visible to the relay operator).
The key-isolation invariant is not about trusting Fable; it is about trusting the ENTIRE path
from input to output — relay, gateway, and every logging layer between. This constraint travels
with the free-API harness architecture: whenever a cheap relay is in the path, assume the relay
operator can read the transcript. Design accordingly.

## T6 — The C-03/W3 placement and what it implies for test authorship

C-03 resolved: the vote-diversity test travels to W3 with validateStage. Implied constraint:
whoever writes W3's test suite must author the C-03 test. If Opus scaffolds W3 tests without
C-03 awareness, the vote-diversity assertion goes missing and is discovered at W3 green phase —
costing a red→green→red cycle. The W3 session bridge must carry it explicitly: "write the C-03
vote-diversity test as part of the W3 red phase." (The staged fact `prd-w3-executor-loop`
already names the diversity assertion, which is the durable backstop if the bridge is lost.)

## T7 — The operator's "no verification under budget" decision and its honest status

At 89%, the operator rejected the contextlint + scoped-test call. Legitimate budget decision.
Honest status: the amended PRD (3c6bafb) has NOT been contextlint-verified; the six acceptance
facts reference PRD sections edited since the last clean lint run. NOT a ledger-integrity issue
— the cited sections exist. It IS a consistency risk: if contextlint checks cross-reference
integrity or heading structure, the amended PRD may fail. First action next session:
`bun run spec:contextlint` before any W1 work, then the scoped suites
(`bun test tests/scripts/ tests/tier5/hooks/` and `bun test tests/ash tests/ui`).

## T8 — Aggregator relay trust hierarchy implied by W5 architecture (forward encoding)

The free-pool isolation invariant (staged fact `prd-w5-aggregator-scope`) implies a runtime
routing rule NOT yet implemented: a request tagged as free-pool traffic must be blocked from
transiting the aggregator node even when the aggregator is "healthier" (lower latency, higher
availability) at request time. New-API's channel routing prefers the healthier channel by
default — the W5 implementation must add a tag-based routing constraint that OVERRIDES health
preference for free-pool traffic. W5 scope, but it reaches back into W4: the verifier must emit
a traffic tag the router can inspect, so the tag mechanism belongs in the W4 test scaffold.
CR-01 (SSE passthrough) is a prerequisite for a response-stream tag surviving the relay; if
CR-01 is NO, the tag must ride request metadata (headers) instead — a different implementation
path. Addendum for the CR-01 answer: "does a NO answer force request-header traffic tags?"

---

# SESSION e02514ae APPEND — 2026-07-06 (rotation arcs, 90% freeze)

## T9 — Why "account, not key" became the arc's load-bearing conclusion

The whole OpenRouter leverage question collapsed to one fact: `is_free_tier` is a USER
property in the official limits schema, and the FAQ phrase "50 free model API requests per
day total" scopes the quota to the account. Once that held, every downstream decision
followed mechanically: key-collection within an account is worthless for throughput; the
operator's "every unique key = separate account" confirmation converted the key list into
a quota-pool list (OpenRouter ×7 = 350/day); the $10-lifetime purchase became the cheapest
multiplier (20× per account); LiteLLM rotation's real job became RPM smoothing and
congestion dodging, not quota multiplication. I did not empirically verify account-scoping
(would burn ~50 requests to exhaustion) — verdict rests on official-doc field semantics +
perplexity-cited limits page. Marked 🔧 not ✅ deliberately.

## T10 — Why the second 401 wave did NOT falsify the gemini fix (stale-gateway trap)

Post-gemini-strip re-test showed 2/6 401s — pattern-identical to the pre-fix failure. The
wrong move was "fix incomplete, keep editing config." The §7 gate (evidence contradicts
fix → read the enforcer) forced socket forensics instead: `ss -ltnp` showed TWO litellm
pids, and the new boot's log said "running on :37629". Reconstruction: the teardown
compound `pkill -9 -f "fcc-server"; pkill -9 -f "litellm --config"` runs inside a zsh
wrapper whose own cmdline contains both patterns; the FIRST pkill matched the wrapper,
killed it, and the second pkill never executed. Old gateway survived on :4000 with the
gemini config; LiteLLM's new instance silently took a fallback port; FCC still pointed at
:4000. The fix was correct all along — the test harness was measuring the wrong server.
Encoded as memory signature #4: teardown by PID, verify port-owner PID before smoke.
General lesson: when a fix "fails" with the EXACT pre-fix signature, suspect the test
rig's target identity before the fix.

## T11 — Integration arbiter: why harvest-patterns beat merge-codebases

Three candidate rotation engines mapped (KAME, free-llm-gateway, openrouter-mcp) against
running LiteLLM. Rejected wholesale adoption of each for one decisive reason apiece:
free-llm-gateway is a parallel reinvention of LiteLLM's proxy role (adopting it = trading
a battle-tested dependency for a research repo doing the same job); KAME is the engine the
strategic pivot already demoted to commodity (readopting reverses ADR-scale direction for
mechanisms LiteLLM 80%-covers); openrouter-mcp is single-key by construction. But their
DIFFERENTIAL mechanisms are real: KAME's per-kind cooldown escalation (server/per-minute/
daily with separate ceilings + thaw-on-recovery) and multi-provider daily-marker detection
have no LiteLLM equivalent; free-llm-gateway's pre-flight TPM/TPD estimation and 2-min
penalty decay are finer than cooldown_time=60. These become LiteLLM custom-router-hook
candidates (code-gated). Stress data sealed the argument: 51/51 client success while the
gateway internally ate 6×429/24 cooldowns/30 fallbacks means the CURRENT machinery's
weakness was never selection logic — it was group DEPTH. Depth is a config problem.
Config-lane hardening (widen groups with live-verified sambanova/mistral/NIM on unrouted
keys) shipped same-session; pattern harvest deferred without loss.

## T12 — The zsh-echo JSON corruption: exoneration order matters

Streamed outputs "failed" jq parsing with control-character errors across multiple stress
phases. Three suspects in plausibility order: FCC SSE serializer emitting raw control
chars (would be a real spec violation), LiteLLM passthrough mangling, my shell pipeline.
Byte-level python parse of the RAW curl capture: 474/474 payloads valid — both servers
exonerated in one measurement. Culprit: zsh builtin `echo "$var"` interprets `\n`/`\t`
escape SEQUENCES inside the JSON text, converting escaped sequences into literal control
bytes before jq ever sees them. Every earlier "unparseable(ctrl-chars)" verdict this
session was this artifact — including ones I'd casually attributed to "reasoning models."
Lesson encoded: parse streams from files with python, never through `echo`-based shell
pipelines; and when a "corruption" appears only in the observation channel, measure at
the rawest layer before blaming the system under test.

## T13 — Open verification debt at freeze (do not lose)

(a) sambanova/mistral/NIM deployments REGISTERED (seen in /model/info, 14 deployments)
but not yet PROVEN to serve — all host-grep counts were 0 including openrouter.ai, which
definitely served, so the grep method is invalid at default log verbosity: INCONCLUSIVE,
not negative. Next: `--detailed_debug` boot or direct per-deployment gateway calls.
(b) The serve-probe returned group aliases as `.model` — LiteLLM masks deployment
identity at this log level; do not mistake alias echo for deployment proof.
(c) 16/16 hardened wave passed but ran while (a) was unproven — if new deployments turn
out miswired (env var typo class), waves still pass via old deployments and the widening
is silently inert. Verification is one boot + 3 calls.

## T14 — Debt T13 discharged (post-compact resume, same session id)

Method chosen: direct per-deployment gateway calls over `--detailed_debug` boot — a 200 +
content response to `model: "<exact litellm_params.model string>"` is self-certifying
(the gateway must route to THAT deployment to answer), whereas verbose-log grepping is
the same class of observation-channel inference that produced the T13(a) false-negative.
Results: all 3 new deployments HTTP 200 with real generation; `.model` echoed the exact
deployment string, killing the T13(b) alias-echo ambiguity by construction. T13(c)
resolved: the widening is live, not inert — and the post-hardening 16/16 FCC wave ran
with ZERO 429/fallback/cooldown events where the pre-hardening equivalent burned
6×429/24 cooldowns/30 fallbacks internally. Depth hypothesis (T11) confirmed by the
cleanest possible signal: same load, deeper groups, churn goes to zero. NIM's reply
began "We need to reply exactly..." — a reasoning-model preamble clipped at
max_tokens=10; noted so future probes don't misread visible chain-of-thought as
instruction-following failure. Keys never touched disk; teardown by PID per standing law.

---

# SESSION e02514ae APPEND — 2026-07-07 (master review + grounding pass)

## T15 — Documentation gaps found while grounding the Opus handoff (operator patch targets)

During the grounding pass I had to reach past the project docs to primary sources (`.venv` grep, live web fetch) in six places. Each is a doc gap the OPERATOR can close with a link or file so future agents cite a doc instead of re-deriving. Ordered by leverage.

**GAP-1 — M3+M4 brief tool commands are factually wrong (highest leverage).**
`docs/agent-docs/"M3 + M4 Documentation & Context Research Brief.md"` instructs `code-review-graph blast-radius <file>` and `graphify analyze <dir>`. Neither subcommand exists. Real verbs: `code-review-graph detect-changes` (read-only change impact) and `graphify query/affected/explain/path`. Every agent following that brief burns turns discovering the drift.
→ **Patch:** correct the two command blocks in the brief; append the real `code-review-graph --help` and `graphify --help` outputs (operator already has them) as a pinned appendix.
→ **STATUS: PATCHED 2026-07-07.** Created `docs/agent-docs/GRAPH-TOOLS-CLI-REFERENCE.md` (verified surface for both CLIs, incl. probed subcommands: crg `detect-changes/update/build/status/visualize/wiki/serve`, graphify `query/affected/explain/path/update/extract/tree`). Fixed all three fake-command blocks in the M3+M4 brief (`blast-radius`→`detect-changes`, `analyze`→`query`/`affected`, Step-2 verb), the `rotation-guard.py`→`rotation_guard.py` typo, and added Python-thin caveats. CLAUDE.md §9 + brief Step 0 point at the reference.

**GAP-2 — VERBATIM-ROTATION-REFERENCE.md pins only one line (`router.py:7684`).**
The grounding needed five more line-truths that are NOT in the reference: `router.py:7659-7708` (filter call site + `raise e` re-raise), `router.py:10983` (empty list → `async_raise_no_deployment_exception`), `router.py:10925-10933` (native all-cooldown bypass precedent), `exception_mapping_utils.py:173-189` (`_get_response_headers` 3-tier chain), `utils.py:1195-1197` (`GLOBAL_LOGGING_WORKER` enqueue), `custom_logger.py:254-262` (`async_filter_deployments` base signature).
→ **Patch:** extend `LITELLM-VERBATIM-ROTATION-REFERENCE.md` with these exact excerpts + GitHub source permalinks pinned to the installed litellm version, so Task 6 (Retry-After) and Task 8 (wiring) cite the doc, not `.venv`.

**GAP-3 — Two load-bearing hooks are absent from public LiteLLM docs.**
`async_filter_deployments` and Retry-After header parsing are source-real but not on `docs.litellm.ai` (verified by direct fetch of `/docs/proxy/call_hooks` and `/docs/routing`). Agents webfetching official docs will wrongly conclude they don't exist.
→ **Patch:** add a canonical-links file (or a section in the VERBATIM ref) with GitHub permalinks to `litellm/integrations/custom_logger.py`, `litellm/router.py`, `litellm/litellm_core_utils/exception_mapping_utils.py` at the pinned version tag — the authoritative source when the docs site is silent.

**GAP-4 — graphify graph is TS-centric; Python modules under-covered.**
`graphify query "rotation guard classify/filter"` surfaced only TS rotation-gateway docs; there is no `RotationGuard` node. `rotation_guard.py` is invisible to the semantic graph, so agents must source-read it.
→ **Patch:** run `graphify extract infra/litellm --mode deep` (with a backend) to enrich Python coverage, OR add one line to the graphify hook/CLAUDE.md note: "Python modules are graph-thin — source-read `infra/litellm/*.py` directly." Prevents a wasted query per session.

**GAP-5 — code-review-graph parses 0 functions from the Python edits.**
`detect-changes` reported `0 changed function(s)` for the `rotation_guard.py` diff — the Python functions aren't in the graph's node set (risk score 0.00 is therefore a floor, not a proof of zero blast radius for Python).
→ **Patch:** `code-review-graph build` (full re-parse) after confirming the Python tree-sitter grammar is enabled, or document that Python blast-radius is not currently computed — so agents don't over-trust a 0.00 on Python-only diffs.

**GAP-6 — FCC guide lacks canonical upstream doc URLs.**
`FCC-ROTATION-UTILIZATION-GUIDE.md` is operationally excellent but carries no links to the litellm docs it depends on (`/docs/proxy/call_hooks`, `/docs/routing`), so each grounding pass re-fetches them cold.
→ **Patch:** add a "Canonical upstream docs" footer to the FCC guide with those two URLs + the pinned litellm version.

**GAP-7 (design-spec consistency) — the fail-open behavior now has a test but may lack a spec row.**
The suite now includes a fail-open test (`8eae0c8`); confirm `docs/superpowers/specs/2026-07-06-rotation-guard-design.md` T1-T8 table names it explicitly. If not, the implemented contract has drifted ahead of the spec.
→ **Patch (Opus-lane, not operator):** add the fail-open row to the design spec so the behavior contract matches the suite before promoting `rotation-guard-behavior-contract`.

**Meta:** GAP-1/2/3 are pure documentation debt the operator closes with links/files (no code). GAP-4/5 are tooling-enrichment (one CLI run each). GAP-6 is a two-line footer. GAP-7 is a spec-code sync for Opus. Closing 1-3 alone removes every place this session had to leave the docs to find truth.

## T16 — Doc research for GAP-2/GAP-3 (research-only; operator patch inputs)

Grounded against the operator-supplied litellm doc dump (2026-07-07) + two direct fetches (`observability/custom_callback`, `routing`). No code/ref changes made — these are the exact links + facts to CLOSE the remaining gaps. **Installed litellm version for permalink pinning: 1.89.2**.

### GAP-3 is SMALLER than first stated — split it
- **Failure/success hooks ARE documented.** `docs.litellm.ai/docs/observability/custom_callback` gives the exact signatures the guard uses: `async def async_log_failure_event(self, kwargs, response_obj, start_time, end_time)` and `async_log_success_event(...)`. So the guard's classification hook (failure) and thaw hook (success, Task 7) are **doc-grounded, not doc-thin.** Update handoff §10: only ONE hook is doc-thin.
- **The filter hook is the only doc-absent piece — and there's a documented alternative.** `docs.litellm.ai/docs/routing` documents `CustomRoutingStrategyBase` (`set_custom_routing_strategy()` + `async_get_available_deployment()`) as the sanctioned custom-selection path, but that requires implementing the WHOLE selector. `async_filter_deployments` (the lightweight CustomLogger filter the guard uses) is NOT on the docs site — it is source-only (`custom_logger.py:254`, called `router.py:7684`). **Architectural note for Opus:** the guard deliberately chose the lighter undocumented filter hook over the documented-but-heavier full-strategy base; that is the one real version-stability risk, and `CustomRoutingStrategyBase` is the documented fallback path if the filter hook is ever removed.

### GAP-3 fail-open grounding is now DOC-CITED (was source-only)
- `docs.litellm.ai/docs/proxy/reliability` → **"Fallback to Specific Model ID": "If all models in a group are in cooldown (e.g. rate limited), LiteLLM will fallback to the model with the specific model ID. This skips any cooldown check for the fallback model."** This is the public doc confirmation of the native all-cooldown bypass I had cited only from `router.py:10925-10933`. The guard's fail-open (return all when all blocked) mirrors documented litellm behavior — cite this URL, not just source.
- Same page documents the **three fallback types** — `content_policy_fallbacks`, `context_window_fallbacks`, and `fallbacks` (RateLimitError + all else). Confirms the guard's daily/minute deployment-blocking is **orthogonal** to litellm's error-type group-fallbacks: guard prunes deployments within a group; litellm fallbacks across groups. Both layers compose.

### GAP-2 patch inputs (canonical links to add to LITELLM-VERBATIM-ROTATION-REFERENCE.md)
Pin these at the installed version tag (`v1.89.2`) on `github.com/BerriAI/litellm`:
- `litellm/integrations/custom_logger.py` — `async_filter_deployments` (L254), `async_log_failure_event`, `async_log_success_event` base sigs.
- `litellm/router.py` — filter call site `async_callback_filter_deployments` (~L7659-7708, re-raise), empty-pool → `async_raise_no_deployment_exception` (~L10983), all-cooldown bypass (~L10925-10933).
- `litellm/litellm_core_utils/exception_mapping_utils.py` — `_get_response_headers` 3-tier chain (L173-189) for Task 6 Retry-After.
- `litellm/utils.py` — `GLOBAL_LOGGING_WORKER` enqueue (L1195-1197) for the F4 waitForLog law.
- Doc URLs: `observability/custom_callback` (hooks), `routing` (CustomRoutingStrategyBase + cooldown), `proxy/reliability` (fallbacks + all-cooldown bypass).

### NEW opportunity found in the dump (GAP-8, Opus-lane config note — not a doc gap)
- `docs.litellm.ai/docs/proxy/custom_pricing` → **Zero-Cost Models**: setting BOTH `input_cost_per_token: 0` and `output_cost_per_token: 0` (explicitly) makes litellm **skip ALL budget checks** for that model. For the FREE pools this guarantees a free deployment is never budget-blocked. Candidate hardening for `litellm-config.yaml` model_info (Opus-lane, config change — deferred, not done here).
- `docs.litellm.ai/docs/proxy/model_discovery` → `check_provider_endpoint: true` lets `/v1/models` enumerate wildcard free models (relevant to `free-any = openrouter/openrouter/free`).

### T16-UPDATE (operator research injection 2026-07-07) — GAP-3 upgraded + a load-bearing risk

**`async_filter_deployments` is officially exemplified after all** (further downgrades GAP-3):
- litellm BLOG incident report `docs.litellm.ai/blog/responses-api-encrypted-content-incident` ships `class EncryptedContentAffinityCheck(CustomLogger)` with `async def async_filter_deployments(self, model, healthy_deployments, ...)` — **our exact contract**: return a filtered/pinned subset (`[deployment]`) to constrain routing, or return `healthy_deployments` unchanged to no-op. This is a first-party litellm example, not just `.venv`.
- GH issue `github.com/BerriAI/litellm/issues/18158` explicitly labels the hook **"undocumented"** and gives a general region-failover example that *removes* deployments from `healthy_deployments` — identical shape to our block-filter. So the hook is real + first-party-exemplified, officially acknowledged as undocumented → version-risk stands, but "hallucinated API" fear is dead.
- **Why our hook fires:** `async_filter_deployments` runs under the router's **pre-call-checks** machinery. The affinity example enables it via `router_settings: enable_pre_call_checks: true` (+ `optional_pre_call_checks: [encrypted_content_affinity]`, `deployment_affinity_ttl_seconds`). Our `litellm-config.yaml` already sets `enable_pre_call_checks: true` — that is the switch that makes the guard's filter hook live. Handoff §10 + Task 8 note: **do not remove `enable_pre_call_checks: true` or the filter hook goes silent.**

**⚠️ LOAD-BEARING RISK — `/v1/messages` may bypass proxy callbacks (verify before trusting the FCC path):**
- GH issues `#27518` + `#30469` report proxy `CustomLogger.async_pre_call_hook` is **BYPASSED on the Anthropic-compatible `/v1/messages` endpoint** while firing normally on `/v1/chat/completions`.
- **Impact on this arc:** all 8 live guard blocks this session were observed on `/v1/chat/completions` (the wave). The FCC smoke drove `/v1/messages` — and we did NOT confirm guard hooks fired during that leg. If `async_filter_deployments` / `async_log_failure_event` share the `/v1/messages` bypass, **the rotation guard is silently inert on the exact path FCC uses.** This is the single most important thing for Opus to test before declaring the FCC path guard-protected: run the guard-wired proxy, drive a daily-marker 429 through `/v1/messages`, and assert `action=block` appears in the log (same waitForLog pattern). If it doesn't fire, the guard only protects `/v1/chat/completions` traffic and FCC needs a different enforcement point.
- Scope note: the reported bypass is specifically `async_pre_call_hook` (a proxy hook); our guard uses `async_filter_deployments` (router pre-call check) + logging hooks. Whether those share the bypass is UNKNOWN — empirical test required, do not assume either way.

**Fail-open cite (nuance):** the "skip cooldown when pinned/all-cooldown" grounding rests on TWO first-party sources: the reliability page's "Fallback to Specific Model ID" (operator-pasted: all-in-cooldown → fallback to specific model id, skipping cooldown check) AND the incident blog's explicit "rate limit bypass when affinity pins to a single deployment." Both confirm litellm itself treats an all-blocked pool by relaxing, not starving — our fail-open mirrors documented behavior.

### T16 issue detail (three GitHub issues fetched 2026-07-07)

**`#18158` — `async_filter_deployments` undocumented (Open, no maintainer reply).** Documents the exact signature `async def async_filter_deployments(self, model: str, healthy_deployments: List, messages: Optional[List], request_kwargs: Optional[dict]=None, parent_otel_span: Optional[Any]=None) -> List[dict]` — **identical to our Task-4 Step-4 form** (our shipped guard uses `**_kwargs`, a compatible superset). Author quote: "extremely useful hook … for filtering deployments before routing, but it's completely undocumented"; use case "filter out deployments in disabled regions from the healthy deployments list before routing occurs" = **our block-filter, exactly.** Confirms: real, actively used in router code, no docs, no version guarantee → our version-stability flag is correct; our signature is right.

**`#27518` + `#30469` — `/v1/messages` callback bypass (both Open; PR #27609 proposed; reported on v1.83.10).** Scope is precise: the bypassed hook is **`async_pre_call_hook`** — a PROXY-layer hook. "The Anthropic adapter appears to short-circuit before reaching the pre-call hook chain" (`litellm/proxy/anthropic_endpoints/endpoints.py`). Works on `/v1/chat/completions`, silent on `/v1/messages`.

**Refined GAP-9 analysis (narrower than first framed):**
- The documented bypass is `async_pre_call_hook`, which **our guard does NOT use.** Our guard uses `async_filter_deployments` (router-layer, runs inside `async_callback_filter_deployments` during deployment selection) + `async_log_failure_event`/`async_log_success_event` (logging layer). Different code paths from the proxy pre-call chain that short-circuits.
- `/v1/messages` still MUST select a deployment (pick model+key), and selection goes through the router's `get_available_deployment` → so `async_filter_deployments` is **likely still fired** on `/v1/messages`. Not proven, but the mechanism differs from the reported bypass.
- Version caveat cuts our way: reports are **v1.83.10**; we run **v1.89.2** + PR #27609 was proposed → the Anthropic hook wiring may already be improved.
- **GAP-9 remains an empirical must-test, but downgraded from "likely silent hole" to "warning flag, probably fine":** on our v1.89.2 guard-wired proxy, drive a daily-marker 429 through `/v1/messages` and assert `action=block` + a later `async_filter_deployments` drop in the log. If it fires → FCC path is guard-protected, close GAP-9. If not → the guard only covers `/v1/chat/completions` and FCC needs enforcement elsewhere. Cheap test; do it before declaring the FCC leg guard-protected.

### T16 hook-taxonomy placement (operator doc-AI inventory 2026-07-07) — GAP-9 further de-risked

LiteLLM has FOUR distinct hook families. Placing our rotation guard exactly kills the ambiguity:

| Family | Examples | Our guard uses? |
|---|---|---|
| **Proxy call hooks** (CustomLogger, proxy pipeline) | `async_pre_call_hook`, `async_moderation_hook`, `async_post_call_{success,failure,streaming,streaming_iterator,response_headers}_hook` | **NO** |
| **Guardrail hooks** (CustomGuardrail) | `apply_guardrail`, pre/moderation/post_call variants, `during_call`/`pre_call`/`post_call` modes | **NO** |
| **Router pre-call checks** (Router, gated by `enable_pre_call_checks`) | `async_filter_deployments` (drop/pin candidates before selection) | **YES — the filter hook** |
| **Custom Callbacks / logging** (CustomLogger, via GLOBAL_LOGGING_WORKER) | `async_log_failure_event`, `async_log_success_event` | **YES — classify + thaw** |

So the guard lives in exactly two families: **router pre-call check** (`async_filter_deployments` = the drop decision) + **logging callback** (`async_log_failure_event` = commits block state; `async_log_success_event` = Task-7 thaw). It touches **none** of the proxy call hooks or guardrails.

**GAP-9 CONFIRMED-narrow:** the operator's doc-AI states plainly — "the bypass described in #30469 is not about `async_filter_deployments`; it's about `async_pre_call_hook` not firing on `/v1/messages`." Our guard does not use `async_pre_call_hook`. The one documented `/v1/messages` bug therefore **does not touch the guard's mechanism.** Residual risk is only the general "Anthropic adapter may wire fewer hooks" pattern — now unlikely, not probable.

**Sharpened GAP-9 test (name BOTH hooks):** on the v1.89.2 guard-wired proxy, drive a daily-marker 429 through `/v1/messages` and assert (a) `async_log_failure_event` fired → `action=block kind=daily` in the log (state committed), AND (b) a follow-up `/v1/messages` call to the same group shows the blocked deployment dropped (filter hook fired). Both must hold for the FCC path to be guard-protected. `enable_pre_call_checks: true` (config_settings — already set) is the switch that keeps the filter hook live; don't remove it.

**Status:** GAP-3 closed for practical purposes (guard's three hooks all first-party-grounded; placement unambiguous). GAP-2 link set ready (`v1.89.2` permalinks). GAP-9 downgraded to low-probability precautionary test (documented bypass provably misses our hook family), Opus-lane. All UNPATCHED per operator hold — research only.
