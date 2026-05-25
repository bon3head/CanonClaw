# Fact Authoring Guide — ASH / CanonClaw

This guide provides the authoritative scaffold for adding well-formed entries to the `.facts` ledger. Following these rules ensures that our state remains mathematically stable, CI-guarded, and parseable by the automation engine.

> **Rule of Law:** If it's not in the ledger, it's not true. All development flows through the fact sheet.

---

## 1. Shape Selection (The Decision Tree)

A fact can take one of two physical shapes. Choose correctly based on the **nature of the claim**.

*   ### Shape A (YAML-ish) — The "Testable Fact"
    **Rule:** Use Shape A if the claim can be verified by a command (e.g., `bun test`, `pytest`, `grep`, or a CLI tool). This is the **preferred shape** for all implementation work.
    *   *Mechanism:* Verified automatically via `bun run facts:check`.

*   ### Shape B (Prose) — The "Definitional Fact"
    **Rule:** Use Shape B for domain definitions, architectural roadmaps, or high-level invariants that are verified by manual cross-reference.
    *   *Mechanism:* Verified by human/agent reading of the code.

> **CI enforcement:** When promoting a Shape A fact to `@implemented` in an
> in-scope cluster (currently `bash-parser`, `approval-gate`, `bridge`), the
> `command:` field is mandatory and its referenced test file must exist on
> disk. Enforced by `.github/workflows/facts-driven-tests.yml`. See
> `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md` §6 for details.

---

## 2. The Tag Taxonomy (Valid Tags Only)

### Lifecycle Tags (Mandatory)
Every fact **MUST** have exactly one of these (except for specific [gate, ...] gap entries, see Section 4).
*   `@draft` — Rough idea; needs refinement and atomization.
*   `@spec` — Precise and actionable; ready for TDD.
*   `@implemented` — True now; backed by code and tests.

### Project Tags (Compose as Needed)
Every fact **SHOULD** have at least one subsystem tag and **MAY** have 0–3 context tags.

*   **Safety/Security:** `gate`, `safety`, `boundary`, `escalation`, `supply_chain`, `injection`.
*   **Subsystem Tags:** `bash-parser`, `approval-gate`, `bridge`, `vault`, `identity`, `audit`, `plugins`, `hitl`, `engine`, `websocket`, `error_contract`.
*   **Context/Roadmap Tags:** `ash`, `e2e`, `memory`, `openclaw`, `performance`, `ui`, `docs`, `cognitive_drift`, `edge_case`, `decision_diffusion`, `deferred`, `v2`.

**Wall of Shame (Deprecated):** Do not use `security_failure` or `stability`. Merge these into `safety` or `edge_case`.

---

## 3. ID Guidance

*   **Rule 1:** If any sibling fact in the target section has an `id:`, your new fact **MUST** also have an `id:`.
*   **Rule 2:** Use stable, short, kebab-case identifiers (e.g., `k0c-n`, `bridge-v1`).
*   **Rule 3:** Once an `id:` is committed, **never change it**. It is the primary key for commit-message cross-references.

---

## 4. Section Placement (The Map)

Do not orphan facts in the "Root" section. Use this map to find the correct home:

| Intent | Section Path |
| :--- | :--- |
| **Audit/Gap Claims** | `## e2e_harness_gates` (Note: Lifecycle tag optional here) |
| **Safety/Boundary/Flywheel** | `## ash stage 2.x` |
| **Audit/Engine/Logging** | `## ash stage 6 — audit and state replay` |
| **Golden Path/Roadmap** | `## ash categorical superiority — e2e` |
| **UI/Frontend Roadmap** | `Hub Manager phases / GoldenClaw sections` |

---

## 5. Authoring Templates (Fill-in-the-Blank)

### Template: New `@spec` Shape A (Testable)
```yaml
- label: <Human-readable claim; be precise>
  id: <short-kebab-id>
  command: <shell command; exit 0 means true>
  tags: [spec, <subsystem>, <context>]
```

### Template: New `@spec` Shape B (Prose)
```markdown
- <Definitional statement about domain/architecture> @spec
```

### Template: New [gate, ...] Gap Entry
*Allowed only in `## e2e_harness_gates` or similar exception sets.*
```yaml
- label: "GATE: <Detailed description of the gap or requirement>"
  command: <test command; usually points to a non-existent test file>
  tags: [gate, <subsystem>, <context>]
```

---

## 6. Pre-Commit Checklist

Perform these checks before committing any `.facts` change:

- [ ] **Cardinality:** Does it have exactly one lifecycle tag? (Unless it's a [gate] gap entry).
- [ ] **Sourcing:** Is it in the correct section according to the Section Map?
- [ ] **Formatting:** Are YAML brackets `[]` and indentation (2 spaces) correct?
- [ ] **IDs:** Did you provide an `id:` if the section requires it?
- [ ] **Testability:** If it can be tested, is it Shape A with a `command:`?
- [ ] **Sync:** Did you run `bun run facts:sync`?
- [ ] **CI Pass:** Does `bun run facts:check` pass without errors?
- [ ] **Facts-Driven Tests:** Did you run `bun run facts:tests` locally and see all in-scope facts green?

---

## 7. Wall of Shame (Authoring Anti-Patterns)

1.  **Tag Sprawl:** Inventing new tags (e.g., `perf`) instead of using the taxonomy (`performance`).
2.  **Synonym Drift:** Using multiple tags for one concept (e.g., `security` and `safety`).
3.  **The Double-Lifecycle:** Putting `@spec` in the tags list *and* the prose line (Shape B only needs the suffix).
4.  **The Root Fact:** Adding facts to the file prefix instead of a named section.
5.  **Malformed YAML:** Missing colons or using tabs instead of spaces.
