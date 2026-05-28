# GoldenClaw Future UI Intentions

This document formalizes long-range UI and UX intentions for GoldenClaw so future agents can translate them into `.facts`, implementation plans, component contracts, and page-level work without losing the original product philosophy. The intent is to preserve direction, not prematurely freeze every implementation detail. Several project documents already establish that work should advance through explicit specs, testable facts, and phase gates rather than ad hoc interface changes, so this document should be treated as a durable design-intent source for future scoping.[file:353][file:352]

The core design principle is that GoldenClaw should behave like an **operator-first agent IDE**: powerful enough for advanced users and agent-driven setup, but low-friction and hard to misuse for new users. Existing project planning already frames the AI Hub Manager as a multi-view operational console with strong verification discipline, while later phase documentation emphasizes the need for full-stack, user-visible flows rather than hidden backend-only correctness. This UI intentions document extends that direction into a cohesive frontend vision.[file:351][file:374]

## Purpose

The UI should help users do three things with minimal effort: understand current system state, configure the system correctly, and export the right context to an external or embedded reasoning agent. That emphasis fits the project’s facts-first and evidence-first development process, where work is only considered done when specification, code, and verification stay aligned.[file:353][file:352]

The product should not treat docs, logs, config, approvals, and live runtime state as separate worlds. Instead, GoldenClaw should progressively unify them so that every important setting, panel, queue, or agent state can be inspected, understood, copied, and acted on without forcing users to manually correlate five different surfaces.[file:351][file:374]

## Product stance

GoldenClaw should be designed as a control surface for real agent operations, not as a decorative dashboard. The system already has explicit plans for backend routers, telemetry, routing config, guard flows, and multi-view operational screens, so the UI should evolve as the visible control plane over those capabilities rather than as a generic admin panel.[file:351]

A second stance is that the interface must be equally useful to humans and to humans working *with* agents. The project has already invested in MCP tooling, cross-stack verification, and end-to-end proof expectations, which means the UI should surface machine-legible state in ways that can be copied, exported, replayed, or validated externally.[file:374][file:352]

## Design goals

The future UI should optimize for the following durable goals:

- **Low-effort navigation:** a user should be able to type or click their way to the right page, field, log, or reference quickly.
- **Minimal clutter:** high-value context should be close at hand, but not permanently expanded.
- **Agent-ready exports:** anything a user sees that matters operationally should be exportable in a structured, prompt-ready form.
- **Progressive disclosure:** start concise, expand only when the user asks for more.
- **Context coupling:** docs, config, logs, approval history, and runtime state should follow the current page and current object.
- **Operational honesty:** the UI should show real live state whenever feasible, not stale examples or idealized placeholders.

These goals fit the project’s documented preference for verification-before-completion and for avoiding claims of capability that are not yet proven in assembled end-to-end flows.[file:352][file:374]

## Information architecture

GoldenClaw should eventually organize the interface around a small number of durable top-level workspaces rather than a large collection of disconnected pages. Current planning already names views such as Workspace, RouterGateway, SwarmCommander, MemoryVault, and SystemHealth, which provides a natural basis for a stable application shell and future navigation model.[file:351]

A likely long-term shell structure is:

- Left navigation: primary workspaces and global status.
- Main content pane: the active operational page.
- Right contextual bar: collapsible contextual tools and references.
- Global command/search palette: fast navigation, action dispatch, and search-to-context routing.
- Optional bottom or overlay surfaces: transient logs, diff views, or bulk-review workflows.

This structure keeps the main page readable while making high-value secondary context instantly reachable.

## Right contextual bar

A major future intention is a VS Code-style right context system that stays collapsed by default and expands only when summoned. This solves the clutter problem while preserving rapid access to the exact nearby information needed to understand or edit the currently focused page, field, table row, approval item, or agent session.

The right bar should begin as a slim vertical badge rail and expand into a structured panel. The initial badge set should likely include:

- 📖 **Docs** — page- or field-specific markdown guidance.
- ⚙️ **Config** — live config snippet or derived YAML/JSON for the current scope.
- 🛡️ **Audit** — approval history, payload diffs, security rationale, and execution traces where available.
- 📜 **Logs** — live tail for the relevant component, route, agent, or subsystem.

