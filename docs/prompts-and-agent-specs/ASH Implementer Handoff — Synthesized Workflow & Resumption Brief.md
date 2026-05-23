# ASH Implementer Handoff — Synthesized Workflow & Resumption Brief

**Generated:** 2026-05-21  
**Branch:** `stage3-hub-manager` (HEAD `eed6a3b`)  
**Audience:** Claude Code agent resuming autonomous implementation  
**Source documents synthesized:** `CURRENT_WORK_STATUS.md`, `work_status.md`, `AGENTIC_CONTRACT.md`, `AGENTS.md`, `ash-completion-spec.md`, `ash-spec-review.md`, `ash-spec-review-gaps.md`, `ASH-Audit-Gaps-Independent-Research-Brief.md`, `TEST_RESULTS_SUMMARY.md`, `README.md`, `FINAL_SUMMARY.txt`, all attached source code files

***

## PART 0 — HOW TO USE THIS DOCUMENT

This document is your **single authoritative handoff brief**. Read it top-to-bottom before writing a single line of code or running a single command. Each section is numbered and sequential. Do not skip sections.

**Execution contract (from `AGENTIC_CONTRACT.md`):**
- Every phase advances ONLY when **TDD GREEN PASS** and **`.facts` ALIGNMENT** both hold.
- Major-phase gate: dispatch an independent subagent review after Phase 8 (backend), Phase 9 (frontend), Phase 10 (docker).
- Success is not declared until: (1) `superpowers:verification-before-completion`, (2) full test suite GREEN, (3) all facts `@implemented` — **in that order**.
- The categorical-superiority E2E gate (`## ash categorical superiority — e2e` in `.facts`) runs **last** and must be fully green before any claim of completion.

***

## PART 1 — PROJECT COMPLETION STATE VERIFICATION

**Read this section before touching anything. Run every command listed. Do not proceed until all checks pass or are explicitly explained.**

### 1.1 Git State Check

```bash
# Run these from C:\PROJECTS\Loom-Dev\CanonClaw (or WSL2 equivalent)
git status
git log --oneline -10
git stash list
```

**Expected state (verified from last agent session):**
- Branch: `stage3-hub-manager`, synced with `origin/stage3-hub-manager`
- HEAD: `eed6a3b` — "docs: contextualize agent handoff and sync phase 2 status"
- Working directory: **clean** (no staged changes)
- Untracked files present (docs/outputs/ko-copies) — **these are research artifacts, not source, do not commit without review**

**The untracked files you will see — do not blindly `git add` these:**
```
.pi/
docs/ASH Audit Gaps — Independent Research Brief.md  ← research output
docs/ASH_MASTER_COMPENDIUM_v3.0.md
docs/GPT-GEMINI-VERIFICATION-report.md
docs/Gemini-Mathematical Verification of Claims.pdf
outputs/
src/ash-core/ko/index - Copy.md       ← stale copies, ignore
src/ash-core/ko/ko-compiler - Copy.md
src/ash-core/ko/ontology - Copy.md
src/ash-core/ko/types - Copy.md
```

### 1.2 Test Suite Verification

**This is the most important check.** The prior agent recorded 323 pass / 0 fail. Re-run and verify before any implementation:

```bash
# ASH Core (TypeScript/Bun)
bun test tests/ash tests/ui --reporter=junit > /tmp/ash-baseline.xml 2>&1
echo "Exit code: $?"

# Count passing tests — must be >= 323
grep -c 'testcase' /tmp/ash-baseline.xml || bun test tests/ash tests/ui 2>&1 | tail -5

# Hub Manager backend (if deps are installed)
cd stack/ai-hub-manager
python -m pytest tests/backend -q 2>&1 | tail -10
cd ../..

# Memory Stack
cd memory-stack
python -m pytest -q 2>&1 | tail -10
cd ..
```

**Accept criteria:**
- `bun test` exits 0, with ≥ 323 tests passing, ≤ 1 skipped (the GC-timing vault test is legitimately skipped)
- If `pytest` errors on collection (missing deps), that is **expected** — record and proceed to Part 2 Step 1
- If `bun test` shows < 323 passing or any unexpected failures, **STOP and investigate before proceeding**

### 1.3 Facts Ledger Check

```bash
# Read current spec state
facts list --section "bash-parser"
facts list --tags "spec" | head -40

# Check Phase 2 task completion status
facts list --section "phase2" 2>/dev/null || facts list --tags "bash-parser" | grep -E "@spec|@implemented"
```

