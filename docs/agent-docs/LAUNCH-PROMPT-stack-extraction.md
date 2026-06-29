# CANONCLAW — `stack/` EXTRACTION FROM LAPTOP VIA TAILSCALE SSH
**Claude Code launch prompt · extraction + integration pass · 2026-06-28**
**Branch: feature/tier5-agent-integration**

Paste this as the opening message of a fresh Claude Code session in `~/projects/CanonClaw`.

---

# ROLE & SCOPE

This is a **file extraction and integration pass**, not a research or implementation pass.

Single objective: bring `stack/` (the `ai-hub-manager` FastAPI + Vue 3 + inference
stack) from the laptop (`justinlaptop` via Tailscale) into the WSL repo under its
correct path, with a clean, organized commit history, while preserving all invariants.

No source edits to CanonClaw core. No `.facts` touches. No push without authorization.
No implementation work. This is a **data transfer + git integration** task only.

Use `sequentialthinking` for any non-trivial decision (path conflicts, merge strategy,
skip-worktree resolution). Open a ledger entry before starting. Hard stop at every
operator gate listed below.

---

# AUTHORITATIVE CONTEXT (read before acting)

**Laptop details (from `docs/canonclaw-direction/2026-06-27-CANONCLAW-CODE-PROVENANCE-BOM.md` §1):**
- Host: `justinlaptop` · Tailscale IP: `100.86.249.61` · OS: Fedora 44 Bluefin
- User: `justin`
- Repo path: `/var/home/justin/PROJECTS/Misc/LinkedInAntonio(GoldenClaw-ASH)`
- Branch on laptop: `stage3-hub-manager` · HEAD: `513cd18` (2026-05-21)
- `stack/` = `ai-hub-manager` (FastAPI backend + Vue 3 frontend + uv Python env)
- Laptop repo size: 7.3 GB total (caches, node_modules, .venv included — exclude all)

**WSL repo details:**
- Path: `~/projects/CanonClaw` · Branch: `feature/tier5-agent-integration`
- `stack/` is in HEAD (git-tracked) but **skip-worktree** → files absent from WSL disk
- The skip-worktree flag is why `stack/` is ungraphable and untestable in WSL currently

**SSH invocation (confirmed working per operator):**
```bash
tailscale ssh justin@justinlaptop
```
For non-interactive (rsync/scp): the same host alias works as the rsync target.

**⚠️ SECURITY INVARIANT — read before touching anything:**
The laptop's `.git/config` contains a **leaked plaintext GitHub PAT** (`ghp_…CYcK4Lm1U7`,
user `bon3head`). This PAT **must be revoked by the operator** before any git operation
that touches the laptop's remote config. The extraction below copies **files only** —
it does NOT clone, pull, or interact with the laptop's git remote. This is by design.
Confirm with operator that the PAT has been revoked before Phase 1 begins.

---

# PRE-FLIGHT VERIFICATION (run first, before any transfer)

```bash
# 1. Confirm working tree is clean
git status --short
# Expected: empty or only untracked files. No staged changes.

# 2. Confirm branch
git branch --show-current
# Expected: feature/tier5-agent-integration

# 3. Confirm stack/ is skip-worktree (not missing, just hidden)
git ls-files -v stack/ | head -5
# Expected: lines beginning with 'S' (skip-worktree flag)

# 4. Confirm Tailscale connection to laptop is live
tailscale ping justinlaptop
# Expected: pong from 100.86.249.61, latency < 100ms
# If not live: tailscale up  (then retry)

# 5. Confirm laptop SSH works non-interactively
tailscale ssh justin@justinlaptop "echo OK && ls /var/home/justin/PROJECTS/Misc/ | head -5"
# Expected: "OK" then a directory listing containing "LinkedInAntonio(GoldenClaw-ASH)"
```

**DONE_WHEN (pre-flight):** all 5 checks pass with expected output. If any fails, stop
and report — do not begin transfer.

---

# PHASE 0 — LEDGER OPEN + RECONNAISSANCE

Open the append-only ledger entry in
`docs/INDEX/2026-06-28-KG-ORGANIZATION-LEDGER.md` (append, do not overwrite):