The bar should remain optional and closable. Users should never be forced to sacrifice main-pane readability just to gain access to context.

## Context behavior rules

The right panel should be contextual, not static. On first open, it should default to the most useful tab for the current page based on intent and likely need. For example, a configuration-heavy page might open to Config, while an incident or evaluation page might open to Audit or Logs.

Future heuristics should rank what opens first using signals such as:

- current route or workspace
- most recently used context type on that page
- frequency of use over time
- whether the page contains invalid or incomplete configuration
- whether there is active runtime output or an approval item requiring attention

This aligns with the broader project direction toward operational evidence and dynamic system feedback rather than static UI shells.[file:374]

## Contextual docs

Every major page, subpage, and important setting should eventually have a concise related-doc blurb plus a fuller one-pager reference. The blurb is for rapid orientation in the right panel; the one-pager is the deeper, scrollable README-style explanation for the same scope.

Each page- or setting-level doc should aim to cover:

- what this page or setting controls
- when to change it
- required fields
- optional fields
- valid syntax or response shape
- common mistakes
- downstream effects on routing, security, telemetry, or runtime behavior
- copyable examples

Because many users will configure the system with external agents, docs should be written for both humans and machine-assisted workflows: concise, scannable, copyable, and explicit about syntax.

## Config snippets

A future UI priority is modular, section-based config rendering rather than forcing users into large monolithic config files. The context panel should be able to show the exact config snippet relevant to the current page, field, or feature, ideally as real live text rather than hand-maintained pseudo-examples.

These snippets should be:

- copyable with one action
- syntax-correct
- limited to the current scope when possible
- expandable into the full underlying config document
- clearly labeled with required vs optional sections
- derived from the same schema or backing source that drives the form UI

Where feasible, the system should support **two-way binding** between UI controls and rendered config: changing a toggle or dropdown updates the snippet, and editing the snippet updates the structured view after validation. This should be treated as a high-value future goal, not an MVP requirement.

## Markdown viewing

A markdown viewer similar in spirit to OpenClaw is a sensible future direction for in-app docs, related docs, and generated operational explanations. The viewer should support clean section navigation, code block copy buttons, selective copy actions, and compact rendering inside the right context system.

Longer-term enhancements could include:

- per-section copy buttons
- copy-full-document actions
- scroll-linked table of contents
- search within the current doc
- “open related doc” chains
- inline callouts for required fields and schema constraints

This would make documentation feel like an active operational surface instead of an external manual.

## Omni-Claw command palette

The global search feature should evolve into a true command palette rather than a simple page finder. The UI vision here is an Omni-Claw palette that combines navigation, fuzzy search, intent routing, object lookup, and lightweight action dispatch from one keyboard-first surface.

The palette should support both novice and advanced usage. A beginner should be able to type natural words like “telemetry logs” or “routing config,” while a more advanced user can use structured prefixes for direct intent.

Suggested future prefix model:

- `?` documentation and how-to lookup
- `:` config keys, settings, and schema search
- `@` sessions, agents, operators, or named runtime entities
- `>` direct actions or queue-focused commands
- `/` universal page and object search if needed

The exact symbols can evolve, but the idea of prefix-driven intent is strong and should be preserved.

## Search behavior

Search should eventually cover far more than routes. It should index and retrieve:

- pages and views
- settings and config keys
- related docs and one-pagers
- agent sessions and system components
- approval queue items
- audit events
- log tails and recent incident signatures
- saved exports or prior generated artifacts if the product later supports them

A particularly important future behavior is **search-to-context routing**: if a user searches for help or a setting, the main workspace can stay where it is while the right panel opens to the exact docs or snippet relevant to the query.

## Inline actions in search

Search results should not always just navigate. Some results should offer inline actions directly in the palette when the action is safe and obvious. For example, if the result is a known config flag, the palette could expose a toggle or “open snippet” action without forcing the user to leave context.

This should be implemented conservatively. High-risk actions should still route users to a confirmation or richer context panel, especially where approvals, security, or irreversible runtime changes are involved. That caution matches the project’s explicit emphasis on approval gates, auditability, and proof-oriented completion criteria.[file:352][file:374]

