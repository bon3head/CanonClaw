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
