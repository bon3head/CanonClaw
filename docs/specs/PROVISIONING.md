# Tier 5 Phase 7b/9b — Live Provisioning Runbook (HUMAN CHECKPOINT)

> **This is the one human-gated checkpoint of the Tier 5 build.** Everything else is built and
> tested in-loop. These steps require a GitHub UI session + an authorized `git push`, so the
> autonomous `/loop` does **not** perform them. Do them once; record completion in the PR description.
>
> Prereq: Phase 7a is committed (`scripts/ci-promote-facts.ts` + `.github/workflows/promote-facts.yml`).
> Nothing here is reversible-free — read the whole runbook before starting.

---

## 0. Pre-flight

```bash
cd /home/justin/projects/CanonClaw
git log --oneline -5            # confirm the Phase 7a commit is present
bun test tests/scripts/ tests/tier5/ | tail -3   # expect all green
ls .github/workflows/           # promote-facts.yml + spec-staging-lint.yml + test-quality-lint.yml
```

The protected trunk for this epic is **`stage3-hub-manager`** (the workflows target it). `main` does
not exist yet; add it to the rulesets + workflow `branches:` lists deliberately when/if it is created.

---

## 1. Push the branch (requires explicit authorization)

The feature branch has never been pushed and is many commits ahead of origin. Pushing is **not**
something the agent does — you run it:

```bash
git push -u origin feature/tier5-agent-integration
```

Open the PR into `stage3-hub-manager`. The PR is what exercises the Phase 6 pre-merge gates
(`spec-staging-lint`, `test-quality-lint`); the Phase 7 bot runs only **after** merge.

---

## 2. Create the `facts-bot` GitHub App

Settings → Developer settings → GitHub Apps → **New GitHub App**.

| Field | Value |
|---|---|
| Name | `facts-bot` (the commit identity will be `facts-bot[bot]`) |
| Homepage URL | the repo URL (placeholder is fine) |
| Webhook | **Uncheck "Active"** (no events needed) |
| Repository permissions → **Contents** | **Read & write** (push promotion commits) |
| Repository permissions → **Issues** | **Read & write** (open needs-attention issues) |
| Repository permissions → **Actions** | **Read** |
| Where can this be installed? | **Only on this account** |

Create, then **Install** it on **this repository only** (not org-wide — bounds blast radius if the
key leaks).

---

## 3. Generate + store the App credentials

1. On the App's settings page, note the numeric **App ID**.
2. **Private keys → Generate a private key** → downloads a `.pem`. **NEVER commit this file**; store
   it outside git (e.g. your secrets vault).
3. In the repo: Settings → Secrets and variables → Actions:
   - **Variables → New variable:** `FACTS_BOT_APP_ID` = the numeric App ID.
   - **Secrets → New secret:** `FACTS_BOT_PRIVATE_KEY` = the **full PEM contents** (include the
     `-----BEGIN ...-----` / `-----END ...-----` lines).

These names match `promote-facts.yml` (`vars.FACTS_BOT_APP_ID`, `secrets.FACTS_BOT_PRIVATE_KEY`).

---

## 4. Branch rulesets

### Ruleset A — `tier5-hard-floor` (no bypass, applies to everyone incl. the bot)
Settings → Rules → Rulesets → New branch ruleset.
- **Enforcement:** Active · **Target:** `stage3-hub-manager` (+ `main` when it exists)
- **Rules:** Block force pushes ✓ · Restrict deletions ✓
- **Bypass list:** **EMPTY**

### Ruleset B — `tier5-pr-required` (bot bypasses for the post-merge promotion push)
- **Enforcement:** Active · **Target:** same as A
- **Rules:**
  - Require a pull request before merging ✓
  - Require linear history ✓
  - Require conversation resolution before merging ✓ (optional)
  - **Require status checks to pass ✓ — add ONLY the checks that exist on this branch:**
    - `spec-staging-lint`
    - `test-quality-lint`

    > Do **not** add `facts-consistency`, `facts-driven-tests`, `ash-core`, `hub-manager`, or
    > `bridge` — those workflows do **not** exist on this branch (`openspec/config.yaml`). `promote-facts`
    > is **post-merge**, so it is NOT a required PR check.
  - Require branches up to date before merging ✓
- **Bypass list:** add the **`facts-bot` App** (so its post-merge `[skip ci]` promotion push to trunk
  is not itself blocked by "require a PR").

---

## 5. Verify the loop end-to-end

1. With the PR open, confirm `spec-staging-lint` and `test-quality-lint` appear as checks and pass.
2. Merge the PR.
3. Watch **Actions → promote-facts**: it should run, and — if there were staged facts — push a commit
   `chore(facts): promote N fact(s) [skip ci]` authored by `facts-bot[bot]`.
4. Confirm **no recursion**: the bot's `[skip ci]` commit does not re-trigger `promote-facts` (GitHub
   skips it at the platform level; the `if:` guard is a backup).
5. Confirm the promoted entries appear in `.facts` with an `evidence:` block whose
   `promoted_by: facts-bot[bot]`.
6. (Negative path) If any staged fact fails re-verification, confirm a `needs-attention` issue opens
   with the failure output and the fact stays in `.facts.staging`.

---

## 6. Phase 9b — Live deliberate-break PR (do after Phase 9a is committed)

On a throwaway branch, introduce three intentional violations and open a PR into `stage3-hub-manager`:
1. A `.facts.staging` entry tagged `implemented` (must fail `spec-staging-lint`).
2. A SPEC stub missing required sections (must fail `contextlint` within `spec-staging-lint`).
3. A trivial test `expect(true).toBe(true)` (must fail `test-quality-lint`).

Confirm all three gates block the PR; confirm a clean, legitimate entry on a separate PR promotes
correctly post-merge. **Close the break PR without merging** and delete the branch. Then append the
Tier-5 GA note to `SESSION_RESUME_PRIMER.md`.

---

## 7. Operational notes

- **Key rotation:** if `FACTS_BOT_PRIVATE_KEY` leaks, revoke the App's key, generate a new one, update
  the secret. No code change required.
- **Bypass philosophy:** Layers 1–3 (local hooks) are soft/bypassable for velocity; **this** layer
  (the bot + rulesets) is the hard trust boundary. Any local `.facts` drift that slips past the hooks
  is overwritten by the bot's canonical post-merge push and remains visible in git history.
- **Success metric (CLAUDE.md §8.J):** over 30 consecutive PRs, zero `@implemented` facts whose command
  points at a non-existent file, is a trivially-passing assertion, or was promoted by a non-`facts-bot[bot]`
  identity. Tier 5 is GA when that holds.
