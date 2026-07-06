# Codex 5.5 xhigh — One-Shot Audit Prompt (rotation-guard arc)

Status: FIRST SHOT LOST to Codex-side rate limit mid-read (it was tracing /v1/models in
proxy_server.py). Prompt preserved verbatim below — re-fire when Codex quota returns.

## Pre-closed atom (do not re-spend Codex tokens on this)

M-I5 sub-atom (boot/readiness traffic eating mock fault phases): **✅ CLOSED locally.**
Evidence: `model_list` handler at `.venv/.../litellm/proxy/proxy_server.py:8198` builds
its response from router config — grep of handler body for acompletion/http/request = 0
upstream calls; AND every dummy-key boot this session served /v1/models 200 (dummy keys
would fail any upstream call). Readiness polls + boot are upstream-silent; only real
completions hit the mock. Remaining M-I5 residue for Codex: mid-suite unexpected
completion traffic only (e.g. retries beyond the num_retries:0 assumption).

## The prompt (verbatim)

ROLE: Independent auditor (GPT Codex 5.5, xhigh reasoning). Repo: CanonClaw at
/home/justin/projects/CanonClaw, branch feature/tier5-agent-integration, HEAD ~d8bf3f8.
One-shot, read-only audit. You get no follow-up questions — resolve ambiguity by reading
more source, never by assuming.

HARD INVARIANTS (violating any invalidates the audit):
- READ-ONLY on the entire repo, with ONE exception: write your findings to
  docs/agent-docs/2026-07-06-CODEX-XHIGH-AUDIT.md (create it; touch nothing else).
- NEVER run `git push`, `git add`, `git commit`, or any state-mutating git command.
- The facts ledger files (`.facts`, `.facts.staging`) are Read-only for you; never run
  a bare `facts check`.
- `docs/claw-research/kame-api-engine/**` and all `api_rotation_by_kame/**` are
  reference-only: Read allowed, judgment allowed, modification forbidden.
- No secrets exist on disk; if you find ANY string resembling a live API key in a
  tracked file, that is a CRITICAL finding — report the path, do not print the value.

MISSION: Audit the rotation-guard arc (spec + plan + evidence chain) at BOTH altitudes
before implementation begins, in the repo's grounded-architecture-validation style:
every claim you judge becomes a falsifiable atom with a cited verdict — ✅ (confirmed
against primary source), 🔧 (plausible, needs a named test), ❌ (refuted, with the
refuting evidence), ⬜ (unverifiable in this environment, say why). Evidence-strength
order is law: (1) installed dependency source at
.venv/lib/python3.12/site-packages/litellm/ — version-pin 1.89.2, this outranks ALL
docs and ALL claims in repo markdown; (2) repo code/config as it exists; (3) repo
documents; (4) your general knowledge (lowest — flag when you must fall back to it).

READ ORDER (do not skip; do not bulk-read git history — ~226 unpushed commits, use the
docs instead):
1. ROTATION-GUARD-SDD-EXECUTION-FRONTIER.md        — resume state, what exists, what's next
2. docs/superpowers/plans/2026-07-06-rotation-guard-impl.md   — THE artifact under audit
3. docs/superpowers/specs/2026-07-06-rotation-guard-design.md — spec v2 the plan implements
4. docs/agent-docs/LITELLM-VERBATIM-ROTATION-REFERENCE.md     — claimed verbatim evidence
5. 2026-07-06-ROTATION-GUARD-VALIDATION-LEDGER.md             — atoms B1-B13, council M1-M8
6. infra/litellm/litellm-config.yaml                          — shipped production config
7. docs/agent-docs/FCC-ROTATION-UTILIZATION-GUIDE.md          — operational claims to spot-check
8. The staged facts ledger (Read only)                        — six staged rotation-guard facts