## Smart state search

A standout future goal is indexing some live runtime state into search so that users can discover operational problems with plain-language terms. If an agent is stuck, a queue is blocked, or a subsystem is failing, users should be able to search intuitive terms and be routed to the relevant live output.

Examples of future smart matching:

- “stuck” surfaces looped or long-running agents
- “approval blocked” surfaces pending guard queue items
- “routing disabled” surfaces routing config and recent validation errors
- “token issue” surfaces auth-related logs, claims, or ticket history

This is likely later-phase functionality because it depends on reliable indexing of live system state, but it is a high-value north-star capability.

## Copy for Agent framework

One of the strongest future product ideas is a first-class **Copy for Agent** framework. GoldenClaw should assume that users will often take a slice of state from the UI and paste it into an external reasoning LLM, another coding agent, or an internal assistant. That behavior should be supported explicitly instead of treated as an accidental workaround.

Every export should aim to package the smallest useful bundle of state in a consistent, prompt-ready markdown structure. A generalized future export payload might include:

- system state summary
- page or field context
- relevant schema or docs excerpt
- current config value or snippet
- approval result or runtime output
- optional user intent note

The export should privilege correctness and portability over pretty formatting.

## Export surfaces

The export framework should exist at multiple granularities:

### Section-level export
A persistent “Copy Context” action at the top of Docs and Config panels should package the current scope into a larger markdown block suitable for agent debugging.

### Selection export
When a user highlights text in logs, docs, config, or audit views, the UI should offer a floating “Copy for Agent” action that wraps the selected text in lightweight context metadata.

### Object-level export
Near form labels, tooltips, toggles, and schema-driven fields, a subtle export icon should allow copying just the field definition, current value, and expected syntax.

### Search-result export
In the command palette, keyboard shortcuts should allow copying a result’s schema/state bundle without navigating away.

Taken together, these make GoldenClaw behave less like a static dashboard and more like a debugging workbench for human-agent collaboration.

## Structured export format

Future exported markdown blocks should be standardized enough that agents can reliably parse them. A suggested structure:

```md
[Context]
Page: RouterGateway
Scope: gateway.auth.token_policy

[Current State]
enabled: true
provider: internal
...

[Schema / Rules]
Required fields:
- enabled: boolean
- provider: enum(internal, external)
...

[Runtime Output]
Last approval result: denied
Reason: token scope mismatch

[User Intent]
<user-provided note>
```

The exact schema can evolve, but the export format should remain simple, readable, and composable.

## Hover and peek interactions

The UI should support low-friction inspection without always requiring a full panel expansion. A future “peek” behavior could allow users to hold a modifier key while hovering over a field, setting, or search result to open a temporary floating preview of docs, config, or schema.

This is valuable because it reduces clicks and lets advanced users stay in flow. It also keeps the right panel from feeling like the only path to information.

Potential peek targets include:

- field schema
- docs blurb
- live config snippet
- recent validation error
- relevant log tail excerpt

## Main workspace expectations

The main pane should remain the canonical operational view. The future UI should avoid the trap of turning every page into a split-screen documentation wall. The main page should answer “what is this thing and what can I do here?” while the contextual bar answers “what do I need right now to understand or act safely?”

This distinction is important for preserving clarity. The UI must remain useful even when the right panel is closed.

## View-specific intentions

The following are future-intent directions for the planned top-level views already named in project status documents.[file:351]

### Workspace
The default home should summarize current system health, active sessions, priority alerts, quick actions, and recent agent activity. It should be the easiest place for a user to orient themselves after opening the app.

### RouterGateway
This view should make routing logic understandable and editable. It should expose policy, model/provider selection, heuristics, and routing fallbacks, with strong docs and copyable config because routing changes often require precise syntax and careful debugging.

### SwarmCommander
This view should focus on agent sessions, orchestration, queue state, and active operations. Logs, approval history, and “stuck-state” discovery should be especially strong here.

### MemoryVault
This view should make memory tiers, retrieval behavior, and node-level state understandable without overwhelming users. It should likely lean heavily on related-doc blurbs and schema-backed editing because memory systems are conceptually dense.

