# Architecture Validation & Solo-DX Synthesis — SP2 Rotation Gateway

**Date:** 2026-06-27 · **Mode:** adversarial validation, RESEARCH/DOCS-ONLY (spec-based workflow; no code touched) ·
**Branch:** feature/tier5-agent-integration · **Status of upstream decision:** ADR-0004 *Accepted, Phase-5-sharpened*.

> **What this is.** An independent, adversarial re-examination of every load-bearing decision behind the SP2 free-tier
> rotation gateway — language, runtime, libraries, transport, security primitives, concurrency, and the 9 "moat"
> pillars — graded VALIDATE / CRITIQUE / HARDEN / THEATRE / YAGNI-DEFER against 2026 best practice, with citations to
> primary sources (official docs, GitHub, PyPI/npm, scholar) and to our own source (`file:line`). It exists to make the
> eventual S0 build correct *and* fast for a solo developer — not to relitigate ADR-0004 (which survives), but to
> sharpen it and catch the things a single author working alone would miss.

---

## §0 — Method & provenance

**Method (the "arbiter" loop):** sequential-thinking framing → 3 context-packaged subagents run in parallel (independent
corroboration) → first-party cross-examination (I re-read the two most-damning files myself and independently verified
the one extraordinary claim) → sequential-thinking synthesis/adjudication → this write. Per project rule, perplexity +
gentleman-book → sequentialthinking preceded the keystone write.

**Subagents dispatched** (cold-start context packages; reports written to the job's `tmp/` — *ephemeral*, so all material
findings are inlined here):
- **SA-1 — Stack & Transport** (`sa1-stack-transport.md`): Bun/TS vs Go/Rust; LiteLLM rent-vs-alternatives; routing/pin.
- **SA-2 — Security Primitives** (`sa2-security-primitives.md`): zeroization, Merkle audit, key-at-rest, capabilities, P7.
- **SA-3 — Pillars / Concurrency / DX** (`sa3-pillars-concurrency-dx.md`): atomic reserve, KAME backoff, 9-pillars vs
  canon, YAGNI minimal cut.

**First-party verification I did NOT delegate:** (a) re-read `src/ash-core/vault/zeroizable-string.ts` and
`src/ash-core/audit/merkle-chain.ts` line-by-line; (b) independently confirmed the LiteLLM supply-chain incident via
perplexity (web). Adjudications below are mine; where I overrule or reframe a subagent I say so.

**Honesty note:** the rotation path is still **unproven pre-measurement** (no `.env`, transport not yet booted in situ).
Every verdict here is "validated on paper / in-source," not "proven in production." S0 is the measurement gate.

---

## §1 — Executive verdict table