MACRO AUDIT (architecture altitude — why it's shaped this way, what it protects):
M-A1  Layering: FCC client resilience atop LiteLLM rotation, "harvest patterns not
      codebases." Is any harvested KAME behavior actually REDUNDANT with native litellm
      1.89.2 the ledger missed? Verify against router source, not docs.
M-A2  Rejections: provider_budget_routing (rejected: USD+Redis), custom_routing_strategy,
      background_health_checks, Redis state. Re-derive each verdict from installed source.
      Overturn any rejection that's wrong — with file:line proof.
M-A3  Native-first split (D1 vs D2): could retry_policy/allowed_fails_policy/
      per-deployment cooldown_time/anything else in 1.89.2 express per-kind cooldown
      DURATION or daily-marker awareness, making parts of the custom adapter unnecessary?
M-A4  Facts alignment: do the six staged fact commands actually gate what their labels
      claim? Any fact that could pass while its claim is false is a finding.
M-A5  Plan-spec coverage: any spec requirement (esp. T1-T8 table, fail-open, observability
      line formats) with no implementing plan step, or plan step contradicting spec.

MICRO AUDIT (file:line altitude — the plan's code is complete; audit it as if reviewing
a PR that will be transcribed verbatim by cheap implementer agents):
M-I1  rotation_guard.py (plan Task 4): verify EVERY litellm touchpoint against installed
      source — CustomLogger import path, hook signatures (async_filter_deployments
      param order/defaults vs custom_logger.py:254), kwargs shapes in failure/success
      events (does kwargs["litellm_params"]["model_info"]["id"] exist on BOTH paths?
      trace router.py + litellm_core_utils logging construction), exception .headers
      attribute reality for Retry-After extraction, verbose_proxy_logger INFO visibility
      at default proxy log level (T-asserts grep the log — if INFO isn't emitted by
      default, every log-based test silently can't pass: check _logging.py defaults).
M-I2  Concurrency: asyncio.Lock held across _deadline computation — any await inside?
      Any race between filter (no lock) and failure hook (lock)? Is dict read without
      lock in filter actually safe under asyncio single-loop?
M-I3  proxy-harness.ts: duplicate model_info.id across groups (mock-a-id in solo-a AND
      duo) — does 1.89.2 router tolerate or dedupe/reject? Find the id-handling code.
      writeTestPolicy writes JSON-as-YAML — valid? cooldown_time:1 + allowed_fails:100
      in test config: does NATIVE cooldown interfere with guard-behavior asserts anyway?
M-I4  Test determinism: T1-T8 timing margins vs fast ladders (0.5s/1s/2s/5s) on a loaded
      WSL2 box; num_retries:0 assumption vs any litellm internal retry defaults; which
      tests can flake and what margin fixes them.
M-I5  mock-upstream.ts: phase-queue semantics (len==1 sticky) vs test scripts consuming
      exactly the intended phases when litellm makes UNEXPECTED extra calls (health
      probes? model_info fetches at boot?) — will boot-time traffic eat fault phases?
      [PARTIALLY PRE-CLOSED — see "Pre-closed atom" above; audit only mid-suite traffic.]
M-I6  Task ordering/gates: callbacks wire timing (Task 8 after guard exists) — any
      earlier step that boots production config in a state that would crash? commitlint
      max-120-char headers on all plan commit messages; explicit-file staging everywhere.
M-I7  Config as shipped: infra/litellm/litellm-config.yaml current state — group depths,
      fallback graph cycles (free-coder to free-chat back to free-coder legal in 1.89.2?),
      the openrouter/openrouter/free double-prefix claim, os.environ refs all named in the
      documented boot env set.

KNOWN-HONEST-DEVIATIONS (do not spend tokens re-litigating; flagged and accepted):
Task 4 ships the full guard class with red preserved via boot-failure test; perplexity
provider-error-string research abstained x2, replaced by the unclassified-429
observability loop; Task 5 tests may pass first-run (documented).

METHOD: For each M-A*/M-I* item: state the atom (falsifiable claim being tested), the
evidence you read (file:line), verdict, and — for refuted or plausible-only — the
concrete failure scenario AND the minimal fix (spec-level or plan-line-level edit,
described precisely enough to apply without you). Run scoped commands freely (grep/sed
of .venv source, `bun test --help`, python one-liners importing litellm to introspect
signatures — with PYTHONPATH= prefix). Do NOT boot the proxy, do NOT run the test suite
(nothing to run yet), do NOT call any network endpoint.

OUTPUT CONTRACT — write docs/agent-docs/2026-07-06-CODEX-XHIGH-AUDIT.md:
1. Executive verdict: SHIP-AS-PLANNED / SHIP-WITH-EDITS (list) / STOP (why), one paragraph.
2. Findings table: ID | altitude | severity (CRITICAL/IMPORTANT/MINOR) | atom | verdict |
   evidence file:line | failure scenario | minimal fix. Severity-sorted.
3. Per-item audit log (M-A1..M-I7): the atom/evidence/verdict trail — terse, cited.
4. Anything you verified TRUE that the repo marked plausible-only (upgrade list, e.g.
   ledger B4/B8).
5. Residual risks you could not resolve read-only — each with the exact command/test the
   implementing session should run to close it.
End the file with a one-line machine-readable summary:
AUDIT: SHIP|EDITS|STOP critical=n important=n minor=n upgraded=n unresolved=n
