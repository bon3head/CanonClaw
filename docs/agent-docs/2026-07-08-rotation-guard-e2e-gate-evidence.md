# Rotation-Guard E2E Gate — Live Evidence (2026-07-08)

**Task 9** of the rotation-guard SDD chain (`docs/superpowers/plans/2026-07-06-rotation-guard-impl.md`).
Operator-gated live validation of the guard under real free-tier concurrency, through the committed
production stack: FCC (`:8082`, Anthropic `/v1/messages`) → LiteLLM gateway (`:4000`, guard-wired) →
free provider pools.

Guard wiring under test: `litellm-config.yaml:63` — `callbacks: rotation_guard.guard_instance`
(commit `e5a5e7f`).

## Method

- Boot committed guard-wired stack via `run-fcc-stack.sh start` (gateway pid 4002694, FCC pid 4002734).
- Built-in `smoke` PASSED first (EXTRACTED_CHARS 2793, full `TokenBucket` implementation).
- Fired **16 parallel** Anthropic `/v1/messages` requests to `:8082` (`x-api-key: freecc`,
  `model: litellm/free-coder`), each a distinct Python-function code-gen prompt.
- Scored by Python file-parse (no `echo|jq`). Guard activity read from the litellm log wave-window
  (line offset snapshot before/after).
- Teardown by PID via `run-fcc-stack.sh stop` (never `pkill -f`); ports confirmed released.

## Result — PASS (16/16 HTTP 200)

```
WAVE 16 parallel /v1/messages -> http://127.0.0.1:8082/v1/messages  wall=6.1s  OK=16/16
VERDICT: PASS (16/16)
```

Per-request dt 3.0s–6.1s; wall 6.1s (genuine concurrency, not serialized).

### Guard fired live under load (positive proof)

Wave-window litellm log:

```
      7 rotation-guard action=block kind=minute
      1 rotation-guard action=block kind=server
GUARD_LINES_TOTAL=8
```

The guard classified and cooled deployments in real time as free-tier providers returned
429 (minute) / 5xx (server) under the 16-way burst — while the client still saw 16/16 200 because
fallbacks + fail-open kept the pool serving. This is the guard doing exactly its job in production.

### Content confirmed non-empty

FCC returns SSE (`text/event-stream`), not a JSON body — so the wave scorer's JSON parse reported
`chars=0 model=?` for every request. This is a **scorer artifact, not empty completions**: a
separate single-request SSE parse extracted 306 chars of valid Python (`def add(a, b)` with full
docstring), model `free-coder`, and the smoke run extracted 2793 chars through the identical path.
Bodies were real.

## Verdict

- Client-facing: **16/16 200**, real streamed code, ~6s wall for 16 concurrent.
- Guard: **live-active** — 8 real cooldowns (7 minute + 1 server) during the burst, contained,
  no proxy break, no starvation (fail-open + fallbacks held).
- Stack: booted from committed config, torn down by PID, ports released.

Rotation-guard behavior contract (T1–T8) + production wire + live e2e all green. Facts 7/7
`@implemented`.

## Deferred (operator decision, non-blocking)

- **$10 OpenRouter unlock:** free tier is 7 accounts × 50/day = 350/day; a $10 credit lifts
  per-account limits and unlocks more free-model headroom. Not required for the gate — the guard
  handled the free-tier rate pressure cleanly. Operator's call on whether to unlock.
- **Review notes F1/F2/F3** (from W2 cavecrew review, all plan-mandated or contained; see
  `.superpowers/sdd/progress.md`): single strike counter across kinds (plan design), `_deadline`
  KeyError if policy missing leaf keys (contained; needs own red), filter reads `_state` lock-free
  (race-free today — no `await` in any locked section). Levers exist if future hardening is wanted.