### SystemHealth
This view should provide live service status, telemetry, and diagnostics, but remain operationally interpretable rather than visually noisy. The command palette and right-panel logs/docs pairing should be especially effective here.

## Approval and audit surfaces

Security and approval flows should have a first-class presentation in the UI. The right panel’s Audit tab should eventually show not just whether something was approved or denied, but the payload diff, rationale, ticket chain, and related execution proof where available.

This is especially consistent with the project’s larger emphasis on categorical-superiority gates, audit integrity, and evidence-backed claims of completion.[file:352][file:374]

Approval-facing UX should favor:

- readable rationale text
- visible severity/state labels
- copyable payload and diff excerpts
- quick links to related config and docs
- easy transition from denial state to debugging context

## Logs as a first-class feature

Logs should not be buried in a dead-end diagnostics page. They should be reachable from search, from the right context panel, and from the objects or views they describe.

Longer term, live log surfaces should support:

- tailing current component output
- pinning a log stream to the current context
- jump-to-error or jump-to-recent-warning actions
- structured copy for external debugging
- lightweight filters by agent, route, or subsystem

This fits well with the live-state and operator-first design goal.

## Schema-driven UI direction

A durable architectural goal should be stronger coupling between UI forms, docs, config snippets, and validation. Ideally, these should derive from the same schema source or a tightly related metadata layer, so the UI does not drift into a state where field labels, docs, snippets, and accepted syntax all disagree.

Future implementation efforts should therefore prefer:

- schema-backed field definitions
- generated or semi-generated snippet templates
- reusable field metadata for docs blurbs
- consistent required/optional annotations
- validation messages that reflect real parser/contract expectations

This also makes future `.facts` generation easier because the relationship between UI claims and implementation claims becomes more explicit.[file:353]

## Search as onboarding

The command palette should double as an onboarding mechanism. A new user should be able to begin with search rather than understanding the entire navigation hierarchy. This is especially useful in a complex agent system where users may know what they want to accomplish but not which internal subsystem owns it.

Future onboarding behaviors could include:

- suggested searches on first open
- command examples grouped by prefix
- recent searches
- “popular tasks” shortcuts
- automatic surfacing of high-value docs when users land on new pages

## Search result design

Search results should be richly informative without becoming visually heavy. A good future result pattern might include:

- primary label
- small type badge (doc, config, queue item, session, action, log)
- short contextual subtitle
- inline affordance for open / peek / copy / toggle when appropriate
- source scope indicator (page, system, component, agent)

This allows the palette to become a real workspace rather than a glorified menu.

## Documentation strategy

The UI vision implies a documentation strategy, not just a widget set. Future docs intended for in-app use should be authored in layers:

1. **Blurb layer** — 1 to 5 lines, used in related-doc context cards.
2. **One-pager layer** — page- or setting-scoped operational README.
3. **Reference layer** — fuller canonical docs outside the compact operational UI.

Authors should assume that blurbs and snippets may become the most frequently consumed format because they are the easiest to use during debugging.

## Content authoring rules

Future docs and snippets intended for the UI should follow these rules:

- lead with what the setting or page does
- clearly separate required and optional fields
- include example syntax
- keep examples copy-safe
- avoid burying critical constraints deep in paragraphs
- favor short sections, bullets, and code blocks over long prose when used in the UI
- include one-line “when to use this” guidance

These rules exist because the UI is intended to serve users operating quickly, often under debugging pressure, and often with agent assistance.

## Human-agent debugging loop

A long-term product intention is to close the loop between UI state and external agent reasoning. A user should be able to copy structured context out of GoldenClaw, get back a proposed fix from an agent, and apply or compare that fix inside GoldenClaw with minimal translation overhead.

Future features that support this loop could include:

- global paste-dropzone handling for structured markdown blocks
- import-and-preview of suggested config changes
- diff view between current state and proposed agent patch
- “apply as draft” workflow for config or policy edits
- traceability that records whether a change originated from user edits or imported agent suggestions

This is advanced and likely post-MVP, but it is aligned with the product’s strongest differentiator.

## Global dropzone direction