```markdown
## stack/ extraction pass — 2026-06-28

- objective: transfer stack/ from laptop (justinlaptop) to WSL via Tailscale SSH + rsync
- pre-conditions: working tree clean, skip-worktree confirmed, Tailscale live
- security note: PAT revocation confirmed by operator (record date/time here)
- findings: (fill as work proceeds)
- commit: (fill after commit)
```

Then perform reconnaissance on the laptop's `stack/` before transferring anything:

```bash
# Map what's actually there — size and structure, excluding build artifacts
tailscale ssh justin@justinlaptop "
  cd '/var/home/justin/PROJECTS/Misc/LinkedInAntonio(GoldenClaw-ASH)' &&
  echo '=== stack/ top-level ===' &&
  ls -la stack/ &&
  echo '=== stack/ disk usage (excluding caches) ===' &&
  du -sh --exclude='node_modules' --exclude='.venv' --exclude='__pycache__' \
         --exclude='.pytest_cache' --exclude='dist' --exclude='build' stack/ &&
  echo '=== stack/ai-hub-manager/ structure ===' &&
  find stack/ -maxdepth 3 -not -path '*/node_modules/*' -not -path '*/.venv/*' \
    -not -path '*/__pycache__/*' -not -path '*/dist/*' -not -path '*/.git/*' \
    | sort
"
```

Also check git tracking status of `stack/` on the laptop side:

```bash
tailscale ssh justin@justinlaptop "
  cd '/var/home/justin/PROJECTS/Misc/LinkedInAntonio(GoldenClaw-ASH)' &&
  git log --oneline stack/ | head -10 &&
  echo '---' &&
  git status stack/ --short
"
```

Record findings in the ledger: exact subdirectories present, approximate clean size,
whether laptop's `stack/` has any uncommitted changes that would be lost.

**DONE_WHEN (Phase 0):** ledger entry open, structure mapped, no surprises.

---

# PHASE 1 — CLEAR SKIP-WORKTREE, PREPARE RECEIVE POINT

The skip-worktree flag tells git "this file is tracked but I don't want it on disk."
Remove it so git will manage the files normally after transfer:

```bash
# Remove skip-worktree from all files under stack/
git ls-files -v stack/ | grep '^S' | awk '{print $2}' | xargs git update-index --no-skip-worktree

# Verify the flag is gone
git ls-files -v stack/ | head -5
# Expected: lines beginning with 'H' (normal) not 'S'

# Check if git now wants to restore any files (it should show stack/ as deleted)
git status --short stack/ | head -10
```

After clearing skip-worktree, `git status` will show `stack/` files as "deleted" because
they were never on disk — that's correct and expected. The rsync in Phase 2 will
populate them.

**Do NOT run `git checkout stack/` yet.** That would restore the last-committed version
(which may be outdated relative to the laptop). The laptop's current state is what we want.

**DONE_WHEN (Phase 1):** `git ls-files -v stack/` shows no 'S' lines; `git status` shows
stack/ files as deleted/missing; no other files affected.

---

# PHASE 2 — TRANSFER VIA RSYNC OVER TAILSCALE SSH

Use rsync with the Tailscale SSH transport. Rsync is the correct tool here (not `scp`,
not `tailscale file send`) because:
- It excludes by pattern (node_modules, .venv, __pycache__, dist, .git)
- It is resumable if the connection drops
- It shows progress and preserves file permissions
- It is idempotent — safe to re-run

**Step 2a — Dry run first (mandatory):**

```bash
rsync -avzn \
  --rsh="tailscale ssh" \
  --exclude='node_modules/' \
  --exclude='.venv/' \
  --exclude='__pycache__/' \
  --exclude='.pytest_cache/' \
  --exclude='dist/' \
  --exclude='build/' \
  --exclude='.git/' \
  --exclude='*.pyc' \
  --exclude='*.pyo' \
  --exclude='.env' \
  --exclude='*.log' \
  --exclude='graphify-out/' \
  --exclude='.code-review-graph/' \
  "justin@justinlaptop:/var/home/justin/PROJECTS/Misc/LinkedInAntonio(GoldenClaw-ASH)/stack/" \
  "./stack/"
```

The `-n` flag is dry-run — prints what would transfer without transferring anything.
Review the output. Expected: source files from `stack/ai-hub-manager/` and its
subdirs. Not expected: `.git/`, `node_modules/`, `.venv/`, cache dirs.

If the dry run output looks correct (no surprising files, no `.git/` entries, no secrets):

**Step 2b — Live transfer:**