| # | Claim under test | Verdict | One-line basis |
|---|---|---|---|
| 1 | Bun/TS for the rotation **brain** (selection, audit, quota, control plane) | ✅ **VALIDATE** | Orchestration glue where the substrate + Fact-Sheet IP already live; not a byte-pump. |
| 2 | Bun/TS as the streaming **byte-pump** | ✅ moot / **VALIDATE** | In rent-transport, **LiteLLM carries the bytes** — Bun never proxies the stream. |
| 3 | Reversibility hatch "→ **Bun-native** transport" | ✏️ **AMEND → Go-native** | Go/Rust materially better for sustained SSE fan-out on 8 GB; it's also the operator's strongest lane. |
| 4 | "Bun-mandatory" (MASTER_SPEC §1) as a hard constraint everywhere | ✏️ **SCOPE to the brain** | The ADR already accepts a *Python* sidecar — it cannot also mandate Bun there. |
| 5 | **Rent LiteLLM** as the transport | ✅ **VALIDATE + HARDEN** | Right call for provider breadth + format-normalization (the real tax) — *if isolated*. |
| 6 | LiteLLM is safe to run from `.venv` | ❌ **HARDEN (mandatory)** | Mar-2026 PyPI supply-chain compromise stole creds; pin-by-digest + container + egress-restrict. |
| 7 | `routing_strategy` in the shipped config | 🐞 **LIVE BUG** | `litellm-config.yaml:44` = `usage-based-routing-v2` (needs Redis); S0 wants `simple-shuffle`. |
| 8 | `InferencePort` keeps LiteLLM swappable | ⚠️ **HARDEN** | 4-line port is too thin; needs a versioned contract + conformance suite to survive schema drift. |
| 9 | **ZeroizingString** wipes secrets from RAM | ❌ **THEATRE / partial (~30%)** | Buffer-backed (good) but `string` ctor + `getValue():string` re-leak; Gutmann RAM comments are cargo-cult. |
| 10 | **MerkleChain** is "tamper-evident" | ❌ **THEATRE as-built** | In-process baseline, no external anchor; "OS-keychain head" is a comment only. |
| 11 | Key-at-rest `key = SHA256(master)` | ⚠️ **HARDEN** | Needs a salted KDF (argon2id/scrypt), not a bare hash. |
| 12 | ExecutionProof / CausalDAG "signed provenance" | ❌ **THEATRE** | Default HMAC key + non-const-time compare; CausalDAG never verifies its `signature`. |
| 13 | Atomic **synchronous reserve** in single-process Bun | ✅ **VALIDATE** | `reserveAndRecord` is async-but-**zero-await** → JS run-to-completion makes check→increment atomic. |
| 14 | KAME adaptive backoff / carousel | ✅ **VALIDATE — add JITTER** | Maps to capped-exp-backoff + circuit-breaker + LRU; but cooldowns are deterministic (no jitter). |
| 15 | The **9 pillars** as a build plan | ⚠️ **YAGNI — cut to 4 (+2 cheap)** | Valid as IP/research framing; gold-plating for a solo dev as a build order. |
| 16 | P7c cross-provider consensus | ❌ **SELF-CONTRADICTION** | Burns the scarce free quota that P9 exists to conserve. Defer. |
| 17 | Input-side prompt injection (OWASP LLM01) coverage | 🕳️ **GAP** | Unowned by any of the 9 pillars; name it. |
| 18 | OpenSpec + facts for **this research** | ➖ no value | Nothing to stage; it's the *build* scaffold, not a research tool. |
| 19 | OpenSpec + facts for the **S0 build** | ✅ **USE IT** | propose → facts:stage/cap → TDD → facts:promote → opsx:verify → CI ratify. |

---

## §2 — Stack & runtime: the Bun-vs-Go question (honest cut)

**The decision is sound once you separate the two layers the docs conflate.**

- **Brain (S0–S5: key selection, error classification, quota, audit, control plane, the Fact-Sheet gate).** Bun/TS is
  correct. This is orchestration logic, not a hot byte path; the entire existing substrate (`src/ash-core/**`), the IP,
  and `bun:test` discipline live here. Rewriting it buys nothing. **VALIDATE.**
- **Byte-pump (the SSE stream).** Under ADR-0004's rent-transport, **Bun is not the proxy** — LiteLLM (or its
  replacement) carries the upstream stream. So the common "is Bun production-ready for sustained SSE?" worry is
  *deferred*, not answered, and that's fine: it's someone else's runtime.

**Where the ADR is wrong:** the reversibility escape hatch is written as "→ Bun-native transport." That ignores two
facts: (1) for sustained SSE fan-out under an 8 GB ceiling, **Go or Rust are materially better** than a JS runtime
(lower per-connection memory, mature streaming HTTP; the Go gateway **Bifrost** [github.com/maximhq/bifrost] is a working
existence proof); (2) the operator is a deep Go/backend engineer and SP4 is already Go/Bubbletea. **Amendment:** rewrite
the hatch as "→ **Go-native** transport (Bifrost or bespoke)" and **scope "Bun-mandatory" to the brain only.** The ADR
cannot simultaneously accept a Python sidecar and mandate Bun for transport — internal contradiction resolved by
scoping.

**Net:** no rewrite needed now; one ADR wording fix. The stack is right for the part we're actually building (the brain).

---

## §3 — Transport: rent LiteLLM, but treat it as untrusted

