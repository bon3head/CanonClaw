# OPENROUTER ARC — EXECUTION FRONTIER (2026-07-06, session e02514ae)

**CRITICAL RESUME FACT: THINKING HAS NOT BEGUN.** The grounded-architecture-validation
(ultra) arc was invoked, tools were loaded, one existence probe ran — and the session
hit 93% limit BEFORE the first `sequentialthinking` thought. The NEXT ACTION on resume
is `mcp__sequential-thinking__sequentialthinking` thought #1: decompose the
OpenRouter-first provider-leverage mission into falsifiable atoms and create the
validation ledger. Nothing downstream of that exists yet.

---

## 1. Mission (operator directives, caveman-compressed, order preserved)

- Grounded-architecture-validation skill, **ultra** caveman mode.
- Use sequentialthinking to compose surgical websearch/perplexity queries for provider
  wiring info.
- Operator supplied REAL OpenRouter key (no card, free models only) for smoke testing.
  **NOT persisted here — key-hygiene law. It lives in the prior session transcript;
  operator re-supplies at smoke step or wires `OPENROUTER_SMOKE_KEY` env.**
- Read github.com/OpenRouterTeam/skills/tree/main/skills/create-agent-tui; follow to
  build agent using OpenRouter. **GATED: skill law = no code without operator approval;
  build is a candidate post-research step, present in plan first.**
- Operator pasted large OpenRouter docs set → preserved at
  `docs/agent-docs/OPENROUTER-DOCS-SNAPSHOT-2026-07-06.md` (quickstart, MCP server,
  free-models-router, plugins, structured outputs + pointer index).
- "Agentically handle entire research, query composition, data extraction."
- **OpenRouter FIRST** — operator possesses most keys there. Lock in key-leverage
  pattern, THEN apply logic to other providers where possible.
- /using-superpowers: **delegate non-Fable-level tasks to weaker agents ALWAYS**
  (cavecrew-investigator = locate/map; Explore = fan-out search). Fable retains ALL
  decision-making, architecture, coding, high-reasoning.
- Free-Claude-Code works perfect with OpenRouter → provider info source
  (`docs/claw-research/free-claude-code/providers/open_router/` — NOTE: transport is
  `anthropic_messages`, native Anthropic passthrough, unlike litellm/groq openai_chat).
- Full introspect of `docs/claw-research/openrouter-mcp` (built against OpenRouter
  docs; find optimal architecture; use ast-grep + other strategies to find applicable
  provider architecture to base/improve logic).
- "Begin expert level research sequentialthinking. Compose optimal agentic research
  plan; think through optimal CHAINING of research tool calls so each informs and
  builds on the others' findings/baselines."

## 2. Pillar directives that built this workflow persona (rebuild these on resume)

1. **Skill law (grounded-architecture-validation):** seqthinking BEFORE every heavy
   external call; cheap-local-recon BEFORE external; record findings to durable ledger
   after every cluster; every atom gets cited verdict (✅/🔧/⬜) + crux + source;
   STOP at build boundary — no production code without operator authorization;
   existence-probe before search; retry-once-then-abstain on tool nulls; preflight
   health-check external tools before the loop.
2. **Delegation doctrine:** weaker agents for locate/map/inventory; Fable for
   synthesis/decisions/architecture. Subagent output = compressed file:line tables.
3. **Caveman ultra narration** (code/commits/security text normal).
4. **§7 Architect's Altitude:** MACRO/MICRO ledgers linked; classify
   DEFECT-vs-CONSTRAINT before acting on any denial; two similar denials = read the
   enforcer.
