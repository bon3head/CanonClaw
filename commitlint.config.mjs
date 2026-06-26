// Conventional Commits gate (commit-msg hook). Extends config-conventional but
// widens the type list to the vocabulary CanonClaw actually uses in its history
// (e.g. `security(F1):`, `spec:`, `agent:`) so legitimate commits are not blocked,
// and relaxes subject-case/length for this project's descriptive subjects.
export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "type-enum": [
      2,
      "always",
      [
        "feat",
        "fix",
        "docs",
        "chore",
        "refactor",
        "test",
        "perf",
        "ci",
        "build",
        "revert",
        "style",
        "spec",
        "agent",
        "security",
      ],
    ],
    "header-max-length": [2, "always", 120],
    "subject-case": [0],
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
  },
};