**Expected state from `CURRENT_WORK_STATUS.md`:**
- Tasks 1, 2, 2b, 3 → `@implemented`
- Task 4 → `@spec` (written, not implemented — the subagent was dispatched but produced no output)
- Tasks 5, 6 → `@spec` or `@draft`

### 1.4 Source File Inventory (Phase 2 bash-parser module)

```bash
ls -la src/ash-core/safety/
# Should contain:
#   bashParser.ts          (Task 2 — DONE)
#   parse-result.ts        (Task 3 — DONE)
#   security-extract.ts    (Task 4 — MISSING, this is your next target)
#   fuzz-robustness.test.ts (Task 2b — DONE)
# These may exist in src/ash-core/bash-parser/ or src/ash-core/safety/ — check both:
ls -la src/ash-core/bash-parser/ 2>/dev/null
find src/ash-core -name "bashParser.ts" -o -name "parse-result.ts" 2>/dev/null
```

### 1.5 Read the Plan Before Implementing

```bash
# MANDATORY: read the Phase 2 plan before writing Task 4
cat docs/superpowers/plans/2026-05-18-bash-parser.md
# Also read the status file to confirm Tasks 2b and 3 are marked complete
cat docs/STATUS-2026-05-18-bash-parser.md
# And the CURRENT_WORK_STATUS
cat CURRENT_WORK_STATUS.md
```

***

## PART 2 — IMMEDIATE NEXT WORK: Phase 2 Task 4

**The last implementer agent was interrupted immediately after Task 3 was committed and a subagent for Task 4 was dispatched but produced no output. Task 4 has zero implementation artifacts.**

### 2.1 Task 4 Definition (from `CURRENT_WORK_STATUS.md`)

**Goal:** Implement `security-extract.ts` — the minimal AST consumer for security extraction.

**What to build:** Port `parseForSecurityFromAst` and its complete transitive closure from Claude Code's `ast.ts` and `parser.ts`. This function converts a `TsNode` tree (produced by `parseShellCommand` from Task 3's `parse-result.ts`) into a `SimpleCommand[]` structure.

**Hard constraints:**
- Strict verbatim port — do NOT mutate logic
- MUST NOT import `parseCommandRaw`, `parseForSecurity`, or `checkSemantics`
- Zero external npm imports
- Must compile under `tsconfig.json` (ESNext, `verbatimModuleSyntax`, `strict`, `noUncheckedIndexedAccess`)

### 2.2 Task 4 TDD Execution Protocol

Follow the same TDD model used for Tasks 1–3:

```bash
# Step 1: Write facts for Task 4 BEFORE writing code
facts add --section "bash-parser" --tag "spec" \
  "security-extract.ts exports parseForSecurityFromAst(root: TsNode): SimpleCommand[]"
facts add --section "bash-parser" --tag "spec" \
  "parseForSecurityFromAst handles all tree-sitter-bash node types used by the CC ast.ts port"

# Step 2: Write the test file RED-FIRST
# Target: tests/ash/bash-parser/security-extract.test.ts
# Verify it fails for the right reason before implementing

# Step 3: Implement src/ash-core/safety/security-extract.ts
# (or wherever bash-parser module lives per the plan)

# Step 4: Verify green
bun test tests/ash/bash-parser/security-extract.test.ts --watch

# Step 5: Run FULL suite — must stay green
bun test tests/ash tests/ui

# Step 6: Mark facts implemented
facts edit <task4-fact-id> --add-tag implemented

# Step 7: Stage files (user commits — do NOT commit yourself per work_status.md)
git add -f src/ash-core/safety/security-extract.ts
git add -f tests/ash/bash-parser/security-extract.test.ts
git add -f docs/STATUS-2026-05-18-bash-parser.md  # update task 4 to complete
# Note: docs/ is gitignored — requires -f per prior agent notes
```

### 2.3 Task 4 Step 1: Pin the Transitive Closure

Before writing any code, read the reference files to identify the exact functions to port:

```bash
# Find the CC source files in the plan
cat docs/superpowers/plans/2026-05-18-bash-parser.md | grep -A 20 "Task 4"

# The transitive closure to port consists of:
# From ast.ts:
#   - parseForSecurityFromAst(root: TsNode): SimpleCommand[]
#   - extractSimpleCommands(node: TsNode): SimpleCommand[]  (or equivalent walker)
#   - nodeToString(node: TsNode): string  (if needed)
# From parser.ts:
#   - Any helper called by parseForSecurityFromAst that does NOT include:
#     parseCommandRaw, parseForSecurity, checkSemantics

# Verify your understanding by listing what you intend to port
# and confirming with facts before writing code
```