You started outlining a global paste/dropzone concept, and that should be preserved as a future direction. The likely long-term behavior is that when the UI detects a structured pasted block, it can classify it as config, diagnostic context, agent recommendation, or importable patch and then route it appropriately.

Possible destinations:

- open a comparison modal
- pre-fill a form
- attach context to a support/debug session
- create a temporary draft config
- link the paste to the right docs and validation rules

This should be treated as an advanced future feature dependent on having a stable export format first.

## Clutter discipline

Because there are many powerful ideas here, future implementation should adopt a deliberate anti-clutter rule: no new persistent panel, badge, or inline affordance should be added without a clear answer to three questions:

1. What high-frequency user task does this accelerate?
2. Why can it not be solved by the command palette, right context panel, or existing page layout?
3. What will be hidden, collapsed, or simplified in exchange?

This discipline matters because the risk of success is a control surface that becomes too dense. The collapsed context-rail model is one of the main defenses against that risk.

## Progressive rollout

These intentions should not be treated as a single implementation milestone. They are better approached in layers.

### Layer 1 — shell and discipline
- stable app shell
- left nav + main pane + closable right rail
- consistent page titles and page-level docs hook points
- initial markdown viewer

### Layer 2 — contextual knowledge
- related-doc blurbs
- page-level one-pagers
- copyable config snippets
- logs and audit tabs in right panel

### Layer 3 — intelligent search
- global command palette
- prefix routing
- search-to-context opening behavior
- object/result type badges

### Layer 4 — agent collaboration
- Copy for Agent actions
- structured export blocks
- selection-based export
- object-level export

### Layer 5 — advanced interoperability
- two-way bound config editing
- peek windows
- smart live-state search
- global dropzone/import loop
- agent patch diff/apply workflows

This layering will make future facts and implementation plans easier to scope and verify.[file:353][file:352]

## Relationship to facts

This document is intentionally aspirational, so it should not be copied wholesale into `.facts`. Instead, future agents should mine it for discrete, testable claims and convert only in-scope items into draft facts. That approach matches the project’s documented rule that code is only valid when backed by explicit facts and later verified before being marked implemented.[file:353]

A good pattern for future agents is:

1. choose one narrow slice from this document
2. convert that slice into `@draft` or `@spec` facts
3. implement only that slice
4. verify with tests/manual checks
5. tag implemented only when reality matches the fact

## Candidate future fact themes

Good future `.facts` candidates derived from this document may include:

- app shell contains a collapsible right contextual rail
- each major page can register related-doc and config-snippet providers
- command palette supports typed search across routes, docs, and config keys
- config snippets are copyable and syntax-correct for the active scope
- docs blurbs exist for major views and render in the context panel
- audit panel can display approval rationale and payload diff for a selected item
- logs panel can tail live output for the selected component
- Copy for Agent action exports structured markdown for the active scope

These should only become formal facts when a specific phase chooses them.

## Non-goals for early implementation

To keep future phases disciplined, the following should generally be treated as non-goals until the foundation is ready:

- full natural-language search over every artifact with no schema/index strategy
- magical bi-directional editing without robust validation
- huge persistent multi-column layouts that crowd the main view
- auto-generated docs with no author review
- high-risk inline actions without confirmation or audit trails
- claiming “agent IDE” parity before export/import workflows are actually usable

This keeps the vision ambitious but honest.

## Implementation heuristics

When future agents interpret this document, they should bias toward:

- modular components over page-specific hacks
- schema reuse over duplicated field logic
- markdown-first docs content for portability
- copyability and accessibility as default requirements
- keyboard support in search, context rail, and export flows
- testable state transitions for context opening and routing behavior

## Final intention

The long-term goal is for GoldenClaw to feel like the easiest serious interface for operating, debugging, and configuring an agentic system. A user should be able to arrive with minimal knowledge, discover what matters, get trustworthy context, copy the right state to an external agent, and return with a fix path that the UI can explain and validate.

That direction is consistent with the project’s existing emphasis on explicit facts, phase-gated verification, and end-to-end proof over hand-wavy claims. This document exists so future work can build toward that product identity intentionally rather than drifting into a generic admin console.[file:353][file:352][file:374]
