> ⚠️ **CORRECTED 2026-06-15 (Opus 4.8) — read before following.** Step 2 below
> ("Mechanical Facts Staging" via `./scripts/openspec-to-facts.sh` writing
> `[SPECULATIVE]` lines into `.facts.staging`) is **UNSAFE and SUPERSEDED**. The
> `.facts`/`.facts.staging` schema is `@avcodes/facts` YAML (`label/id/command/tags`
> + staging adds `spec/staged_at/chronology`); raw `[SPECULATIVE]` / `## OpenSpec`
> lines **corrupt the ledger** (`parseStaging()` cannot read them) and bypass the
> Tier 5 trust model. The ONLY sanctioned writer is:
> `bun run facts:stage --id <id> --label "<claim>" --command "bun test tests/ash/<module>/<name>.test.ts" --tags "spec,<cluster>" --spec <existing-file>`.
> `openspec-to-facts.sh` has been rewritten to **preview-only** (it no longer writes).
> Authoritative integration: `openspec/config.yaml` rules +
> `docs/prompts-and-agent-specs/OPENSPEC_FACTS_INTEGRATION.md`. The same correction
> applies to the `..._ENRICHED.md` copy in `docs/claw-research/`.

# OpenSpec ↔ .facts Synergy: Chained Spec-Driven Development

## 1. Technical Rationale: Why we use OpenSpec in ASH
Standard agentic design fails because it's non-atomic. Agents tend to "code-crawl," losing the original spec intent as they fix implementation errors. 

**OpenSpec** provides an **Immutable Intent Snapshot**. Within the CanonClaw stack, OpenSpec is not just for planning; it is the **Input Generator** for the `.facts` ledger. It ensures that every line of code traces back to an approved architectural head.

---

## 2. Invocation Protocols & Tool Chain
Follow this chain exactly for any change exceeding 1 function:

### Step 1: Propose the Change
**Invocation:**
```bash
/opsx:propose "feature-name"
```
**Decision Rationale:** This creates `openspec/changes/feature-name/tasks.md`. These tasks are the **Atomic Unit of Truth**. We use this instead of manual checklists because it's machine-readable by both the agent and the CI bot.

### Step 2: Mechanical Facts Staging
**Invocation:**
```bash
./scripts/openspec-to-facts.sh <feature-name>
```
**Decision Rationale:** This bridges the gap between Layer 1 (Authoring) and Layer 2 (Ledger Pipeline). It mechanically extracts the `[ ]` tasks and puts them into `.facts.staging` as `[SPECULATIVE]`. 
**The Synergy:** The agent is now **Architecturally Committed**. The `protect-facts.sh` hook will now block any implementation that doesn't align with these staged Unit-of-Truth IDs.

### Step 3: Incremental Implementation
**Invocation:**
```bash
/opsx:apply
```
**Decision Rationale:** The agent implements tasks in the order defined in `tasks.md`. 
**Strict Synergy:** After every successful task, the agent MUST run:
```bash
bun run facts:promote <task-id>
```
This forces a **Verification Loop**. You cannot promote a fact if the `tdd-guard` or `rust-analyzer` diagnostics are failing.

---

## 3. Field Manual: Pitfalls & Resolutions

| Issue | Cause | Resolution |
|---|---|---|
| **`/opsx:verify` fails** | Tests didn't run. | OpenSpec's verify command is configured to run `bun test`. Ensure your tests are in `tests/`. |
| **Fact promotion blocked** | TDD Guard. | You are trying to promote a fact while other tests are failing. Fix the suite FIRST. |
| **`ENOENT` on `/opsx`** | Path drift. | We hardcoded the bunx path in `.claude/commands/opsx/` configs. Verify it points to `/home/justin/.bun/bin/bunx`. |

## 4. Hallucination Mitigation
The ASH Tripartite Validation (Spec ➔ Code ➔ Test) means that when an agent asks "What am I doing?", it looks at the `.facts` ledger, sees a `[SPECULATIVE]` entry, and knows that fact is linked to a specific line in an OpenSpec `design.md`. It cannot deviate from the spec without a high-friction "Fact Demotion," which acts as a semantic alarm for the user.
