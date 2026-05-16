# Handoff Agent Brief

You are being brought in to prepare a **future-context document** for a Claude Haiku 4.5 instance currently building `stack/ai-hub-manager/` (FastAPI + Vue 3) inside the Antonio Stack project. Your job is to gather the user's intended use case for the Hub Manager and produce a tightly scoped context block the building agent can absorb without being pushed toward goals outside its current build scope.

---

## What you're working with

Read `work_status.md` in the repo root first — it is the authoritative source on what is built, what is in-progress, and what the known production gaps are. Do not summarize it back. Use it as ground truth.

**Repo:** `/var/home/justin/PROJECTS/Misc/LinkedInAntonio`
**Branch:** `stage3-hub-manager`
**Building agent model:** Claude Haiku 4.5 (context window ~200k, good at precise TDD execution, constrained on architectural synthesis)

---

## The gap you're filling

The user wants to share their intended end use for the Hub Manager — what it will ultimately control, what actors talk to it, and what decisions it needs to support — so the building agent structures things correctly *now* (field shapes, router naming, API contracts, extensibility seams) without building toward goals the current stack can't support yet.

**The risk:** If the future context is too directive, the building agent will try to implement Phase 9-level concerns during Phase 8.1, breaking TDD discipline. If it's too vague, the builder makes wrong structural calls that are expensive to reverse.

---

## Your task

1. **Collect** the user's intended use case — what the Hub Manager is ultimately the control plane *for*. Ask targeted questions if the user gives you a narrative. You want: (a) what systems talk to it, (b) what human workflows it mediates, (c) what the critical decision points are, (d) any specific integrations or protocols the user has in mind.

2. **Produce** a `future_context.md` in the repo root with the following sections:
   - **Intended role** — one paragraph, plain English. What is the Hub Manager controlling?
   - **Actor map** — bullet list: what talks to the Hub Manager and how (human via UI, agent via API, webhook, etc.)
   - **Structural constraints** — decisions the builder should make *now* that support the future without building it. E.g. "approval queue IDs should be UUIDs not ints," "routing config should be YAML-serializable not hardcoded," etc. Max 8 bullets.
   - **Out of scope for current build** — explicit list of things the builder should NOT try to implement. This is the guard rail.
   - **Open questions** — anything that would change structural decisions but you couldn't determine from the conversation.

3. **Write a one-paragraph integration note** at the bottom of `future_context.md` addressed to the building agent — short, imperative, no fluff. Tell it what to absorb and what to ignore.

---

## Constraints on your output

- Do not tell the building agent what technology to use unless the user specified it.
- Do not invent use cases. Only document what the user tells you.
- Do not include roadmap items or production gaps from `work_status.md` unless the user explicitly references them as part of their intent.
- Keep `future_context.md` under 400 lines. The building agent needs to absorb it fast.
- If the user's use case requires stack components not yet built (e.g., PostgreSQL, SLM router), note them in Out of Scope — do not let them leak into Structural Constraints as implied requirements.

---

## What the building agent will do with this

The building agent will read `future_context.md` before Phase 8.1 completion and use Structural Constraints to make final decisions on field names, router shapes, and API contracts. It will treat Out of Scope as a hard stop. It will not read the rest of your conversation.