```bash
rsync -avz \
  --rsh="tailscale ssh" \
  --exclude='node_modules/' \
  --exclude='.venv/' \
  --exclude='__pycache__/' \
  --exclude='.pytest_cache/' \
  --exclude='dist/' \
  --exclude='build/' \
  --exclude='.git/' \
  --exclude='*.pyc' \
  --exclude='*.pyo' \
  --exclude='.env' \
  --exclude='*.log' \
  --exclude='graphify-out/' \
  --exclude='.code-review-graph/' \
  "justin@justinlaptop:/var/home/justin/PROJECTS/Misc/LinkedInAntonio(GoldenClaw-ASH)/stack/" \
  "./stack/"
```

Watch for any Tailscale authentication prompts — if one fires mid-transfer, the URL
will appear in the terminal. Visit it from any browser to re-authenticate.

**Step 2c — Post-transfer verification:**

```bash
# Confirm files landed
ls -la stack/
find stack/ -maxdepth 3 | sort | head -40

# Confirm no secrets transferred
grep -r "ghp_" stack/ --include="*.json" --include="*.yml" --include="*.yaml" \
  --include="*.env" --include="*.toml" 2>/dev/null
# Expected: zero matches. If any match: stop, report, do NOT commit.

# Confirm no .git dir transferred
ls stack/.git 2>/dev/null && echo "STOP: .git present" || echo "OK: no .git"

# Confirm node_modules and .venv excluded
ls stack/ai-hub-manager/node_modules 2>/dev/null && echo "STOP: node_modules present" || echo "OK"
ls stack/ai-hub-manager/.venv 2>/dev/null && echo "STOP: .venv present" || echo "OK"
```

**DONE_WHEN (Phase 2):** files present under `stack/`, no secrets, no `.git/`, no
build artifacts, no `node_modules/`, no `.venv/`.

---

# PHASE 3 — INSPECT TRANSFERRED FILES FOR SENSITIVE CONTENT

Before staging anything, do a targeted secret scan on the transferred files:

```bash
# Scan for common secret patterns
grep -rE "(ghp_|sk-ant-|sk-ant-api|ANTHROPIC_API_KEY|OPENAI_API_KEY|SECRET_KEY\s*=)" \
  stack/ --include="*.py" --include="*.ts" --include="*.js" --include="*.toml" \
  --include="*.yml" --include="*.yaml" --include="*.json" --include="*.env" \
  --include="*.md" 2>/dev/null | grep -v "\.example" | grep -v "# example"
# Expected: zero matches. Any match = STOP, report to operator before proceeding.

# Check for any .env files that slipped through
find stack/ -name ".env" -o -name "*.env.local" -o -name "*.env.production" 2>/dev/null
# Expected: zero. If found: review contents, then add to .gitignore before staging.

# Check for any hardcoded IPs or hostnames that should be env vars
grep -rE "100\.\d+\.\d+\.\d+" stack/ --include="*.py" --include="*.ts" 2>/dev/null
# Tailscale IPs should never be hardcoded in source. Report any matches.
```

If this scan is clean, continue. If not, stop and report — do NOT commit secrets.

Also add any newly discovered secret-bearing file patterns to `.gitignore` before
staging. Use `git check-ignore -v <file>` to verify they are excluded.

**DONE_WHEN (Phase 3):** zero secret matches, `.gitignore` updated if needed, scan
output recorded in the ledger.

---

# PHASE 4 — SMOKE TEST (BEFORE COMMITTING)

Verify the transferred stack is functional before locking it into commit history.
This is the "does it actually work" gate — discovering a broken transfer after commit
is more expensive than discovering it before.

```bash
# Python environment smoke test (do NOT use the laptop's .venv — build fresh)
cd stack/ai-hub-manager
uv sync                          # installs dependencies from pyproject.toml/uv.lock
uv run python -c "import fastapi; print('fastapi OK')"
uv run python -c "import pytest; print('pytest OK')"

# Run the backend unit tests (NOT e2e — those need live Qdrant/Redis which WSL may not have)
uv run pytest tests/backend -q --no-header 2>&1 | tail -10
# Record: N passed, N failed, N skipped

# Frontend smoke test
cd frontend
npm install           # installs from package-lock.json — reproducible
npm run build         # confirms the Vue 3 SPA builds without error
# Record: build success or failure + any errors
cd ../..             # back to repo root
```