5. **Hard invariants:** never git push; .facts only via facts:stage/promote/demote
   (+ facts:unstage exists); TDD Guard stays on; no `git add -A`; no keys in tracked
   files; FREE models only in free pools; no KAME/*.py edits (FCC repo itself is
   fair game — it is a nested git repo with own history, commits go INSIDE it).
6. **Session-discipline (§8):** existence-probe before doc hunts; fail-fast on
   MCP/hook errors (classify, one retry max); front-load open decisions.
7. **Environment traps (memory-backed, all hit this session):** quote `=`-separators
   in zsh; never let session CWD drift from repo root (relative-path hooks break);
   prefix `PYTHONPATH=` on every Python/uv run (shell profile poisons 3.14 venvs with
   python3.12 site-packages); tdd-guard junit converter ignores `<error>` nodes
   (false green — transcribe pytest results faithfully via bun -e).

## 3. Preflight state (already done — do NOT redo)

- Tools LOADED: `mcp__sequential-thinking__sequentialthinking`,
  `mcp__perplexity__perplexity_ask`, `WebFetch`.
- Existence probe PASS: `docs/claw-research/openrouter-mcp` exists, 273 files, top
  level: `src/ skills/ benchmarks/ docs/ examples/ scripts/ bin/ claude_mcp.py
  README.md AGENTS.md package.json requirements.txt`.
- Perplexity NOT yet health-probed (tokenless mode; `perplexity_ask` worked
  historically, research/reason tools locked).

## 4. Planned phase chain (sketched pre-thinking; seqthinking thought #1 refines it)

- P1 seqthinking decompose → atoms + create
  `2026-07-06-OPENROUTER-LEVERAGE-VALIDATION-LEDGER.md`.
- P2 local recon (delegate): cavecrew-investigator maps openrouter-mcp architecture
  (provider abstractions, rotation/key handling, rate-limit logic → file:line table).
  Fable reads FCC `providers/open_router/client.py` + existing litellm-config
  openrouter entries (4 keys in free-coder group, 1 in free-chat, 1 in free-util,
  free-any = openrouter/openrouter/free).
- P3 live smoke (operator key): `GET /api/v1/key` (limits/usage), `GET /v1/models`
  (free catalog), 1 completion via `openrouter/free`. Key via env var only; masked
  output only.
- P4 external grounding (seqthinking-shaped): rate-limit FAQ
  (openrouter.ai/docs/faq#how-are-rate-limits-calculated — free tier req/min + daily
  caps, credit thresholds), create-agent-tui skill README, awesome-openrouter README,
  llms.txt index. WebFetch primary; perplexity for gaps.
- P5 arbiter seqthinking synthesis → OpenRouter-first leverage plan doc (key strategy
  across N keys, :free variants vs openrouter/free router, litellm-config
  amendments, FCC direct-openrouter path, agent-tui build decision) → **STOP,
  present to operator.**

## 5. Wider session state (context for resume)

- HEAD at freeze: see `git log --oneline -3` live. This session shipped: FCC LiteLLM
  provider (nested repo commit `f43bef2`, v3.4.0), fact `fcc-litellm-provider`
  promoted (`4cad268`), evidence commit (`edd3c0a`).
- Key inventory (deep check 2026-07-05): 1/7 alive in accs_n_keys_AI.txt (sambanova
  only; openrouter 0/1, groq 0/2, cerebras 0/2, mistral 0/1). **Operator's freshly
  supplied OpenRouter key is NOT in that file's counted set — new resource, changes
  rotation math.** LiteLLM machinery live-verified (boot :4000, /v1/models 200,
  rotation+fallback chain exercised); blocker = dead upstream keys.
- FCC = nested git repo at `docs/claw-research/free-claude-code` (own history, own
  identity config now set). Parent repo cannot track its files.
- Memory files updated this session: `inference_rotation_not_wired` (machinery
  verified), `zsh_equals_expansion_bash_errors` (3 failure signatures).

## 6. Resume protocol

1. Read this file fully.
2. Read `docs/agent-docs/OPENROUTER-DOCS-SNAPSHOT-2026-07-06.md`.
3. Rebuild persona from §2 pillars (skill invoked = grounded-architecture-validation
   ultra; caveman ultra ON).
4. Fire `sequentialthinking` thought #1 — the frozen next action. Everything §4
   downstream flows from it.
5. Ask operator for the OpenRouter smoke key (or `OPENROUTER_SMOKE_KEY` env) before P3.
