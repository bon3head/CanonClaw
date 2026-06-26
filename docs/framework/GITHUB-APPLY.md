# GitHub Apply Runbook — Solo Dev OS

The in-repo framework artifacts (labels manifest, Sprint-Atom templates, CI workflows) are
committed. This runbook applies the **GitHub-side settings** that require `gh` auth / repo
admin. **The agent performs none of these without per-action authorization** (push policy).
Run them yourself when optimal: `gh auth login` first (repo + workflow + project scopes).

Repo: `bon3head/CanonClaw` · default branch: `feature/tier5-agent-integration`.

---

## 1. Labels (from `.github/labels.yml`)
```bash
# requires: yq (or adapt). Idempotent: create-or-update.
yq -o=json '.[]' .github/labels.yml | jq -c . | while read -r l; do
  name=$(jq -r .name <<<"$l"); color=$(jq -r .color <<<"$l"); desc=$(jq -r .description <<<"$l")
  gh label create "$name" --color "$color" --description "$desc" --force
done
```

## 2. Sprint-Atom board (GitHub Projects v2)
```bash
gh project create --owner bon3head --title "CanonClaw — Sprint Atoms"
# Add a single-select "Status" field with: Backlog · In Spec · In Progress · Blocked · Review · Done
# (Blocked = the parking-lot column for the Blocked Atom Protocol, docs/SOLO-DEV-OS.md.)
```

## 3. Secrets for the adversarial gate
```bash
gh secret set GROQ_KEY_1   # paste a FREE Groq key
gh secret set GROQ_KEY_2
gh secret set GROQ_KEY_3
```

## 4. Required status checks — ⚠️ CRITICAL ORDER OF OPERATIONS

> **⛔ DO NOT add `Quality Gate` / `Test Gate` / `Adversarial AI Review` to an ALL-PUSH ruleset
> or a "require status checks on every push" branch rule.**
>
> The `promote-facts` bot (`.github/workflows/promote-facts.yml`, Layer-4 trust boundary)
> **pushes directly** to the protected branch — it does NOT open a PR. A required check on an
> all-push rule can never complete on a direct push, which would **permanently block the only
> canonical-`.facts` writer** and silently brick fact ratification.
>
> Therefore:
> - Attach required checks to a **PR ruleset only** (i.e. "Require status checks to pass before
>   merging" on PRs into the protected branch). These three workflows are already `on:
>   pull_request` only (Amd-4), so they only ever produce check runs on PRs.
> - On any rule that **restricts direct pushes**, add the **`facts-bot[bot]` / GitHub-App
>   identity as a bypass actor**.

```bash
# PR-only required checks (adjust branch once you promote to main per ADR-0002):
gh api -X PUT repos/bon3head/CanonClaw/branches/feature%2Ftier5-agent-integration/protection \
  -f 'required_status_checks[strict]=true' \
  -f 'required_status_checks[checks][][context]=static' \
  -f 'required_status_checks[checks][][context]=test' \
  -f 'required_status_checks[checks][][context]=adversarial-review' \
  -F 'enforce_admins=false' \
  -F 'required_pull_request_reviews=null' -F 'restrictions=null'
# Then: Settings → Rules/Branches → ensure the facts-bot app is a bypass actor on any
# push-restriction rule. Verify a manual bot promotion still lands (see Verify step 9).
```

## 5. Verify the action SHA pins
The workflows pin `actions/checkout` and `actions/github-script` to commit SHAs with version
comments. Before enabling, confirm the SHAs resolve to the intended releases:
```bash
gh api repos/actions/checkout/git/refs/tags/v4.2.2 --jq .object.sha       # expect 11bd719...
gh api repos/actions/github-script/git/refs/tags/v7.0.1 --jq .object.sha  # expect 60a0d83...
```
If GitHub has re-tagged, update the pins.

## 6. Promote advisory gates to HARD (later, when green)
- **tsc:** once the repo is standalone-`tsc`-clean (add `@types/bun`; resolve TS6 `baseUrl`
  deprecation via `ignoreDeprecations` or `paths`-only), remove `continue-on-error` from the
  `tsc` step in `quality-gate.yml`.
- **Broad test suite:** once `tests/ash/safety/bash-parser/mirror.test.ts` is fixed (logged in
  `docs/CONTEXT.md`), remove `continue-on-error` from the broad-suite step in `test-gate.yml`.