***

## PART 3 — REMAINING PHASE 2 TASKS (After Task 4)

Do not skip ahead. Complete each task in order, TDD-first.

### 3.1 Task 5: `performance.test.ts`

**Goal:** Performance-shape test suite establishing parse-time baselines.

**Acceptance criteria (from plan):**
- `parseShellCommand` on a 1 KB command string completes in < 50ms (the timeout in `parse-result.ts`)
- `parseForSecurityFromAst` on a corpus of 100 golden fixtures completes in < 500ms total
- No allocation regressions vs. the baseline established in Task 1 oracle

```bash
# TDD protocol: write perf-shape tests first, assert they fail on missing impl,
# then prove they pass after Task 4 lands
# File: tests/ash/bash-parser/performance.test.ts
bun test tests/ash/bash-parser/performance.test.ts
```

### 3.2 Task 6: `index.ts` Public Surface + Integration

**Goal:** Create the public-surface barrel export for the bash-parser module.

```typescript
// src/ash-core/safety/index.ts  (or bash-parser/index.ts per plan)
// Must export exactly:
export { parseShellCommand, type ParseResult } from './parse-result';
export { parseForSecurityFromAst, type SimpleCommand } from './security-extract';
// Do NOT re-export internal tree-sitter types

// Integration test must verify the end-to-end chain:
// raw shell string → parseShellCommand → ParseResult.ok → parseForSecurityFromAst → SimpleCommand[]
```

### 3.3 Final: Whole-Phase Review

```bash
# Run full test suite one final time
bun test tests/ash tests/ui

# Run facts check for all bash-parser section facts
facts check --section "bash-parser"

# All facts must be @implemented — verify manually for any ? (manual) facts
# Promote remaining @spec to @implemented after verification

# Update CURRENT_WORK_STATUS.md to reflect Phase 2 complete
# Stage the status file for user commit:
git add -f docs/CURRENT_WORK_STATUS.md
git add -f docs/STATUS-2026-05-18-bash-parser.md
```

***

## PART 4 — THE RESEARCH ARTIFACT INTEGRATION (Critical Pending Work)

**This is the key synthesis the previous research agents completed but no implementer has yet applied.**

The multi-phase research pipeline produced:

1. `ash-completion-spec.md` — full implementation spec (CONDITIONAL GO)
2. `ash-spec-review.md` — adversarial audit with **2 CRITICAL BLOCKING items** unpatched
3. `ash-spec-review-gaps.md` — 20-gap meta-review
4. `ASH-Audit-Gaps-Independent-Research-Brief.md` — all 20 gaps answered with citations

**The spec (`ash-completion-spec.md`) must be patched with the 2 BLOCKING fixes before any bridge or Hub Manager work begins.** These are document edits, not code — but Claude Code will fail or create security holes without them.

### 4.1 BLOCKING Fix 1: Sandbox File Name Correction

In `ash-completion-spec.md`, every reference to `sandbox-containment.ts` must be replaced with `boundary-guard.ts`:

```bash
# Verify the actual file exists
ls src/ash-core/sandbox/
# Should show: boundary-guard.ts index.ts network-isolation.ts path-policy.ts types.ts
# sandbox-containment.ts does NOT exist — it's a test file in tests/ash/sandbox/

# Apply the fix to the spec
sed -i 's/sandbox-containment\.ts/boundary-guard.ts/g' \
  "docs/ASH_MASTER_COMPENDIUM_v3.0.md" 2>/dev/null || true
# The spec file is in outputs/ if tracked, or docs/ if untracked:
find . -name "ash-completion-spec.md" -exec \
  sed -i 's/sandbox-containment\.ts/boundary-guard.ts/g' {} \;
```

### 4.2 BLOCKING Fix 2: Ed25519 Public Key Bootstrap Subsection

Add section `II.2.1` to `ash-completion-spec.md` before any bridge implementation begins. This specifies how Bun writes `run/ash/bridge.pub` and how Python consumes it:

```typescript
// Bun side — src/ash-core/bridge/key-bootstrap.ts (NEW)
// Write Ed25519 public key at startup with O_CREAT|O_EXCL + chmod 0600
import { writeFileSync, chmodSync, mkdirSync } from 'node:fs';
import { generateEd25519KeyPair } from '../auth/jws';

const RUN_DIR = process.env.ASH_RUN_DIR ?? 'run/ash';
const BRIDGE_PUB_PATH = `${RUN_DIR}/bridge.pub`;

export function bootstrapBridgeKey(): { publicKeyPath: string; keyId: string } {
  mkdirSync(RUN_DIR, { recursive: true, mode: 0o700 });  // owner-only directory
  const { publicKey, privateKey } = generateEd25519KeyPair();
  const pubKeyDer = publicKey.export({ type: 'spki', format: 'der' });
  const keyId = crypto.randomUUID();
  
  // O_CREAT|O_EXCL — fail if file exists (prevent TOCTOU)
  try {
    writeFileSync(BRIDGE_PUB_PATH, pubKeyDer, { flag: 'wx', mode: 0o600 });
  } catch (e: any) {
    if (e.code === 'EEXIST') {
      // Key already exists from prior boot — load and verify
      return { publicKeyPath: BRIDGE_PUB_PATH, keyId: 'existing' };
    }
    throw e;
  }
  chmodSync(BRIDGE_PUB_PATH, 0o600);  // ensure mode regardless of umask
  return { publicKeyPath: BRIDGE_PUB_PATH, keyId };
}
```

```python
# Python side — stack/ai-hub-manager/backend/bridge/key_loader.py (NEW)
import os
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
from cryptography.hazmat.primitives.serialization import load_der_public_key
import inotify_simple  # optional: rotation watching

BRIDGE_PUB_PATH = os.environ.get("ASH_BRIDGE_PUBKEY", "run/ash/bridge.pub")

def load_bridge_public_key() -> Ed25519PublicKey:
    """Load Ed25519 public key written by Bun at startup. Fails closed."""
    with open(BRIDGE_PUB_PATH, "rb") as f:
        stat = os.fstat(f.fileno())
        # Enforce: file must be owned by ash uid, mode 0600
        if stat.st_uid != os.getuid():
            raise PermissionError(f"bridge.pub uid mismatch: expected {os.getuid()}, got {stat.st_uid}")
        if stat.st_mode & 0o077 != 0:
            raise PermissionError(f"bridge.pub permissions too permissive: {oct(stat.st_mode)}")
        return load_der_public_key(f.read())  # type: ignore[return-value]
```

### 4.3 MAJOR Fix 3: Handler Name Table (IV.4)

Before wiring the bridge dispatch router, document the 7 handler function names. Add this table to `ash-completion-spec.md` section IV.4:

| Router module | FastAPI file | Bridge handler function | Bridge method string |
|---|---|---|---|
| health | `backend/routers/health.py` | `async def health_snapshot() -> dict` | `health.ping` |
| engine | `backend/routers/engine.py` | `async def list_models() -> dict` | `engine.list_models` |
| routing | `backend/routers/routing.py` | `async def classify_request(body: dict) -> dict` | `routing.classify` |
| guard | `backend/routers/guard.py` | `async def create_run(body: dict) -> dict` | `guard.create_run` |
| memory | `backend/routers/memory.py` | `async def memory_collections() -> dict` | `memory.collections` |
| sequence | `backend/routers/sequence.py` | `async def create_sequence(body: dict) -> dict` | `sequence.create` |
| telemetry | `backend/routers/telemetry.py` | `async def get_metrics() -> dict` | `telemetry.metrics` |

Each `.py` router file must export a plain `async def` callable **separate from the FastAPI decorator** so both the HTTP router and bridge router can call it:

```python
# Pattern for every router — example: backend/routers/health.py
from fastapi import APIRouter

router = APIRouter(prefix="/api/v1/health")

# Extractable handler — callable by both FastAPI AND bridge dispatch
async def health_snapshot() -> dict:
    return {"status": "ok", "service": "ash-hub-manager"}

# FastAPI decorator wraps the callable
@router.get("/snapshot")
async def _http_health_snapshot() -> dict:
    return await health_snapshot()
```

### 4.4 MAJOR Fix 4: Loro CRDT Update Signatures (IV.11)

When implementing the CRDT/Loro layer (spec IV.11), every CRDT update must carry an `auth.jws` field signed with the issuing agent's session key. The `subgroup-vote.ts` primitive must reject unsigned or invalid-signature updates:

```typescript
// src/ash-core/orchestration/subgroup-vote.ts (NEW or PATCH)
import { verifyJws } from '../auth/jws';
import type { KeyObject } from 'node:crypto';

export interface CrdtUpdate {
  op: unknown;           // Loro operation payload
  agentId: string;
  timestamp: number;
  auth: {
    jws: string;         // Ed25519 JWS over {op, agentId, timestamp}
  };
}

export function validateCrdtUpdate(
  update: CrdtUpdate,
  trustedKeys: Map<string, KeyObject>
): boolean {
  const agentKey = trustedKeys.get(update.agentId);
  if (!agentKey) return false;  // unknown agent — reject
  try {
    const payload = verifyJws(update.auth.jws, agentKey) as any;
    // Verify payload matches update fields
    return (
      JSON.stringify(payload.op) === JSON.stringify(update.op) &&
      payload.agentId === update.agentId &&
      payload.timestamp === update.timestamp
    );
  } catch {
    return false;
  }
}
```

### 4.5 MAJOR Fix 5: Loro GC Bounded Schedule (IV.14)

When implementing the Loro CRDT integration, add an operational GC schedule:

```typescript
// src/ash-core/orchestration/crdt-gc.ts (NEW)
import type { Doc } from 'loro-crdt';

const GC_INTERVAL_MS = 10 * 60 * 1000;   // 10 minutes
const RSS_CEILING_MB = 192;               // trigger GC before hitting 512 MB cap
const ERRBACKENDBUSY_THRESHOLD_MB = 384; // return ERRBACKENDBUSY if GC lags this far

let lastGcMs = Date.now();

export function maybeRunGc(doc: Doc): { action: 'noop' | 'gc' | 'busy' } {
  const rss = process.memoryUsage().rss / 1_048_576;
  
  if (rss > ERRBACKENDBUSY_THRESHOLD_MB) {
    return { action: 'busy' };  // caller must return ERRBACKENDBUSY
  }
  
  const elapsed = Date.now() - lastGcMs;
  if (elapsed >= GC_INTERVAL_MS || rss > RSS_CEILING_MB) {
    // Loro v1.x GC / compaction API
    // Compact history to reduce tombstone accumulation
    try {
      (doc as any).gc?.();  // API as of loro-crdt ~1.x — verify against installed version
    } catch {
      // GC not available in this version — log and continue
    }
    lastGcMs = Date.now();
    return { action: 'gc' };
  }
  return { action: 'noop' };
}
```

***

## PART 5 — BRIDGE ENVELOPE PATCHES (From G1 Research Brief)

The research brief (`ASH-Audit-Gaps-Independent-Research-Brief.md`) identified that the bridge envelope in `ash-completion-spec.md` section II.3 has four cryptographic gaps. Apply these patches when implementing the bridge (after Phase 2 is complete):

### 5.1 JCS Canonicalization (G1a)

Replace `JSON.stringify` with RFC 8785 JCS canonicalization on **both** sides before signing/verifying:

```typescript
// Bun side — install: bun add canonical-json
import { canonicalize } from 'canonical-json';  // RFC-8785 compliant

// In bridge client (src/ash-core/bridge/client.ts):
const canonicalBody = canonicalize({
  body: req.body,
  traceid,
  issuedat,
  nonce,        // ← ADD THIS (see G1b)
  schemaid: 'ash.bridge.request.v1',
  method: req.method,
  sessionid,    // ← ADD THIS (see G1d)
});
const jws = signJws({ payload: canonicalBody, alg: 'EdDSA', kid }, privateKey);
```

```python
# Python side — install: pip install jcs
import jcs  # RFC 8785

# In bridge server verification:
canonical_body = jcs.canonicalize({
    "body": env["body"],
    "traceid": env["traceid"],
    "issuedat": env["issuedat"],
    "nonce": env["nonce"],
    "schemaid": env["schemaid"],
    "method": env["method"],
    "sessionid": env["sessionid"],
})
PUBKEY.verify(decode_jws_sig(env["auth"]["jws"]), canonical_body)
```

### 5.2 Replay Protection Nonce (G1b)

Add a `nonce` field (128-bit random) to every request envelope and a server-side replay cache:

```typescript
// In envelope construction (Bun):
const nonce = crypto.randomBytes(16).toString('hex');
// Include nonce in canonical body before signing
```

