# Branch Reconciliation — Resume / Next Step

> **Captured 2026-06-16 at ~96% session limit.** Picks up the push/PR work after the Tier 5
> Phases R/7–9 build completed. Read this first on resume.

## TL;DR — the decided next step

**Make `feature/tier5-agent-integration` the new trunk/base. Do NOT PR into or rebase onto
`stage3-hub-manager` (it is older/diverged and carries exposed secrets).** No PR of this branch is
needed — it *becomes* the base; future work branches off it and PRs back.

## What is already done (committed + pushed)

- Tier 5 Phases R/7a/7b-runbook/8/9a complete and committed (`dfc4f8a`…`feb00d4`); suite green
  (Tier 5 `tests/tier5/` 33/0; full 124/0 modulo the flaky out-of-scope KAME live test). See
  `docs/specs/TIER5_EXECUTION_SPEC.md`.
- **`origin/feature/tier5-agent-integration` pushed to `feb00d4`** (fast-forward, `184c7cf..feb00d4`).
  Repo is **PUBLIC** (`github.com/bon3head/CanonClaw`). Net-new commits secret-scanned clean.

## The topology finding (why we abandon stage3)

- `origin/stage3-hub-manager` (`52368bb`) and this branch diverged: feature is 138 commits ahead of an
  old fork point; stage3 is 76 commits ahead on its own line. **But that is a HISTORY difference, not a
  CONTENT one.**
- **Content proof:** `git diff origin/stage3-hub-manager HEAD -- src/ash-core/safety src/ash-core/contract
  src/ash-core/ash-lab` is **empty** — feature already contains all of stage3's `bash-parser` / `vault` /
  `contract` / `safety` / `ash-lab` work (equal or newer), PLUS Tier 5 + KAME.
- The **only** files on stage3 absent from feature are 4 junk/secret files:
  `.cookies_header.txt`, `.gemini/settings.json`, `newpaltz-models/.env`, `stack/.env`.
- ⇒ Making feature the trunk orphans **nothing of value**. Operator was right: this branch is the more
  complete line.

## 🔴 Security finding (act regardless of the base decision)

`origin/stage3-hub-manager` is a **public** branch with committed secrets: **`newpaltz-models/.env` and
`stack/.env`** (also `.cookies_header.txt`). These are exposed now. On resume: **rotate any keys in those
files** and **scrub/delete the stage3 branch** (or rewrite its history) so the secrets leave the public repo.

## Exact next steps (on resume)

1. **Pick the trunk name** (the one open question): keep `feature/tier5-agent-integration` as the
   permanent base, or rename it to `main` (cleaner) via `git branch -m` + push + repoint default. Operator
   said "clean up git history later," so keeping the name short-term is acceptable.
2. **Set the GitHub default branch** to the chosen trunk:
   `gh repo edit bon3head/CanonClaw --default-branch <trunk>`. (Consequential, outward-facing — confirm before running.)
3. **Retarget the three workflows** `on: branches:` from `stage3-hub-manager` → `<trunk>` and update the
   base name in `docs/specs/PROVISIONING.md`:
   `.github/workflows/{spec-staging-lint,test-quality-lint,promote-facts}.yml`. Small in-loop commit
   `chore(ci): retarget Tier 5 workflows to <trunk>`, then push.
4. **Operator makes the `facts-bot` GitHub App + branch rulesets** on `<trunk>` per
   `docs/specs/PROVISIONING.md` §2–4 (status checks = only `spec-staging-lint` + `test-quality-lint`).
5. **Scrub `stage3-hub-manager`** (security): rotate the leaked `.env` keys, then delete the remote branch
   (`git push origin --delete stage3-hub-manager`) or history-rewrite to remove the `.env`/cookies files.

## Do NOT

- Do **not** rebase feature onto stage3 (pulls in old code; operator rejected this).
- Do **not** force-push over `origin/stage3-hub-manager` blindly (it has unique-but-unwanted files; just
  retire it deliberately after rotating secrets).
- Do **not** push without fresh per-instance authorization (one-off "you may push" was for the feature
  branch + this reconciliation; re-confirm for default-branch + workflow pushes).

## Pointers
- `docs/specs/TIER5_EXECUTION_SPEC.md` — the /goal target (Phases 7–9 + adherence checks).
- `docs/specs/PROVISIONING.md` — App + ruleset runbook (update the trunk name in step 3 above).
- `SESSION_RESUME_PRIMER.md` — link this file from there on resume.