If the backend tests show unexpected failures (beyond the known F1/F2 from the BOM
§3.1), record them in the ledger as open findings — they may reflect WSL vs laptop
environment differences (no live Qdrant/Redis in WSL). Do not block the commit for
environment-dependent failures that existed on the laptop.

**DONE_WHEN (Phase 4):** uv sync succeeds, backend unit tests run (pass count recorded),
frontend builds or fails with a known/documented reason. Findings in ledger.

---

# PHASE 5 — STAGE AND COMMIT (ORGANIZED HISTORY)

Commit history must be clean and traceable. Use three separate commits — not one
giant `git add .`:

**Commit 1 — backend source:**
```bash
git add stack/ai-hub-manager/backend/
git add stack/ai-hub-manager/pyproject.toml
git add stack/ai-hub-manager/uv.lock 2>/dev/null || true
git add stack/ai-hub-manager/Dockerfile 2>/dev/null || true
git add stack/ai-hub-manager/docker-compose*.yml 2>/dev/null || true
git add stack/ai-hub-manager/README.md 2>/dev/null || true
git status --short   # review what's staged — confirm only expected files
git commit -m "feat(stack): transfer ai-hub-manager backend from laptop via Tailscale

Source: justinlaptop stage3-hub-manager @ 513cd18
Transfer method: rsync over tailscale ssh (files only, no .git history merged)
Excludes: node_modules/, .venv/, __pycache__/, dist/, build/
Secret scan: clean (no PAT/API keys in transferred files)
WSL smoke test: uv sync OK; backend unit tests N pass / N fail (see ledger)

Co-Authored-By: Claude Opus 4.8 <claude@anthropic.com>"
```

**Commit 2 — frontend source:**
```bash
git add stack/ai-hub-manager/frontend/src/
git add stack/ai-hub-manager/frontend/public/
git add stack/ai-hub-manager/frontend/index.html
git add stack/ai-hub-manager/frontend/package.json
git add stack/ai-hub-manager/frontend/package-lock.json 2>/dev/null || true
git add stack/ai-hub-manager/frontend/vite.config.* 2>/dev/null || true
git add stack/ai-hub-manager/frontend/tsconfig*.json 2>/dev/null || true
git add stack/ai-hub-manager/frontend/playwright.config.* 2>/dev/null || true
git add stack/ai-hub-manager/frontend/vitest.config.* 2>/dev/null || true
git status --short   # review
git commit -m "feat(stack): transfer ai-hub-manager frontend (Vue 3 SPA) from laptop

Includes: src/, public/, index.html, package.json, vitest/playwright configs
Excludes: node_modules/, dist/
WSL smoke test: npm install OK; npm run build (result noted in ledger)

Co-Authored-By: Claude Opus 4.8 <claude@anthropic.com>"
```

**Commit 3 — tests + config + docs for stack:**
```bash
git add stack/ai-hub-manager/tests/
git add stack/ai-hub-manager/.gitignore 2>/dev/null || true
git add stack/ai-hub-manager/alembic.ini 2>/dev/null || true
# Any remaining stack/ files not yet staged:
git status --short stack/
# Review the unstaged list. Stage remaining legitimate files explicitly.
# Do NOT use git add stack/ (bulk) — stage by directory.
git status --short   # final review before commit
git commit -m "feat(stack): transfer ai-hub-manager tests and config from laptop

Includes: tests/backend/, tests/integration/, tests/e2e/, alembic config
Known test state from BOM §3.1: 204 pass / 5 fail / 3 skip on laptop baseline
F1: qdrant vector dim mismatch (1024 vs 2048) — env-dependent, not WSL-introduced
F2: redis maxmemory claim drift (512MB claim vs 2GB deploy) — config issue, not code

Co-Authored-By: Claude Opus 4.8 <claude@anthropic.com>"
```

After all three commits, verify the log:
```bash
git log --oneline -6
git show --stat HEAD
git status --short
# Expected: working tree clean after all three commits
```

**DONE_WHEN (Phase 5):** 3 clean commits in history, working tree clean, no unstaged
changes under `stack/`, log shows the three feat(stack) entries.

---

# PHASE 6 — POST-COMMIT INTEGRATION CHECKS

