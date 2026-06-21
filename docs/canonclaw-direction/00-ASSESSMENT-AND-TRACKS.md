# CanonClaw — Direction Assessment & The Three Tracks (VERBATIM RECORD)

> Recorded 2026-06-20 at the operator's request ("record assessment + all 3 proposed tracks verbatim").
> This is the snapshot of the adversarial assessment and the decision options as presented, **before**
> the 2026-06-20 OSS deep-research pass. The research refines the *integration detail*, not the verdict;
> see [`FINDINGS-LOG.md`](FINDINGS-LOG.md) Entry I+ and the directives doc
> [`CANONCLAW-DIRECTIVES-AND-CONTEXT.md`](CANONCLAW-DIRECTIVES-AND-CONTEXT.md) for the living version.
> **Status of the decision: OPEN** — operator paused to run more research before choosing.

---

## The assessment (verbatim, no coddling)

**Your unease is correct; your proposed fix is wrong-layer.** Querying A0 over a tunnel with an
uneditable KAME rotor *is* a real smell — but not because "A0 is somewhere else." It's because the SP2
build **fused two things that your own Clean-Architecture says are separate ports**: *inference* (give me
a live free key — a commodity; KAME ≡ a LiteLLM Router subset) and *execution* (run a bounded task — a
headless coding CLI). A0 was a fast way to get a free-keyed executor, but it welds both together inside a
harness you can't edit.

**Porting OpenClaw/Hermes as the executor is the wrong move.** On inspection OpenClaw is a 16k-file
*messaging assistant* ("computer-use" is an admitted *next* priority, not a strength); Hermes is a Python
research runner. Adopting either as the executor is the biggest possible lift, a poor fit, and it *adds* a
harness-to-run-the-harness. Their real value is **SP4 clean-room reference DNA** — the role the timeline
already assigns them.

**What actually removes the weak link** (grounded with fresh Perplexity passes): decouple. Stand up a
**LiteLLM proxy** as the inference port (native rotate/cooldown/fallback + UI + free-only allow-list —
replaces KAME's job, no A0), and build the **SP3 Plan-and-Execute loop** with an **executor port** whose
first free adapter is a headless coder on that proxy (OpenCode / `codex exec` / Gemini CLI — all
confirmed-viable headless against a custom OpenAI base URL in 2026). A0 becomes one *legacy* adapter.
**Nothing is torn down: SP1 (the IP) is DONE and kept whole; the genProbe/presets/recommend work is
reused; A0 stays as a fallback.**

**Two things you didn't flag that change the board:** (1) **SP1 — your crown-jewel IP — is already
COMPLETE** (layers A–H, reviewed APPROVE). The hard part is shipped. (2) You have a **fully-specced,
independently-shippable Fact Sheet Ledger UI** that surfaces that DONE IP as a visible/commercial
product, decoupled from all the inference mess (its status doc is stale — it thinks SP1 is 70%; it's
done, so it's *more* unblocked than written).

---

## The three tracks (verbatim, as presented for decision)

### Track 1 — Decouple + SP3 loop  ⭐ RECOMMENDED NEXT
> Stand up LiteLLM proxy (inference port) + build the Plan-and-Execute free-agentic-coding loop with an
> executor port (first free adapter = OpenCode/Codex/Gemini→proxy). A0 demoted to legacy adapter.
> Directly serves the free-coding north star, removes the weak link, and becomes the engine that builds
> the UI + harness cheaply via the free fleet. Keeps all prior work.

```
TRACK 1 (RECOMMENDED)
- LiteLLM proxy: 20+ free keys, rotate/cooldown/fallback, /ui, free-only guard
- Executor PORT: OpenCode/codex exec/gemini -p on the proxy (sandboxed)
- SP3 loop: pick @spec fact -> Claude writes failing test -> free executor -> SP1 gate -> review -> promote
- A0 = legacy adapter (kept, not extended); KAME = reference-only
- Dogfood: the free fleet then helps build Track 2/4
```

### Track 2 — Fact Sheet Ledger UI MVP
> Build the standalone web app that visualizes the now-DONE 8-layer gate per fact (Linear list +
> Etherscan chain + Galileo confidence; file-based, zero backend). Makes the IP visible/demonstrable/
> commercial, fully decoupled from inference risk. Best pick if you'd rather ship a visible product now
> than deepen the engine. Note: frontend is your learning area (slower), and it doesn't advance free
> agentic coding.

```
TRACK 2
- Standalone Vite/React (or vanilla) app, parses .facts + evidence blocks
- Ledger overview (Linear) + 8-layer gate viz + provenance chain (Etherscan) + confidence gauges (Galileo)
- Surfaces SP1 (DONE) as a product; competitor-differentiated
- Decoupled from A0/KAME entirely
- Fix the stale 'SP1 ~70%' status -> SP1 is COMPLETE
```

### Track 3 — Close A0/KAME SP2 first (minimum-viable close-out)
> Finish the parked 'verified' lap on the existing A0-coupled path (mirror mistral worktree, ≥2-pool
> gated fleet, rotate A0 token, /opsx:archive) to bank the checkpoint, THEN do Track 1. Lower immediate
> disruption but keeps the tunnel/A0 coupling longer; I'd keep this minimum-viable since the path is
> being demoted.

```
TRACK 3 (minimum-viable close-out)
- mirror gptoss recipe -> canonclaw-mistral worktree
- run real >=2-pool gated fleet (2 distinct provider:model identities)
- rotate leaked A0 token (needs A0 restart you control)
- /opsx:archive kame-rotor-verified-integration
- THEN pivot to Track 1
```

### (Track 4 = SP4 custom Go/Bubbletea harness + Gemini control-plane UI — explicitly the long game, not "next".)

---

## The one open decision

Which track is **NEXT** — it sets the Master Plan + the fresh-context resume prompt. The OSS deep-research
pass (in progress, logged in `FINDINGS-LOG.md`) feeds *how* Track 1/4 reference external code; it does not
change that Track 1 is the recommended next move.