**Rent it — VALIDATE.** LiteLLM's value is breadth (24+ providers, 100s of models) and request/response
format-normalization, which is the genuine, perpetual maintenance tax of a multi-provider gateway. Building that in TS is
the NIH trap ADR-0004 correctly rejects. Alternatives surveyed: **Bifrost** (Go, self-hostable — the credible fallback,
matches operator stack), **Portkey** (feature-rich but heavier/cloud-leaning), **LangDB/glide** (thinner). None
dominates LiteLLM on free-provider breadth today; Bifrost is the swap target if LiteLLM friction grows.

**But isolate it — HARDEN (mandatory), and this is the sharpest finding.** LiteLLM suffered a **confirmed supply-chain
compromise in March 2026**: malicious PyPI releases **1.82.7 / 1.82.8** carried a payload that swept AWS credentials, SSH
keys, and Kubernetes configs from ~3.4 M daily installs before detection (root cause: compromised CI tooling, *not*
LiteLLM's own code) [official advisory: docs.litellm.ai/blog/security-update-march-2026; strobes.co/blog/litellm-pypi-supply-chain-attack-ai-infrastructure].
We pin **1.89.2** (past the bad versions), so we are not exposed to *that* release — but the lesson is structural and
**ironic for a key-custody product**: renting a transport means inheriting its supply chain. Requirements:
1. **Pin by digest**, not just version (`litellm==1.89.2 --hash=sha256:…` in a tracked constraints file). [closes plan C-MF2]
2. **Run it in a container / minimal-env child** with **no ambient cloud credentials** and **egress restricted** to the
   provider endpoints — so a future tainted release cannot exfiltrate anything it can't already see.
3. **Treat the transport itself as untrusted.** This is a clean *extension of Pillar 4* (governance/egress) and rhymes
   with P7 (untrusted provider): the rented hop is inside the blast radius, so the vault must never hand it more than the
   single key for the single in-flight call.

**Live config bug — fix before S0.** `infra/litellm/litellm-config.yaml:44` ships `routing_strategy:
usage-based-routing-v2`, which **requires Redis** — contradicting the 8 GB single-box S0. context7 confirms
`simple-shuffle` is the **Redis-free default**. Author a minimal `infra/litellm/s0.yaml` (2–3 providers, `simple-shuffle`,
`master_key`, bind `127.0.0.1`) rather than booting the existing config. [plan F2]

**Port thinness — HARDEN.** `InferencePort.chat()` is ~4 lines; that is enough to abstract "send messages, get text," but
not enough to keep LiteLLM swappable once streaming, tool-calls, and error taxonomy leak through. Add a **versioned
adapter contract + a conformance test suite** the day a second adapter (Bifrost) is conceivable.

---

## §4 — Security primitives: where the moat is currently theatre

This is the most important section. Two flagship "moat" primitives do **not** currently deliver what their names and
docstrings claim, against the project's *own* stated threat model (a co-located, prompt-injectable agent).

### 4.1 ZeroizingString — THEATRE / partial (~30% of best practice)
Code-read (`src/ash-core/vault/zeroizable-string.ts`):
- ✅ The secret is held in a **`Buffer`** (`:13,:22`), which *is* wipeable — the one correct decision.
- ❌ The constructor takes a **`string`** (`:20`): an immutable, un-wipeable, possibly-interned `String` copy exists in
  the heap *before* the Buffer is made, and survives.
- ❌ `getValue(): string` (`:32-37`) **mints a fresh un-wipeable `String` on every read** via `buffer.toString()`. Every
  real consumer (Authorization header, JSON body) calls this, re-leaking the key into the GC heap on the hot path.
- ❌ The 3-pass random/inverted/zero overwrite with "defeats magnetic remanence / forensic analysis" comments (`:80-98`)
  is the **Gutmann disk-wiping method cargo-culted onto RAM** — meaningless for volatile memory; one `fill(0)` is
  equally (in)effective.
- ⚠️ `FinalizationRegistry` cleanup (`:16-18`) is best-effort (GC may never run). Docstring also says "V8"; Bun is JSC.

**Verdict & reframe.** In a garbage-collected runtime, secret zeroization is *inherently* partial — you cannot wipe a JS
`String`. Best achievable practice = **minimize secret lifetime + process isolation + never log**, with Buffer-wiping as
defense-in-depth. Recommendation: (a) accept a pre-existing `Buffer` (or read straight from the source) instead of a
`string` ctor; (b) provide a **use-and-wipe** API (`withSecretBytes(fn)`) instead of `getValue():string` on the hot path;
(c) delete the remanence comments and **scope the claim** to "reduces residency window," not "erases." The *real* control
is Pillar 4 process isolation — say so.

### 4.2 MerkleChain — THEATRE as-implemented
Code-read (`src/ash-core/audit/merkle-chain.ts`):
- It is a **linear hash chain**, not a Merkle tree: `SHA-256(prev_hash ‖ canonical-json(entry))` (`:99-109`). (Fine; the
  name is just inaccurate.)
- ❌ `verify()` (`:58-76`) recomputes hashes from `this.entries` and compares to `this.hashes` — **both fields of the same
  in-process object the attacker controls.** There is **no external anchor and no signature.**
- ❌ The docstring promises "the chain head is stored in the OS-native keychain" (`:5-9`) — **never implemented.**

**Threat-model verdict.** Against the stated adversary (a co-located agent that can write process memory / the persisted
file), an attacker edits an entry and recomputes the chain (or overwrites `this.hashes`), and `verify()` returns `true`.
So as-built it is tamper-*detecting for accidental corruption only*, not tamper-*evident* against the agent. To earn the
claim (and the moat): **per-entry HMAC/signature + a signed checkpoint anchored out-of-process** (OS keychain / append-only
WORM file / periodic external notarization), i.e. the **RFC 9162 (Certificate Transparency)** posture of inclusion +
consistency proofs against an anchor the agent cannot reach. Until then, **downgrade the public claim.**

### 4.3 Supporting primitives (from SA-2, spot-checked)
- **Key-at-rest** `key = SHA256(master)` — HARDEN to a salted KDF (**argon2id**/scrypt). Bare SHA-256 has no work factor.
- **ExecutionProof** ships a **default HMAC key** (forgeable) and a **non-constant-time** compare — both must go.
- **CausalDAG** carries a `signature` field that is **never verified** → "signed provenance" is currently nominal.
- **P8 capability tokens** — prefer the maintained **`biscuit-wasm` (v0.6.0)** over abandoned JS macaroon libs; biscuit
  is the modern caveated-capability primitive (offline attenuation, Datalog checks).
- **P7 model-swap detection** — *real and defensible* if kept statistical/scored, not boolean. Prior art:
  **LLMPrint** (arXiv 2509.25448) on black-box model fingerprinting. Watch false-positive cost.

---

## §5 — Concurrency & algorithms

**Atomic synchronous reserve — VALIDATE.** `quotaTracker.ts`'s `reserveAndRecord()` is declared `async` but contains
**no `await`**, so under JS **run-to-completion** the check→increment executes as one uninterrupted critical section — no
mutex needed (ECMAScript/MDN event-loop semantics). The existing concurrent-reserve test guards it (it would fail if an
`await` were inserted before the increment). It **breaks** under (a) Worker threads, (b) **multiple Bun processes** (the
latent footgun — counters silently multiply), or (c) any mid-section `await`. Escape hatch is correct:
**`rate-limiter-flexible`** (memory → Redis+Lua) when single-process no longer holds. **Cheap HARDEN:** drop `async` so
the no-await invariant is *structural*, and assert single-process as a fact in `.facts`.

**KAME backoff/carousel — VALIDATE, add jitter.** The per-kind adaptive cooldowns (minute→cap 300 s, daily→3600 s floor,
server 5→90 s) + anti-dogpile (mark-used-before-unlock) + anti-thundering-herd (append-at-selection) + RPM-aware LRU map
cleanly onto canonical resilience patterns (capped exponential backoff, per-key circuit breaker, LRU balancing). The one
real gap: **cooldowns are fully deterministic — no jitter.** Canon (AWS "Exponential Backoff and Jitter" / Marc Brooker;
Google SRE) mandates jitter to prevent synchronized retry storms. ~3-line fix (full jitter on the computed delay); payoff
is modest at single-user scale but it's free correctness.

---

## §6 — The 9 pillars vs the canon (and the velocity cut)

Mapping against **OWASP LLM Top 10 (2025)** and **NIST AI RMF**, plus the agentic-security papers already cited in
CLEANROOM §4.1 (SAGA 2504.21034, supply-chain 2410.21218, untrusted-channel 2510.27140):

| Pillar | Canon mapping | Verdict |
|---|---|---|
| P1 custody+zeroize | LLM06 (sensitive-info), supply chain | **Moat — keep** (but fix §4.1) |
| P2 tamper-evident audit | NIST "accountable/traceable" | **Moat — keep** (but fix §4.2) |
| P3 Agentic Fact Sheet | (no direct canon — genuine IP) | **THE moat — keep** |
| P4 governance agent-can't-override | LLM01/LLM08 (excessive agency) | **Moat — keep + extend to untrusted transport** |
| P5 agent-orchestratable control plane | — | **Reclassify:** attack surface to *harden*, not a moat |
| P6 determinism | table stakes | **Reclassify:** correctness baseline, not a moat |
| P7 untrusted-provider response containment | LLM05 (improper output handling) | **Split:** P7a (scrub/SSE-gate) keep-cheap; **P7c consensus DEFER** |
| P8 confused-deputy / control-plane | LLM08 (excessive agency) | **Split:** decision/enforcement + capability scoping keep; **dual-control/HITL DEFER** |
| P9 quota-as-ledgered-economy | (novel) | **DEFER** WFQ/DRR (no contention with one caller) |
| **GAP** | **LLM01 input prompt injection** | **Unowned — add an explicit pillar/owner** |

**Two catches worth headlining:**
1. **P7c ↔ P9 self-contradiction.** Cross-provider *consensus* (call N providers, compare) **burns the scarce free-tier
   quota that P9 exists to conserve.** They cannot both be "on" cheaply. Defer P7c; keep P9 as simple accounting.
2. **The unowned front door.** All nine pillars defend secrets/audit/governance/response — **none owns input-side prompt
   injection (OWASP LLM01)**, the single most common real attack. Name it.

**Reconciling "novel research" with "solo velocity" (the two-axis answer the operator asked for):**
- **Research/IP axis:** the 9 pillars are real and the novel ones (P7/P8/P9) are defensible differentiation — keep them
  in the *narrative/spec*.
- **Build/velocity axis:** as a *build order* they over-reach for one developer. **S0/S1 core = P1, P2, P3, P4** (the
  actual moat) **+ two cheap adds: P7a** (treat each response as data — scrub, schema-gate the SSE) **and P8-min**
  (decision/enforcement split + capability scoping). **Defer P7c, P8 dual-control, P9 WFQ/DRR** until multi-tenant or a
  proven need. Nine pillars → a **defensible four (+2 cheap)** for the first cut.

---

## §7 — OpenSpec + facts + skills: comprehension & recommendation

I read `openspec/config.yaml` (schema `spec-driven`) and cross-checked CLAUDE.md §13 and the `.claude/commands/opsx/*`
set (`propose/apply/verify/archive/explore/sync`; `verify` is CanonClaw-local) and the facts skills.

- **For this research pass:** **no value.** OpenSpec/facts are a *spec→implement→ratify evidence* pipeline; a validation
  doc stages no facts and writes no code. Invoking them here would be ceremony. (This itself answers the operator's "would
  invoking skills improve the research?" — no, for *research*.)
- **For the S0 build:** **use it — it's exactly the right scaffold**, and the config already enforces the safety rails
  (only `bun run facts:stage` may write `.facts`, `--spec` back-ref required, `facts:promote` is a separate post-green
  task, CI bot is the sole canonical writer). Recommended S0 flow:
  1. `/opsx:propose "rotation-gateway-s0"` → proposal/design/specs/tasks.
  2. Per capability: `bun run facts:stage --id <id> --label "<claim>" --command "bun test tests/ash/inference/<x>.test.ts"
     --tags "spec,rotation-s0" --spec openspec/changes/rotation-gateway-s0/specs/<x>.md`.
  3. TDD red→green → `bun run facts:promote <id>`.
  4. `/opsx:verify` (validate --strict + scoped `facts:check` + `bun test`) → archive.
  5. CI bot ratifies on merge (`promote-facts.yml`).
- **The fixes in §4 should become staged facts** (e.g., "vault never exposes a `string` on the hot path", "audit chain
  verifies against an out-of-process anchor") so the moat claims become *testable*, not docstring promises.

---

## §8 — Solo-DX velocity & the YAGNI gate

The strategic frame (memory: *canonclaw_strategic_pivot*): **the Fact Sheet is the IP; free inference is a swappable
port.** Therefore **under-building the gateway is correct**, and YAGNI is a *correctness criterion*, not a style
preference. Applying it:

- **Build now (cheap, high-leverage):** the brain in Bun/TS; rent+isolate LiteLLM; `simple-shuffle` S0 config; atomic
  reserve (drop `async`); KAME backoff **with jitter**; P1/P2 *fixed for real*; P4 incl. untrusted-transport isolation;
  P7a response-as-data scrub + SSE schema-gate; P8-min decision/enforcement split.
- **Defer (write the spec, don't build):** P7c consensus, P8 dual-control/HITL, P9 WFQ/DRR, multi-process quota (Redis).
- **Don't build at all yet:** anything requiring Redis, multi-tenant fairness, or a second human.
- **DX guardrail:** the moat must be *testable* (staged facts), not aspirational (docstrings). Every "tamper-evident /
  zeroized / signed" claim either gets a passing fact or gets its wording downgraded. This is the cheapest possible
  insurance against shipping theatre.

---

## §9 — Sharpened recommendations: the pre-S0 change list

**Must-fix before writing S0 code:**
1. ADR-0004 wording: reversibility hatch "→ Bun-native" ⇒ "→ **Go-native** (Bifrost/bespoke)"; scope **Bun-mandatory to
   the brain**.
2. Author `infra/litellm/s0.yaml` with `simple-shuffle` (kill the `usage-based-routing-v2` Redis dependency for S0).
3. LiteLLM isolation: **pin-by-digest** + container/minimal-env + **egress allow-list**; never hand it more than one key.
4. **Re-scope the security claims to the truth:** ZeroizingString → "reduces residency window" (and fix the I/O boundary);
   MerkleChain → implement out-of-process anchor + per-entry signature *or* downgrade to "tamper-detecting."
5. Key-at-rest → salted **argon2id**; ExecutionProof → remove default HMAC key + use constant-time compare; CausalDAG →
   actually verify the signature.

**Cheap correctness:**
6. Drop `async` on `reserveAndRecord`; assert single-process in `.facts`.
7. Add **full jitter** to KAME cooldowns.
8. Add a **versioned `InferencePort` contract + conformance suite**.

**Scope/IP hygiene:**
9. Reclassify P5 (attack surface) and P6 (table stakes); **add an explicit owner for input-side prompt injection
   (LLM01)**; mark P7c/P8-full/P9-full as deferred in the pillar spec; flag the P7c↔P9 quota contradiction.
10. Run the S0 build through **OpenSpec→facts** so each moat claim becomes a passing fact.

**What was correctly decided (don't churn):** rent-not-build the transport; brain in Bun/TS; atomic single-process
reserve; KAME's classification/backoff structure; the clean-room (reimplement, never vendor) posture; the incremental
S0→S6 ladder; the novel pillars *as research/IP*.

---

## §10 — Derived dogfoodable agent-skill: the "adversarial architecture validation" workflow

> This section is the *meta-output*: the workflow this pass executed, distilled into a reusable, dogfoodable skill. It is
> written so it can be lifted into `.claude/skills/` (or a superpowers skill) and re-run against any future
> architecture/spec. It is itself an instance of the method (the pass that produced it followed these steps).

**Skill name:** `adversarial-architecture-validation`
**When to use:** a non-trivial architecture/ADR/spec exists and you need an evidence-backed VALIDATE/CRITIQUE before
committing build effort — especially for a solo dev who lacks a review team.

**Inputs:** the decision docs (ADR/spec/plan), the candidate source files, and the project's threat model + strategic
frame (what's the IP vs what's swappable).

**The loop (rigid order):**
1. **Frame with sequential-thinking.** Enumerate the *load-bearing* claims (language, runtime, libs, transport, security
   primitives, concurrency, pillars) and group into 4–6 adversarial **clusters**. Derive *intent gaps* from memory/user
   prefs (e.g., the operator's strongest language; the IP-vs-port frame → YAGNI is correctness).
2. **Dispatch context-packaged subagents — one per cluster, in parallel.** Each gets a **cold-start package**: project
   context, the exact adversarial questions (each demanding a VALIDATE/CRITIQUE/HARDEN/THEATRE verdict + citation), the
   precise `file:line` to read, a **bounded external-call budget**, and a fixed **report path**. Demand primary sources
   (official docs, GitHub, PyPI/npm, scholar) over blogspam, and **code-grounded** verdicts on anything claimed in
   source. Subagents are *independent corroboration*, not delegation of judgment.
3. **Cross-examine first-party.** Re-read the 1–2 most consequential files **yourself**; **independently verify any
   extraordinary claim** (e.g., a supply-chain incident) before it enters a keystone doc. (Evidence-first: an unverified
   citation is a liability.)
4. **Adjudicate with sequential-thinking.** Don't rubber-stamp the subagents — overrule/reframe where warranted; resolve
   contradictions (e.g., P7c↔P9). Produce a **two-axis** synthesis when the project has an IP-vs-velocity tension:
   *(research/IP axis: is it real & novel?) × (build/velocity axis: build now, build cheap, or defer?)*.
5. **Write the synthesis MD** with an executive verdict table + per-cluster prose + a pre-build change list + a
   "correctly decided, don't churn" list. **Inline all citations** (subagent scratch reports are ephemeral).
6. **Keep ledgers fresh as you go** (append at: dispatch, subagent-return, synthesis), not just at the end. Correct any
   stale operational state you encounter (e.g., a cron listed "active" that `CronList` shows gone).
7. **Verify before completion + commit docs-only** (explicit file list, blank-line footer). Optionally **turn each
   critique into a staged fact** so the architecture's claims become testable rather than aspirational.

**Tool palette:** sequential-thinking (frame/adjudicate) · Agent/subagents (parallel cluster research) · perplexity
web+scholar (primary-source grounding) · context7 (exact library/API contracts) · WebFetch (specific GitHub/PyPI/docs
pages) · gentleman-book (architecture-principle grounding) · Read/grep (code-grounded verdicts).

**Quality bars (non-negotiable):** every verdict has a citation or a `file:line`; extraordinary claims are independently
verified; subagent findings are adjudicated not copied; the output distinguishes *research truth* from *build priority*;
the ledger is fresh; nothing is claimed "done/fixed/safe" without evidence.

**Anti-patterns this skill exists to prevent:** rubber-stamping your own architecture; trusting a docstring as a control
("tamper-evident", "zeroized") without reading the code; gold-plating a swappable component because it has impressive
pillars; basing a decision on an unverified secondhand claim; doing all the research and forgetting to update the ledger.

### §10.1 — Specialization: cross-machine FORENSIC PROVENANCE INGEST (auditing code you didn't build under .facts)

> Proven 2026-06-27 against the laptop-built GoldenClaw-ASH stack (Tailscale SSH) + the Python memory-stack. Same loop as
> §10, but the subject is *pre-existing code that never passed through `.facts`/factsheet/CI* — so the prior is **theatre
> until falsified** and the evidence bar shifts from "cite a source" to "**reproduce the failure or read the leak**".

**Extra inputs vs §10:** a second machine (the one that authored the commits) + its live services; the claim is whatever
the README/docstring/pyproject *asserts*, not an ADR. **The deliverable is a Bill-of-Materials** (`*-CODE-PROVENANCE-
BOM.md`) with a per-unit CLAIM↔CODE↔SPEC↔TEST↔PROVENANCE row, not a build/no-build verdict.

**The forensic loop (added/changed steps):**
- **Phase 0 — connect + git archaeology FIRST.** Over Tailscale SSH (auth `none`/WireGuard identity — do NOT force
  `PreferredAuthentications=publickey`; check-mode wants browser SSO). Then `git fsck --lost-found` + reflog: **dangling
  commits are orphaned features** (found 6 here — air-gap eval guard, schema allowlist, TOCTOU FD-fencing, unicode
  sanitization — lost mitigations to recover, never delete). Inspect `.git/config` for **leaked secrets** before anything.
- **Phase 1 — three diffs are first-class evidence:** (1) author-machine branch ↔ this-repo branch (module delta); (2)
  "ported" files ↔ claimed upstream source (falsifies "verbatim" claims); (3) author `.facts` ↔ this `.facts`.
- **Phase 3 — empirical baseline before opinion.** *Run the subject's own test suite* against its live services — but
  **read `conftest.py`/fixtures FIRST**: teardown `flushdb()` flushed prod redis db0 here (tests not isolated from prod).
  Pin a throwaway db (`redis db15`), snapshot durable stores, **never run+cat in one shot** on someone's live data.
- **Provenance taxonomy (5-way, per *unit* not per *repo*):** `NOVEL` / `PORTED-VERBATIM` / `PORTED-MODIFIED` /
  `WRAPPER-GLUE` / `THEATRE`(overstated-or-non-functional-vs-claim). 200 passing tests ⇒ NOT all theatre; the pilot must
  separate real coverage from tautological/over-mocked assertions.
- **Falsifier subagents** (vs §10's corroborators): each owns a claim-cluster and must produce a RUN reproduction for any
  THEATRE verdict, or a code-read at the cited line, or a cited SOTA critique — *no verdict from vibes*.

**High-signal findings this method surfaced (evidence-first, all reproducible):**
| Finding | Class | Evidence |
|---|---|---|
| Leaked GitHub PAT in laptop `.git/config` origin URL (P0 — revoke/rotate) | security | read `.git/config`; WSL remote clean |
| `conftest` `redis_client` teardown `flushdb()` flushes prod db0 | hazard | reproduced on suite run; tests not isolated |
| Ingest emits **2048-dim** into a **1024-dim** (BGE-M3) qdrant collection → E2E ingest broken vs live store | THEATRE-lead | `test_pipeline.py` ×4 `Vector dimension error` |
| Claim↔deploy drift: code asserts redis **512MB** maxmemory; live = **2GB** | OVERSTATED | `test_cache.py::test_redis_respects_512mb_maxmemory` fails |
| `ZeroizingString` advertised "zeroized" but `string` ctor + `getValue():string` re-leak to GC heap | THEATRE | code-read (prior arc) |
| `MerkleChain` "tamper-evident" verifies only an in-process baseline, no external anchor | THEATRE | code-read (prior arc) |
| LiteLLM Mar-2026 malicious 1.82.7/1.82.8 (cred theft) — we pin 1.89.2, isolation now mandatory | external-risk | independently verified before keystone use |

**What NOT to do (added):** never delete/flush/purge on the author's machine (read/run/scratch only); never claim a repo
was "ingested" beyond the files you actually opened; don't let one orphaned-commit feature die silently (recover it).

---

*Provenance: subagent reports `sa1-stack-transport.md` / `sa2-security-primitives.md` / `sa3-pillars-concurrency-dx.md`
(job tmp, ephemeral; material findings inlined above). Companion: `2026-06-27-IDEA-B-VALIDATION-LEDGER.md` (progress log),
`2026-06-27-CLEANROOM-EXTRACTION.md` (§4/§4.1 pillars), `ADR-0004-rotation-gateway-own-brain-rent-transport.md`.*
