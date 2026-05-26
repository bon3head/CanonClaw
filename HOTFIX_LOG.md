# HOTFIX_LOG

Audit trail of `[skip-tdd]` commit-message marker uses. Each entry is auto-appended by the commit-msg git hook (`.claude/hooks/commit-msg-hotfix-audit.sh`).

**Policy:** The `[skip-tdd]` marker is reserved for true production incidents / emergency fixes. Routine development MUST go through the full TDD pipeline. Reviewer MUST flag any `[skip-tdd]` use that does not have an associated incident.

**Format:**

```markdown
## <ISO 8601 timestamp> — [skip-tdd]
**Author:** <git config user.name>
**Files:**
  - <files in commit>
**Rationale:** <extracted from "Rationale:" line in commit message; "MISSING" if absent>
```

---

(Entries below this line.)

