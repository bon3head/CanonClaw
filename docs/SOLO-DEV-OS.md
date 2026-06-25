# Solo Dev OS — operating manual (CanonClaw)

The day-to-day workflow layer adopted via `docs/decisions/ADR-0001`. Kept out of `CLAUDE.md`
(which is project *law*) to avoid bloating it; `CLAUDE.md` carries only a pointer + a short
advisory routing block. This file is the full version.

---

## 1. Sprint Atom — the unit of work
Every agent session begins with a written Sprint Atom (spec-first; the single strongest
hallucination preventer). Template lives at `.github/ISSUE_TEMPLATE/sprint-atom.md`.

```
[DECLARE]  Spec card: WHAT / DONE-WHEN (testable) / OUT-OF-SCOPE (named files)
[GATE-IN]  branch from default · confirm CONTEXT.md read · git status clean-ish
[EXECUTE]  one atom, one domain, one context window
[GATE-OUT] Biome clean · tests pass · conventional commit
[LOG]      update CONTEXT.md + CHANGELOG-AGENT.md
[CLEAR]    /clear, break
```

## 2. Hard gate vs. soft steer (the ADHD-critical split)
Everything-as-hard-block trains you to bypass all gates. Keep the line sharp:

| HARD GATE (blocks merge) | SOFT STEER (PR comment; `/ack: reason` to proceed) |
|---|---|
| TypeScript error (`tsc --noEmit`) | missing JSDoc on exported fn |
| any test failure | file > 300 lines |
| Biome **lint** error (src/**) | cyclomatic complexity > 10 |
| secret in diff | "possible hallucinated API" (LLM-flagged, fuzzy) |
| protected-zone touch w/o `[approved-invariant-change]` | naming drift |
| ARCHITECTURE.md invariant violated | dead-code hint |
| `.facts` mutated outside the CI bot | |

## 3. Routing decision tree (advisory — a steer, NOT a hard gate)
There is **no mechanism that prevents misrouting**; this is operator/agent discipline to keep
the paid Claude budget for what only it should do. Real free-tier inference is the LiteLLM
proxy (`infra/litellm/litellm-config.yaml`) — talk to its **group aliases**, never hardcode a
provider/model string. See `docs/KAME-ROUTING.md` for the tier→group mapping.

```
TASK ARRIVES
├─ Architecture / multi-file sweep / risky refactor / auth / schema / HITL review?
│     → CLAUDE CODE PRO only. Full context. STOP-gate before merge.
├─ Research / spec writing / doc synthesis / CVE + library audit?
│     → PERPLEXITY PRO.
├─ Single-file boilerplate / scaffold / test stubs?
│     → LiteLLM `free-coder` (OpenRouter/Groq/Cerebras free coders). Bounded context.
├─ Pre-commit adversarial review / fast logic check?
│     → Groq (CI Stage-4 uses GROQ_KEY_1..3 directly; local checks via LiteLLM `free-util`).
├─ General chat / structured output / second opinion?
│     → LiteLLM `free-chat` (Gemini-led) → `free-util` (flash-lite) fallback.
├─ Long-context doc / large trace (>32K)?
│     → Gemini (Google One). Do NOT allow unsupervised merge from this lane.
└─ Touches auth | secrets | CI | schema | .facts | deletion?
      → HUMAN APPROVAL required before any agent executes. No exceptions.
```
> Aspirational providers in the research (SambaNova / Mistral / NVIDIA NIM) are **not wired**
> into the proxy today. Add them to `model_list` only when keys exist (free-only guard holds).

## 4. Blocked Atom Protocol (do NOT rabbit-hole)
ADHD context-switching means an undocumented blocker gets revisited at the worst time. When an
atom blocks mid-session, follow these four steps and **STOP** — do not pivot into fixing it:
1. **Label** the Issue `blocked`.
2. **Move** the card to the parking-lot column (`Blocked`).
3. **Note** it in `docs/CONTEXT.md` → Active Blocker / Known Issues: one line naming the cause.
4. **Confirm out-of-scope** for the current atom in the session log, then stop or switch to a
   *different, unblocked* atom — never an unplanned deep-dive into the blocker.

> Live example (2026-06-25): the TDD-Guard bun-shim WSL2 path-resolution blocker is recorded in
> `CONTEXT.md` as OUT OF SCOPE for framework work. Do not attempt the upstream fix here.

## 5. Daily / weekly rhythm (encode structure; don't rely on willpower)
- **PLAN (15m):** read `CONTEXT.md`; pick ONE atom; write its spec; confirm a spec exists or
  writing it IS today's atom. Max 3 open tasks per project.
- **PROTECT (90–120m):** deep work, notifications off, one project, one model per atom.
  Hyperfocus allowed *inside guardrails* — journal a one-line decision note every ~45m.
- **PROCESS (30m):** `git add -p` (never `-A`), pre-commit runs, push/PR if complete, update
  the Issue, commit the `CONTEXT.md` update.
- **Weekly:** Mon research/specs · Tue–Wed build (one atom) · Thu harden (tests/CI/docs) · Fri
  merge/release + pick next week's single ship target.

## 6. Conventional commits (enforced locally by commitlint)
`feat | fix | docs | chore | refactor | test | perf | ci | spec` + `(scope)`. Branch:
`sprint/<issue>-<slug>`. Squash-merge. Genuine production hotfixes may use `[skip-tdd]` (audited
to `HOTFIX_LOG.md`) — never `--no-verify`.