```bash
# 1. Confirm CRG still excludes stack/ (it should — denylist in .code-review-graphignore)
grep -n "stack" .code-review-graphignore
# Expected: stack/ is in the denylist. If not, add it — reference code is never in blast-radius.

# 2. Confirm graphify ignores are correct for stack/
grep -n "stack" .graphifyignore
# stack/ should be excluded from the default graphify run.
# It gets its own Graphify community pass later (Gate O-2, Ollama-gated).

# 3. Confirm existing CanonClaw tests are unaffected
bun test tests/scripts/ tests/tier5/ 2>&1 | tail -5
# Expected: same pass count as before this extraction pass. Zero regressions.

# 4. Update the ledger
# Append to docs/INDEX/2026-06-28-KG-ORGANIZATION-LEDGER.md:
# - transfer method used
# - commit SHAs
# - smoke test results
# - secret scan result
# - skip-worktree status
# - gate O-4 confirmed: skip-worktree arrangement resolved
```

**DONE_WHEN (Phase 6):** CRG denylist confirmed, graphify ignore confirmed, existing
tests still passing, ledger updated with all findings and commit SHAs.

---

# OPERATOR GATES (hard stops — do not proceed without explicit authorization)

**GATE A — Before Phase 1 begins:**
Operator must confirm the GitHub PAT (`ghp_…CYcK4Lm1U7`) has been **revoked** at
github.com/settings/tokens. The extraction does not touch the laptop's `.git/config`,
but this must be resolved before any git operation touches the laptop's remote. Do not
begin the skip-worktree removal until this is confirmed.

**GATE B — Before Phase 2b (live transfer) begins:**
Operator must review and approve the Phase 2a dry-run output. The dry run list must
show only expected source files — no `.env` files, no secrets, no `.git/`, no build
artifacts. If anything surprising appears in the dry-run, stop and discuss.

**GATE C — After Phase 3 (secret scan):**
If the secret scan finds any match — PATs, API keys, Tailscale IPs hardcoded,
`SECRET_KEY=` with real values — stop immediately. Report the finding. Do not commit.
Operator decides whether to redact and continue or abort.

**GATE D — After Phase 5 (commits landed):**
Before doing anything else with `stack/` (running its full test suite, wiring Ollama,
opening its Python services): operator explicitly authorizes the next step. The three
commits land cleanly; subsequent work (Gate O-2 Ollama wiring, Gate O-4 full resolution)
is a separate session.

**GATE E — Push:**
No `git push` at any point in this pass. The commits are local. Push requires fresh
operator authorization per the standing invariant.

---

# HARD INVARIANTS (unchanged from main pass)

- **Never touch `.facts` / `.facts.staging` directly.**
- **No Husky. No `git add -A`. No `git add .`.**
- **No `git push` without explicit authorization. No `--no-verify`.**
- **Do not relax TDD Guard. Do not attempt the WSL2 bun-shim fix.**
- **Stage explicit file lists only** — review `git status --short` before every commit.
- **One concern = one commit.** Backend / frontend / tests are three separate commits,
  not one bulk commit.

---

# WHAT NOT TO DO

- Do not `git merge` or `git cherry-pick` from the laptop's branch. The laptop's git
  history contains the leaked PAT in remote config — merging history is explicitly
  avoided. Files only via rsync.
- Do not run `uv run pytest tests/e2e/` in WSL — those tests require live Qdrant and
  Redis which are not running in WSL. Unit tests only for the smoke test gate.
- Do not `npm run dev` or start the FastAPI server — this pass is transfer + commit,
  not service startup.
- Do not rebuild the Graphify graph in this pass — that happens in Gate O-2 with Ollama
  once `stack/` is stable.
- Do not use `tailscale file send` — it is a one-way push that requires the receiver
  to `tailscale file get`, adds complexity, and does not support exclusion patterns.
  rsync over SSH is the correct tool.

---

# OVERALL DONE_WHEN

Three clean `feat(stack):` commits in `feature/tier5-agent-integration` local history.
Working tree clean. `stack/ai-hub-manager/` present on WSL disk with backend, frontend,
and tests. CRG denylist and graphify ignore confirmed. Existing CanonClaw tests unaffected.
Ledger updated. Gate O-4 (skip-worktree arrangement resolved) marked complete in the
Execution Frontier.

**This unlocks Gate O-2** (Ollama wiring to Graphify's why-layer) in the next session.