```python
# Python replay cache — in-memory with TTL (SQLite for persistence across restarts)
import time
_replay_cache: dict[str, float] = {}  # nonce → expiry_timestamp
REPLAY_TTL_S = 300  # 5 minutes

def check_replay(nonce: str, issued_at: str) -> bool:
    """Returns True if nonce is fresh and not replayed."""
    now = time.time()
    # Purge expired
    expired = [k for k, v in _replay_cache.items() if v < now]
    for k in expired:
        del _replay_cache[k]
    # Check skew (max 60s clock drift)
    issued = datetime.fromisoformat(issued_at).timestamp()
    if abs(now - issued) > 60:
        return False
    # Check replay
    if nonce in _replay_cache:
        return False
    _replay_cache[nonce] = now + REPLAY_TTL_S
    return True
```

### 5.3 Algorithm Pinning (G1c)

Both sides must reject any JWS/JWT whose `alg` header is not exactly `"EdDSA"`:

```typescript
// Bun side (src/ash-core/auth/jws.ts) — already partial, add explicit check:
export function verifyJws(compact: string, publicKey: KeyObject): unknown {
  const header = jwsHeader(compact);
  if (header.alg !== 'EdDSA') {    // ← ADD THIS CHECK
    throw new AuthError(`algorithm-confusion attack: expected EdDSA, got ${header.alg}`);
  }
  // ... rest of existing verification
}
```

```python
# Python bridge server:
def decode_jws(compact: str, pubkey: Ed25519PublicKey) -> dict:
    parts = compact.split(".")
    if len(parts) != 3:
        raise ValueError("malformed JWS")
    header = json.loads(base64.urlsafe_b64decode(parts + "=="))
    if header.get("alg") != "EdDSA":   # ← EXPLICIT CHECK
        raise ValueError(f"algorithm confusion: expected EdDSA, got {header.get('alg')}")
    # ... verify signature
```

### 5.4 JWS–A-JWT Binding (G1d)

Require that `auth.jws` and `auth.ajwt` share the same `kid` and `sessionid`:

```typescript
// In bridge client (Bun) — include sessionid in both tokens:
const sessionid = crypto.randomUUID();  // stable per session, stored in Bun.secrets
// Include sessionid in JWS payload AND ensure A-JWT carries matching sessionid claim
```

```python
# Python verification:
jws_claims = decode_jws(env["auth"]["jws"], PUBKEY)
ajwt_claims = decode_ajwt(env["auth"]["ajwt"])  # verify A-JWT separately
# Binding check:
if jws_claims.get("kid") != ajwt_claims.get("kid"):
    return ERR("ERRAUTH", "JWS/A-JWT kid mismatch")
if jws_claims.get("sessionid") != env.get("sessionid"):
    return ERR("ERRAUTH", "sessionid binding failure")
```

***

## PART 6 — HUB MANAGER PHASE 8 RESUMPTION (After Phase 2 Complete)

**Do not start Phase 8 until Phase 2 (Tasks 4–6 + whole-phase review) is finished and committed.**

From `work_status.md`, Phase 8.1 was interrupted mid-session. The exact state:

### 6.1 Phase 8.1 Completion (FastAPI Scaffold)

Three specific items were incomplete when the last session was interrupted:

```bash
# 1. Create the missing __init__.py
touch stack/ai-hub-manager/backend/routers/__init__.py

# 2. Wire health router into main.py
# Edit stack/ai-hub-manager/backend/main.py:
# ADD: from backend.routers.health import router as health_router
# ADD: app.include_router(health_router)

# 3. Install deps
cd stack/ai-hub-manager
python -m venv .venv
source .venv/bin/activate   # Linux/WSL2
# Windows: .venv\Scripts\activate
pip install --upgrade pip
pip install -r requirements.txt   # create this if missing — see spec I.1
pip install -e .

# 4. Run the test that was written but never executed
pytest tests/backend/test_app.py -x -v

# 5. Confirm red → green cycle (404 before router wired, 200 after)
```

### 6.2 Phase 8 Build Order (spec IV.3 → IV.9)

```
IV.1  ✅ Pin backend deps (requirements.txt)
IV.2  ✅ Pin Bun + add CI
IV.3  → Bridge transport (UDS client.ts + server.py)  ← NEXT after Phase 2
IV.4  → Wire bridge dispatch (router.py with named handlers per Part 4.3)
IV.5  → Memory-stack pytest + WAL pragmas
IV.6  → ELO router (elo-router.ts)
IV.7  → CRDT subgroup-vote (with signatures per Part 4.4)
IV.8  → Sandbox hook to backend Guard via bridge (use boundary-guard.ts NOT sandbox-containment.ts)
IV.9  → Vault zeroization bridge (Bun.secrets primary storage)
IV.10 → GC schedule for Loro (per Part 4.5)
IV.11 → Full integration test: KO → bridge → memory.ingest → memory.retrieve
```

