# GEMINI WORKER PROMPT — ASH Environment Verification & Dependency Install

You are a mechanical execution agent. You do NOT make decisions, design choices, or implementation judgments.
Your only job is to run commands, capture output verbatim, and produce a structured report.
Every section below is a command block. Run it, paste the output, and move on.
Do not fix, interpret, or improvise anything. If a command fails, paste the error and continue to the next block.

---

## BLOCK 1 — Shell environment

```bash
source ~/.bashrc 2>&1 || source ~/.profile 2>&1 || echo "NO PROFILE LOADED"
echo "=== SHELL ===" && echo $SHELL
echo "=== USER ===" && whoami
echo "=== PWD ===" && pwd
echo "=== PATH ===" && echo $PATH
```

---

## BLOCK 2 — Tool versions

```bash
node --version 2>&1
bun --version 2>&1
python3 --version 2>&1
pip3 --version 2>&1
git --version 2>&1
```

---

## BLOCK 3 — Navigate to project

```bash
cd ~/workspace/CanonClaw 2>/dev/null || cd "$ASHPROJECT" 2>/dev/null || cd /mnt/c/PROJECTS/Loom-Dev/CanonClaw 2>/dev/null || echo "PROJECT NOT FOUND — STOP AND REPORT"
pwd
```

---

## BLOCK 4 — Git state

```bash
git branch --show-current
git status --short
git log --oneline -n 15
```

---

## BLOCK 5 — Untracked and staged files

```bash
git status
```

---

## BLOCK 6 — File tree (top 3 levels)

```bash
find . -maxdepth 3 -not -path './.git/*' -not -path './node_modules/*' -not -path './.venv/*' -not -path './outputs/*' -type f | sort | head -300
```

---

## BLOCK 7 — Confirm Task 4 existence

```bash
find . -maxdepth 5 -type f -name "*.ts" | xargs grep -l "parseForSecurityFromAst\|security-extract\|SimpleCommand" 2>/dev/null || echo "NO MATCH FOUND"
find . -maxdepth 5 -type f -name "security-extract*" 2>/dev/null || echo "NO FILE NAMED security-extract FOUND"
cat src/ash-core/ko/index.ts 2>/dev/null || echo "FILE NOT FOUND"
ls src/ash-core/ko/ 2>/dev/null || echo "DIRECTORY NOT FOUND"
```

---

## BLOCK 8 — ASH core test baseline

```bash
bun test tests/ash tests/ui 2>&1 | tail -30
```

Paste the full tail output including pass/fail counts.

---

## BLOCK 9 — Backend directory and pyproject

```bash
ls stack/ai-hub-manager/ 2>/dev/null || echo "DIRECTORY NOT FOUND"
cat stack/ai-hub-manager/pyproject.toml 2>/dev/null || echo "FILE NOT FOUND"
cat stack/ai-hub-manager/requirements.txt 2>/dev/null || echo "NO requirements.txt YET"
```

---

## BLOCK 10 — Create and activate Python venv

```bash
cd stack/ai-hub-manager
python3 -m venv .venv 2>&1
source .venv/bin/activate 2>&1
python --version
pip --version
```

---

## BLOCK 11 — Install backend dependencies

```bash
pip install --upgrade pip 2>&1 | tail -5
pip install fastapi uvicorn pydantic pydantic-settings redis fakeredis pytest pytest-asyncio pytest-cov httpx "qdrant-client>=1.9.0,<2.0" 2>&1
pip install -e . 2>&1 | tail -10
```

Paste complete output including any errors.

---

## BLOCK 12 — Verify imports

```bash
python -c "import fastapi, uvicorn, pydantic, pydantic_settings, redis, fakeredis, pytest, pytest_asyncio, httpx, qdrant_client; print('ALL IMPORTS OK')" 2>&1
```

---

## BLOCK 13 — Backend test collection

```bash
pytest tests/backend --collect-only -q 2>&1
```

Paste complete output.

---

## BLOCK 14 — Backend test run

```bash
pytest tests/backend -x -q 2>&1
```

Paste complete output including pass/fail counts and any errors.

---

## BLOCK 15 — Return to project root and run alias check

```bash
cd ~/workspace/CanonClaw || cd "$ASHPROJECT"
type ashenv 2>/dev/null && ashenv || echo "ashenv alias not available"
```

---

## BLOCK 16 — Capture any existing CURRENT_WORK_STATUS

```bash
cat CURRENT_WORK_STATUS.md 2>/dev/null || find . -name "CURRENT_WORK_STATUS.md" 2>/dev/null | xargs cat 2>/dev/null || echo "FILE NOT FOUND"
```

---

## BLOCK 17 — Capture bash-parser plan and status docs

```bash
find . -path '*/plans/*bash-parser*' -o -name '*bash-parser*' 2>/dev/null | head -20
find . -path '*/superpowers/plans/*' 2>/dev/null | head -20
cat docs/superpowers/plans/2026-05-18-bash-parser.md 2>/dev/null || echo "FILE NOT FOUND"
cat docs/STATUS-2026-05-18-bash-parser.md 2>/dev/null || echo "FILE NOT FOUND"
```

---

## YOUR OUTPUT FORMAT

After running every block above, compile a report with this exact structure.
Do not add commentary. Do not add recommendations. Do not skip any section.

---

### GEMINI WORKER REPORT

**Date:** [timestamp]
**Operator:** Gemini (mechanical worker)
**Purpose:** Handoff to Claude for implementation

---

#### ENV SUMMARY
- Shell:
- Node:
- Bun:
- Python:
- pip:
- Git:

#### PROJECT PATH CONFIRMED
- Path:
- Branch:
- Clean / dirty:

#### GIT LOG (last 15 commits — paste verbatim)

#### UNTRACKED FILES (paste git status verbatim)

#### TASK 4 STATUS
- `security-extract.ts` exists: YES / NO
- `parseForSecurityFromAst` found in any file: YES / NO — if yes, path:
- `src/ash-core/ko/` contents: [list files]

#### ASH CORE TEST BASELINE
- Command run:
- Pass count:
- Fail count:
- Skip count:
- Any errors (paste verbatim):

#### BACKEND DEPENDENCY INSTALL
- venv created: YES / NO
- pip install completed without error: YES / NO
- Any install errors (paste verbatim):
- All imports OK: YES / NO — paste import check output

#### BACKEND TEST BASELINE
- Collection result: OK / ERRORS
- Collection errors if any (paste verbatim):
- Test run pass count:
- Test run fail count:
- Test run errors (paste verbatim):

#### BASH-PARSER PLAN DOC
- Found: YES / NO
- Path:
- Task 4 section (paste verbatim if found):

#### BLOCKERS FOUND
List only — no interpretation:
1.
2.
3.

#### RAW OUTPUTS
Paste all block outputs below in order, labeled BLOCK 1 through BLOCK 17.