### 6.3 Phases 8.2–8.6 (NOT STARTED)

In order:
1. **8.2** WebSocket telemetry (`ws/telemetry.py`) — push health + metrics + spend every 2s
2. **8.3** Memory router — `GET /api/v1/memory/nodes`, `PATCH /api/v1/memory/nodes/{id}`
3. **8.4** Routing router — `GET/PUT /api/v1/routing/config`
4. **8.5** Guard router — Redis approval queue, two-stage Action Guard (HITL)
5. **8.6** Swarm + engine routers

Each phase: write facts → write tests RED → implement → tests GREEN → `facts check` → `facts edit --add-tag implemented`.

***

## PART 7 — PHASES 9 AND 10 (DEFERRED — NOT STARTED)

Do not begin these until Phase 8 is complete and subagent review has passed.

### Phase 9: Vue 3 Frontend

Views to build: Workspace, RouterGateway, SwarmCommander, MemoryVault, SystemHealth.
- Vue only (not Nuxt). Dev via Vite.
- **Security baseline before writing any Vue code** (from G13 research brief):
  - Enforce CSP: `default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'`
  - Configure FastAPI `CORSMiddleware` with explicit origin: `http://127.0.0.1:3000` only
  - Add Vitest + vue-test-utils for unit tests, Playwright for E2E including HitlModal.vue
  - Zero existing Vue tests — this is a risk; write tests before any feature work

### Phase 10: Docker

Multi-stage Dockerfile, docker-compose wiring at port 8081, 512 MB memory cap on the Hub Manager container.

***

## PART 8 — PRODUCTION GAPS BACKLOG (Known, Deferred)

These are recorded in `work_status.md` under "Production Gaps" and in the research brief. They are **not blocking current Phase 2 or Phase 8 work** but must be addressed before the E2E gate:

| Gap | Source | Priority |
|-----|--------|----------|
| PostgreSQL (SQLite not fork-safe for multi-agent) | `work_status.md` | P2 — defer until multi-agent scale |
| Three-network isolation (llm-net/searxng-net/proxy-net) | `work_status.md` | P2 |
| BGE-M3 cross-encoder reranker | `work_status.md` | P3 (RAM-constrained, add on GPU) |
| `academic.py` (arXiv/PubMed/CORE/Semantic Scholar) | `work_status.md` | P3 |
| True SLM router (Qwen ~0.8B, 16 heuristic dims) | `work_status.md` | P3 |
| LGTM observability (Loki/Grafana/Tempo/Mimir/OTel) | `work_status.md` | P3 |
| Tiered memory (Semantic/Episodic/Procedural Qdrant) | `work_status.md` | P2 |
| Qdrant → usearch/hnswlib (512 MB budget violation risk) | G11 research brief | P2 — measure first |
| CI SHA-pinned Actions + artifact signing | G12 research brief | P2 (ship in next CI PR) |
| Landlock/seccomp policy (kernel ABI v4) | spec IV.9 / G3 | P2 |
| A-JWT key rotation (kid header + inotify watch) | G1d / spec II.2.1 | P2 |

***

## PART 9 — FACTS AND AGENTIC CONTRACT REMINDERS

```bash
# NEVER run bare facts check — always scope to section or tag
facts check --section "bash-parser"          # Phase 2 scope
facts check --section "hub-manager"          # Phase 8 scope

# NEVER remove a fact — only retag
# Wrong: facts delete <id>
# Right: facts edit <id> --add-tag superseded

# Lifecycle is strictly: @draft → @spec → @implemented
# Do not skip @spec. If you write code before writing facts, go back.

# User commits — you stage only:
git add <file>                    # tracked files
git add -f docs/<file>            # docs/ is gitignored, requires -f
# NEVER: git commit

# Commit policy from work_status.md:
# "User commits in batches — agent stages only (git add), never commits."
```

***

## PART 10 — CRITICAL NOTES FROM ALL PRIOR SESSIONS

1. **`docs/` is gitignored** — always use `git add -f` for any file under `docs/`. Same for `outputs/`.
2. **Bun FFI is explicitly NOT production** — `Bun.ffi` must never be imported. Use only: HTTP server, SQLite (`bun:sqlite`), `net.connect`/UDS, WebCrypto Ed25519, `Bun.secrets`.
3. **The `sandbox-containment.ts` file does not exist** — the real source is `boundary-guard.ts` in `src/ash-core/sandbox/`. Do not create a new file with the wrong name.
4. **Single-writer SQLite** — Bun and Python must NOT both write to the same SQLite file. Python is the sole writer; Bun reads via bridge. Enforce this in the bridge dispatch router.
5. **VRAM envelope** — RTX 3070 Ti, 8 GB VRAM, 32 GB RAM. Hub process budget: 512 MB RAM. Do not introduce Qdrant server dependencies without measuring RAM first; embedded alternatives (`usearch`, `hnswlib`) are preferred.
6. **Free inference only** — no paid API calls. All cloud models route through LiteLLM on port 4000. The `openrouter/free` meta-router must remain active; `enable_pre_call_checks: true` breaks it — keep OFF.
7. **Hydra JWT expires ~May 2026** — update `HYDRA_SESSION_TOKEN` in `stack/.env` before using Hydra GPU cluster.
8. **The `async def` + `asyncio.run()` deadlock** — documented in `work_status.md`. Pipelines use sync `requests` + `ThreadPoolExecutor`. Do not introduce `asyncio.run()` inside an existing event loop.

***

## PART 11 — EXECUTION CHECKLIST (Copy-paste into Claude Code session)

```
## Pre-flight (run before any implementation)
- [ ] git status → clean (no staged files)
- [ ] git log --oneline -3 → HEAD is eed6a3b
- [ ] bun test tests/ash tests/ui → ≥ 323 pass, 0 fail, ≤ 1 skip
- [ ] cat CURRENT_WORK_STATUS.md → confirms Task 4 is NOT STARTED
- [ ] cat docs/superpowers/plans/2026-05-18-bash-parser.md → read Task 4 definition
- [ ] facts list --section "bash-parser" → Tasks 1-3 @implemented, Task 4 @spec
- [ ] ls src/ash-core/safety/ → bashParser.ts + parse-result.ts present, security-extract.ts ABSENT

## Phase 2 Task 4
- [ ] facts add (write spec facts for Task 4)
- [ ] Write tests/ash/bash-parser/security-extract.test.ts RED
- [ ] bun test security-extract.test.ts → FAILS for right reason
- [ ] Implement src/ash-core/safety/security-extract.ts
- [ ] bun test security-extract.test.ts → ALL PASS
- [ ] bun test tests/ash tests/ui → still ≥ 323 pass (no regressions)
- [ ] facts check --section "bash-parser"
- [ ] facts edit → Task 4 facts @implemented
- [ ] git add -f (stage — do NOT commit)

## Phase 2 Tasks 5–6 (same TDD loop each)
- [ ] Task 5: performance.test.ts
- [ ] Task 6: index.ts public surface + integration
- [ ] Whole-phase review: full facts check + full test suite

## Before bridge work (after Phase 2)
- [ ] Apply BLOCKING Fix 1: boundary-guard.ts in spec (sed command in Part 4.1)
- [ ] Apply BLOCKING Fix 2: II.2.1 key bootstrap subsection (Part 4.2)
- [ ] Apply MAJOR Fix 3: handler-name table (Part 4.3)
- [ ] Apply MAJOR Fix 4: Loro CRDT update signatures (Part 4.4)
- [ ] Apply MAJOR Fix 5: GC bounded schedule (Part 4.5)
- [ ] Apply bridge envelope patches G1a-G1d (Part 5)

## Phase 8.1 completion
- [ ] Create backend/routers/__init__.py
- [ ] Wire health router into main.py
- [ ] pip install requirements.txt
- [ ] pytest tests/backend → RED → wire router → GREEN
- [ ] git add -f (stage)
```

***

## PART 12 — SESSION BOUNDARIES AND RATE-LIMIT PROTOCOL

If a rate limit or session interrupt occurs mid-task:

1. **Before stopping:** update `docs/CURRENT_WORK_STATUS.md` with exact task, step, and any partially written files.
2. **Stage all work-in-progress** with `git add -f` even if tests are not yet green (record this in the status file).
3. **Write a facts note** for any in-progress fact: `facts edit <id> --add-tag in-progress`.
4. **On next session resume:** read `CURRENT_WORK_STATUS.md` first, then run Part 1 verification before any implementation.

This protocol is already established — `CURRENT_WORK_STATUS.md` was written by the prior agent and records exactly this state.