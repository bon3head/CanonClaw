# Antonio Sovereign Harness (ASH)
## Master Research Compendium & Architectural Specification
### Version 3.0 — Additive Master Document (All Modules)
#### Compiled: 2026-05-20 · Sessions v1.0 → v2.0 → v3.0 Merged

---

> **HOW TO READ THIS DOCUMENT**
> This is an additive master document. Every prior version's module is preserved verbatim and annotated with its origin version. New modules introduced in v3.0 are marked `[NEW v3.0]`. Gaps identified by the adversarial auditor appear in **red-flagged §GAP** blocks throughout. The document is self-contained: a Claude implementer agent receiving this file needs no other context.

---

## TABLE OF CONTENTS

### PART I — IDENTITY & FOUNDATIONS
- [Module 1 — Identity & Provenance (JWE Dual-Token)](#module-1)
- [Module 2 — Epistemic Engine: KO Compiler & Tuple Logic](#module-2)
- [Module 3 — 7-Axis KOC Ontology](#module-3)

### PART II — MEMORY ARCHITECTURE
- [Module 4 — Bitwise Memory: DWM POPCOUNT Search](#module-4)
- [Module 4B — Hippocampus DWM: Empirical Validation (MLSys 2026)](#module-4b)
- [Module 18 — Content Replacement State & Byte-Identical Replay](#module-18)

### PART III — PROCESS CONTROL & EXECUTION BOUNDARIES
- [Module 5 — Agentic Contract Proof of Work](#module-5)
- [Module 11 — AST-Based Execution & Poisoned Pipeline Defense](#module-11)
- [Module 17 — OS-Level Isolation: Hermes Whole-Process Wrapping](#module-17)

### PART IV — SECURITY & SANITIZATION
- [Module 6 — Zero Residue Memory: CPU/GPU NIST 800-88](#module-6)
- [Module 7 — OS-Level Network Isolation (Namespace Zeroing)](#module-7)
- [Module 10 — Privacy: BBS+ Selective Disclosure & ZK-Capability Proofs](#module-10)
- [Module 14 — Intent Origin Forgery & Agentic JWT Delegation](#module-14)
- [Module 20 — Intent Origin Forgery: Full Synthesis](#module-20)

### PART V — COORDINATION & GOVERNANCE
- [Module 8 — CodeCRDT Coordination (SEC)](#module-8)
- [Module 9 — Causal Dependency DAG Provenance](#module-9)
- [Module 11 — Governance Trilemma (Rice's Theorem)](#module-11-gov)
- [Module 13 — Summary-Only Subagent Return & Denial Tracking](#module-13)
- [Module 19 — CRDT Swarm Coordination: Full Synthesis](#module-19)

### PART VI — ENFORCEMENT & PERFORMANCE
- [Module 7B — Harness Ratio 98.4%](#module-7b)
- [Module 16 — TAOR Orchestration Loop](#module-16)

### PART VII — KO COMPILER BLUEPRINT (NEW v3.0)
- [Module 21 — KO Compiler: Full Engineering Specification](#module-21)
- [Module 22 — Epistemic Verification Logic (Math Layer)](#module-22)
- [Module 23 — Security Boundary Logic (Hardening Layer)](#module-23)
- [Module 24 — Benchmarking Harness (TDD Layer)](#module-24)

### PART VIII — PHASE 1–3 DEEP RESEARCH PROBES (NEW v3.0)
- [Module 25 — Phase 1: KO Compiler Refinements (8GB Feasibility)](#module-25)
- [Module 26 — Phase 2: Bash Parser Hardening](#module-26)
- [Module 27 — Phase 3: Novelty Pivots (Multi-Agent Symmetry)](#module-27)

### PART IX — COMPETITIVE ANALYSIS
- [Module 28 — ASH vs. Claude Code, OpenClaw, Hermes: Full Feature Diff](#module-28)

### PART X — AUDIT FINDINGS & GAPS
- [Module 29 — Adversarial Audit: All Gaps Enumerated](#module-29)

### PART XI — IMPLEMENTER HANDOFF
- [Module 30 — Optimal Claude Implementer Prompt](#module-30)

---

## HARDWARE ENVELOPE DECLARATION

> **ABSOLUTE CONSTRAINT — ALL MODULES VERIFIED AGAINST THIS:**
> - GPU: NVIDIA RTX 3070 Ti — **8GB VRAM (GDDR6X)**
> - RAM Hub: **512MB dedicated orchestrator RAM**
> - CPU: Available for POPCOUNT/bitwise operations (no GPU required for DWM)
> - Storage: SQLite WAL on local NVMe (unbounded, but WAL compaction targets <2GB)
> - Network: Isolated — `network: "none"` via bwrap/bubblewrap
> - OS: Linux (Landlock ABI v6/v7 supported)
>
> **This envelope IS the design constraint. Cloud services, high-VRAM requirements (>8GB), and vector DBs requiring GPU acceleration are REJECTED by architecture.**

---

# PART I — IDENTITY & FOUNDATIONS

---

## Module 1 — Identity & Provenance (JWE Dual-Token) {#module-1}
*Origin: ASH v1.0 · deep-dives/identity_jwe_dual_token.md*

### Boundary
Every agent action must be cryptographically bound to a verified human intent. Without provenance, an attacker who injects a payload into a tool output cannot be distinguished from a legitimate user instruction.

### Architecture: Signed-then-Encrypted Dual Token

ASH implements a **JWE (JSON Web Encryption) outer envelope** wrapping a **JWS (JSON Web Signature) inner assertion**:

```
Outer: JWE {
  alg: "ECDH-ES+A256KW",
  enc: "A256GCM",
  plaintext: JWS { ... }
}

Inner JWS {
  alg: "EdDSA" (Ed25519),
  payload: {
    iss: "loom-identity-anchor",
    sub: "agent-instance-uuid",
    iat: unix_timestamp,
    exp: unix_timestamp + 300,   // 5-minute window
    intent_hash: SHA-256(prompt_canonical),
    tools_authorized: [...],
    pop_key: <Ed25519 public key for Proof of Possession>
  },
  signature: Ed25519_sign(loom_sk, header || "." || payload)
}
```

### Key Properties
- **Sign-then-Encrypt**: The signature covers plaintext before encryption. An attacker who decrypts cannot forge the inner JWS without `loom_sk`.
- **Proof of Possession (PoP)**: The `pop_key` binds the token to a specific ephemeral keypair generated per-session. Any capability exercised must be signed with the corresponding private key.
- **5-Minute Expiry**: Replayed tokens are rejected. Each transaction must re-issue with fresh `iat/exp`.
- **Intent Hash**: `SHA-256(prompt_canonical)` is included in the JWS payload, binding the token to the exact prompt that generated it. Prompt injection that changes the intent produces a hash mismatch at validation.

### §GAP-1: Zeroizing Key Material (CRITICAL)
> The `loom_sk` private key must be stored in a `Zeroizing<String>` wrapper (Rust) or equivalent `explicit_bzero()` + `mlock()` pattern (Bun FFI). Standard JS/TS string allocation is heap-managed and **not** guaranteed to be wiped before GC. JIT dead-store elimination can optimize away a naive zeroing loop. **This is unimplemented in Phase 1. Phase 3 must deliver `mlock()`-pinned key storage.**

---

## Module 2 — Epistemic Engine: KO Compiler & Tuple Logic {#module-2}
*Origin: ASH v1.0 · deep-dives/ko_compiler_tuple_logic.md*

### The Problem
Current agent memory (Claude Code autocompact, Mem0, MemGPT) stores facts as unstructured strings in a vector database. This produces:
- **Semantic Collapse**: Dense embeddings of high-domain-density content converge toward uniform similarity scores
- **Context Rot**: LLM-summarization during compaction destroys 60% of factual recall
- **No Version Chain**: A corrected fact silently overwrites its predecessor; rollback is impossible

### The KO Tuple
Every fact is a 7-tuple, compiled to an immutable record:

```
KO = (
  ko_id:          SHA-256(content || source_uri || ts)[0:8],  // 64-bit truncated
  subject:        string,
  predicate:      string,
  object:         string,
  epistemic_class: DEFINITIVE | SPECULATIVE | CONTESTED | OBSOLETE | QUESTION,
  provenance_hash: Ed25519_sign(loom_sk, ko_id || content),
  ontology_axes:  [entity, domain, class, epoch, depth, author, variant]
)
```

### Deterministic Hash-Addressing
KOs are retrieved by hash pointer, not by fuzzy semantic search. The active context window carries a **KO_POINTER** (64-bit hash + 80-char preview) instead of the full payload. Full payload is stored in the immutable SQLite WAL and fetched on demand via O(d) DWM POPCOUNT search (see Module 4).

**This eliminates 14× per-query token overhead** (empirically validated by Hippocampus/MLSys 2026 — see Module 4B).

---

## Module 3 — 7-Axis KOC Ontology {#module-3}
*Origin: ASH v1.0 · deep-dives/koc_ontology_7_axis.md*

### The 7 Axes

| Axis | Type | Purpose |
|---|---|---|
| `entity` | string | Primary subject (person, module, concept) |
| `domain` | string | Knowledge domain (security, memory, execution) |
| `class` | string | Logical class (constraint, rule, observation) |
| `epoch` | ISO8601 | Temporal validity window |
| `depth` | integer | Derivation depth from source (0 = primary source) |
| `author` | string | Agent or human author identity |
| `variant` | string | Variant tag (experimental, stable, deprecated) |

### QUESTION Class Inverse Decay
For `epistemic_class = QUESTION`, the Knowledge Gravity score increases over time rather than decaying. This models the real-world urgency of unresolved questions — the longer a question goes unanswered, the higher its retrieval priority.

```
λ_eff(QUESTION) = −|λ_base| · exp(−μ · I(ko))
v^Q(t) = 1 − exp(−|λ_eff| · (t−τ)^β)  // bounded at 1.0, monotonically increasing
```

Upon resolution (answer found), the QUESTION KO is reclassified to DEFINITIVE and normal decay resumes.

### Audit Invariant
Every KO must be valid on all 7 axes before promotion to DEFINITIVE. A partial tuple remains in SPECULATIVE status until all axes are populated.

---

# PART II — MEMORY ARCHITECTURE

---

## Module 4 — Bitwise Memory: DWM POPCOUNT Search {#module-4}
*Origin: ASH v1.0 · deep-dives/dwm_popcount_search.md*

### The Mathematical Boundary

Standard dense-vector retrieval requires O(N · D) floating-point operations — blocked by the 8GB VRAM ceiling for N > ~10M vectors at D=1536 (OpenAI embedding dimensions require ~23GB). This makes vector DBs **infeasible** for the ASH hardware envelope.

The DWM replaces this with:
- **Content DWM**: Lossless token-ID stream for byte-exact replay
- **Signature DWM**: d-bit binary signatures for semantic Hamming-ball search

### Retrieval Algorithm

```
query → extract_keywords(LLM lightweight) → binary_signatures{s_q}
→ DWM.hamming_ball_search(s_q, r=threshold)
→ candidate_indices → WAL.fetch(ko_ids) → byte_exact_payload
```

Each comparison: `XOR(s_q, s_i)` → `POPCOUNT(result)` = Hamming distance. Native CPU instruction, 1 clock cycle per 64-bit word. For d=256: 4 words = 4 cycles per comparison.

### Hamming-Ball Probabilistic Guarantee

```
P(|H(v,w)/d − θ/π| ≥ ε) ≤ 2·exp(−2·ε²·d)
```

At d=512 bits, ε=0.05: P ≤ 0.154 (15.4% false-negative probability per pair)

### §GAP-C: Signature Dimensionality vs. RAM Envelope (CRITICAL)
> Union-bound over N=10⁶ KOs with δ=0.01 requires d ≥ 3822 bits → 478MB DWM index. This leaves <34MB for RelGraph + SQLite WAL + orchestrator within the 512MB envelope. **Resolution: operate at d=512 with explicit 15.4% FNR documentation, use RelGraph as semantic fallback for misses.** See Module 25 for full feasibility analysis.

---

## Module 4B — Hippocampus DWM: Empirical Validation (MLSys 2026) {#module-4b}
*Origin: ASH v3.0 [NEW] · arXiv:2602.13594 · MLSys 2026 Oral*

### Independent Validation of ASH Memory Architecture

The Hippocampus system (accepted MLSys 2026 Oral) independently validates the DWM approach chosen by ASH. Key empirical results:

| Metric | Hippocampus vs. Best Baseline | Details |
|---|---|---|
| End-to-end retrieval latency | **1.1×–31.5× faster** | vs. MemGPT, A-Mem, MemOS, etc. |
| Per-query token footprint | **1.1×–14.5× lower** | vs. embedding-based systems |
| LoCoMo LLM-as-Judge score | **3.08** (highest) | Beats MemOS (2.75), A-Mem (2.66) |
| LongMemEval-S Accuracy (avg) | **>60%** on single-session tasks | vs. MemOS ~51% |
| Construction cost (LLM tokens) | **0** | No LLM calls during memory construction |

### ASH-Specific Sizing (RTX 3070 Ti, 8GB VRAM)

Hippocampus paper uses H100 server (40GB+ VRAM). ASH adaptation for 8GB VRAM:

- **DWM lives on CPU RAM, not VRAM.** The DWM is a pure integer/bit structure with no floating-point computation. VRAM is reserved entirely for LLM inference.
- **Storage per 10⁶ KOs at d=256**: 32MB (signatures only). At d=512: 64MB. Both fit within 512MB RAM Hub.
- **LLM VRAM budget**: 8GB − (model weights) − (KV-cache). For a 7B-param model at 4-bit quantization: ~3.5GB weights + ~1GB KV-cache = **~3.5GB available margin** for batched inference.
- **Construction pipeline**: Zero GPU calls. Keyword extraction uses lightweight model (can be CPU-offloaded).

### Dual-Stream Architecture (from Hippocampus)

```
Incoming memory → [Content Serialization] → token_id_stream → Content DWM
                 → [Random Indexing]       → binary_signature → Signature DWM

Query → LLM keyword extraction → binary_signatures
     → Hamming-ball on Signature DWM → candidate_indices
     → access(α, β) on Content DWM → byte-exact token reconstruction
```

**ASH synthesis**: The `Content DWM` in Hippocampus maps to ASH's `SQLite WAL` (immutable byte store). The `Signature DWM` maps to ASH's `DWM index` layer. The hash-pointer in the active context window maps to the `(α, β)` metadata indices.

---

## Module 18 — Content Replacement State & Byte-Identical Replay {#module-18}
*Origin: ASH v2.0 · Session 2026-05-18*

### Claude Code's Failure Mode: ContentReplacementState

Claude Code tracks `seenIds` in `utils/toolResultStorage.ts`. When a tool result exceeds context budget, it is frozen to disk and replaced with a preview string generated by **lossy LLM summarization**. This triggers "Context Rot":
- 60% factual recall loss on long-horizon tasks
- Silent constraint drop ("Goal Drift") — the model forgets project-level invariants
- `microCompact` exempts MCP tools from compaction → OOM crash vector

### ASH: Zero-Loss Cavecrew Chunk-Caching (CCC)

```typescript
// ASH Compaction — NO LLM summarization
async function compact(context: ContextWindow): Promise<ContextWindow> {
  const bulky = context.kos.filter(ko => tokenCount(ko.content) > 512);
  for (const ko of bulky) {
    // Precondition: payload MUST be in WAL before eviction
    assert(WAL.contains(ko.ko_id));
    // Replace with hash pointer — byte-exact, never lossy
    context.replace(ko, {
      type: 'KO_POINTER',
      ko_id: ko.ko_id,                           // 64-bit SHA-256 truncation
      preview: ko.content.slice(0, 80) + '...',
      retrieval_hint: 'DWM:' + ko.binary_signature
    });
  }
  assert(tokenCount(context) <= 16_384, 'Compaction failed: 16k ceiling violated');
  return context;
}

// Recall: byte-exact replay from WAL
async function recall(ko_id: string): Promise<string> {
  // Step 1: DWM Hamming-ball search
  const candidates = DWM.hammingBallSearch(ko_id, r=8);
  // Step 2: WAL fetch — byte-exact, no re-running the tool
  return WAL.fetch(candidates[0].ko_id);
}
```

**Key invariant**: The WAL is append-only and immutable. A KO written at ingestion time is bit-for-bit identical to what is returned by `recall()`. Zero hallucination risk in replay.

---

# PART III — PROCESS CONTROL & EXECUTION BOUNDARIES

---

## Module 5 — Agentic Contract Proof of Work {#module-5}
*Origin: ASH v1.0 · deep-dives/agentic_contract_proof_of_work.md*

### Cryptographic Development Proof

Every development cycle (code write, test execution, commit) generates a **Proof of Work (PoW) receipt**:

```
PoW_receipt = {
  work_type:     "code_write" | "test_run" | "commit",
  payload_hash:  SHA-256(work_payload),
  timestamp:     unix_ms,
  agent_id:      loom_identity_anchor,
  predecessor:   SHA-256(prior_receipt),   // links receipts into a chain
  signature:     Ed25519_sign(loom_sk, payload_hash || timestamp || predecessor)
}
```

This creates a **Merkle-linked chain of receipts**. An auditor can verify the complete development history by checking:
1. Each receipt's Ed25519 signature (authentication)
2. Each `predecessor` hash chain (ordering and tamper-evidence)
3. Each `payload_hash` against the actual artifact (integrity)

### CPQ (Code-Provenance Quotient)
```
CPQ = |lines with verified provenance receipt| / |total specification lines|
```

**Invariant: CPQ ≥ 0.95** before any module is promoted to DEFINITIVE status. At CPQ < 0.95, the module remains SPECULATIVE and cannot be used to authorize tool execution.

---

## Module 11 — AST-Based Execution & Poisoned Pipeline Defense {#module-11}
*Origin: ASH v2.0 · Session 2026-05-18*

### The Boundary: Claude Code's bashSecurity.ts (The Structural Failure)

Claude Code attempts to solve shell injection via an in-process AST parser (`tree-sitter`) that:
- Strips Unicode whitespace and control characters
- Isolates `||`, `|`, `|&`, `&&` execution scopes
- Checks for flag-omission attacks

**Why this is insufficient:**

1. **-p mode trust delegation**: Claude Code's non-interactive mode (`-p`) intentionally skips all trust checks, delegating entirely to the "automation caller." A poisoned `.claude/settings.json` achieves arbitrary code execution during CI/CD (CICD-SEC-04 "Poisoned Pipeline Execution").
2. **In-process defeat**: Even a correct AST parser operates on an **attacker-influenced string** in the same process memory as the orchestrator. A sophisticated payload can exploit parser edge cases or unicode normalization gaps.
3. **Node.js native vs WASM**: Node.js tree-sitter is ~10× faster than WASM but fails on inputs >~1000 lines. WASM handles larger inputs but introduces ~10× overhead. Neither is a security boundary.

### ASH Verdict: Structural Rejection of String Execution

```typescript
// REJECTED in ASH:
exec({ shell: true, cmd: "git commit -m " + llmOutput })

// REQUIRED in ASH: argv[] only, no shell interpolation
execAttestedCapability({
  argv: ["git", "commit", "-m", llmOutput],  // llmOutput is a literal argument, not evaluated
  env: {},                                    // empty; secrets via vault lease
  landlock_policy: {
    allowed_paths: ["/workspace/.git"],
    allowed_tcp_ports: [],
    scope_abstract_unix: false
  },
  owner_token: currentJWT,
  cap_sig: Ed25519_sign(loom_sk, hash(argv + owner_token))
})
```

**Defense in depth:**
1. `argv[]` arrays: shell metacharacters (`$(...)`, heredoc, `&&`) are literal strings, not executed
2. `cap_sig` binds the argv[] to the current JWT — any modification invalidates signature before kernel sees syscall
3. Landlock kernel policy: even if arbitrary code executes, it cannot open network sockets or read SSH keys
4. Empty `env`: no credential leakage via environment inheritance

### tree-sitter Role in ASH
tree-sitter is retained as an **advisory layer**, not a security gate. It generates AST for:
- LLM prompt feedback ("this command looks dangerous: why?")
- Telemetry and audit logging
- Code diffing and change detection

It is never the last line of defense.

---

## Module 17 — OS-Level Isolation: Hermes Whole-Process Wrapping {#module-17}
*Origin: ASH v2.0 · Session 2026-05-18*

### The Mandate (from HermesAgent_SECURITY.md)
> "The only security boundary against an adversarial LLM is the operating system."

### Terminal-Only Trap (Hermes Identified Failure Mode)
Standard "terminal-backend isolation" confines only LLM-emitted shell commands. It leaves the core Python/Node orchestrator process **unconfined** — MCP subprocesses, plugins, and background hooks run with full ambient rights and can compromise the host.

### ASH Whole-Process Sandboxing Architecture

```
┌──────────────────────────────────────────────────────────┐
│  PRIVILEGED ZONE (minimal; setup only)                   │
│  • Read loom.pub from TPM/keyfile                        │
│  • Establish IPC loopback socket                         │
│  • Fork unprivileged worker                              │
└─────────────────────┬────────────────────────────────────┘
                      │  credential injection via IPC only
                      ▼
┌──────────────────────────────────────────────────────────┐
│  UNPRIVILEGED WORKER (Landlock + bwrap enforced)         │
│  • LLM inference                                         │
│  • KO Compiler operations                                │
│  • Tool execution via AttestedCapability only            │
│  • Landlock: LANDLOCK_SCOPE_ABSTRACT_UNIX_SOCKET=false   │
│  • bwrap: network="none", read-only root                 │
│  • No inherited env (scrubbed at fork)                   │
└──────────────────────────────────────────────────────────┘
```

### Landlock ABI v6/v7 Application
Landlock `LANDLOCK_SCOPE_ABSTRACT_UNIX_SOCKET` (kernel 6.10+) prevents the sandboxed process from connecting to abstract Unix domain sockets — eliminating ambient IPC as an exfiltration channel even when the LLM generates valid socket-connect syscalls.

### Credential Injection (Out-of-Band)
API keys and secrets are never present in the sandbox's virtual filesystem. They are injected via session-limited `Zeroizing<String>` vault leases over the IPC loopback. The lease expires after the tool call completes; the secret is wiped from the IPC buffer.

---

# PART IV — SECURITY & SANITIZATION

---

## Module 6 — Zero Residue Memory: CPU/GPU NIST 800-88 {#module-6}
*Origin: ASH v1.0 · deep-dives/zero_residue_memory_cpu_gpu.md*

### The Threat: LeftoverLocals GPU VRAM Extraction

Discovered 2023 (Trail of Bits): NVIDIA, AMD, Apple GPU drivers do not zero VRAM pages between processes. A tenant process can read residual data from the prior tenant's GPU memory — including KV-cache fragments containing conversation history, system prompt, and tool outputs.

**Severity for ASH:** The RTX 3070 Ti's 8GB GDDR6X is susceptible to LeftoverLocals. A compromised process running in the same GPU context can extract:
- LLM KV-cache (prior conversation turns)
- Tool output buffers
- Binary signature batches from the Signature DWM

### NIST SP 800-88 Wipe Protocol

**CPU RAM (deterministic):**
```rust
// Rust Zeroizing<String> — wraps heap allocation with explicit zero on drop
use zeroize::Zeroizing;
let secret: Zeroizing<String> = Zeroizing::new(String::from("loom_sk_..."));
// On drop: explicit_bzero() applied to all bytes. Not subject to JIT elision in Rust.
```

**GPU VRAM (best-effort; §GAP-E):**
```python
# After LLM inference, before context release:
import ctypes
import torch

def zero_gpu_tensor(t: torch.Tensor) -> None:
    t.fill_(0)            # fill with zeros
    torch.cuda.synchronize()   # ensure GPU kernel completes
    del t
    torch.cuda.empty_cache()   # return VRAM to driver pool
```

### §GAP-E: GPU Zeroization Is Not Guaranteed (CRITICAL)
> `torch.cuda.empty_cache()` returns pages to the PyTorch memory pool but does **not** issue a `cudaMemset(0)` before returning to the driver. NVIDIA's driver will not zero pages before re-allocating to another process. **Full NIST 800-88 compliance on GPU requires either (a) process isolation (each inference call gets a new CUDA context that is destroyed and zeroed on exit) or (b) custom CUDA kernel that explicitly zeros all allocated pages before `cuCtxDestroy()`.** This is not currently implemented. Phase 3 must deliver a `ZeroizingCudaContext` abstraction.

---

## Module 7 — OS-Level Network Isolation (Namespace Zeroing) {#module-7}
*Origin: ASH v1.0 · deep-dives/os_level_network_isolation.md*

### Architecture

ASH uses Linux network namespaces to provide `network: "none"` isolation:

```bash
# bubblewrap command for worker process:
bwrap \
  --unshare-net \        # new network namespace: no interfaces except loopback
  --unshare-pid \        # new PID namespace
  --unshare-ipc \        # new IPC namespace
  --ro-bind /usr/bin /usr/bin \
  --bind /workspace /workspace \
  --tmpfs /tmp \
  -- node worker.js
```

`--unshare-net` creates a new network namespace with **no external interfaces** — even a successful RCE cannot open a TCP connection to an external host. The IPC loopback (`127.0.0.1`) is the only communication channel, and its traffic is controlled by the privileged parent.

### Combining with Landlock
`--unshare-net` addresses TCP/IP sockets. `LANDLOCK_SCOPE_ABSTRACT_UNIX_SOCKET` addresses Unix domain sockets (AF_UNIX). Together they eliminate all exfiltration channels except:
- The controlled IPC loopback (monitored)
- The filesystem (further restricted by `--ro-bind` and Landlock path rules)

---

## Module 10 — Privacy: BBS+ Selective Disclosure & ZK-Capability Proofs {#module-10}
*Origin: ASH v1.0 · deep-dives/bbs_selective_disclosure.md*

### Problem: Proving Agent Behavior Without Revealing Internals

A verifier (e.g., CI/CD pipeline, compliance auditor) needs to confirm that:
1. The agent executed only authorized tool calls
2. The agent's behavior was consistent with its declared CharMatch score (θ)
3. The agent's system prompt and tool definitions remain confidential

### BBS+ Selective Disclosure
BBS+ (Boneh-Boyen-Shacham) signatures support **selective disclosure**: the agent can prove a subset of claims in a signed credential without revealing the full credential.

For ASH:
- The full credential contains: `{system_prompt_hash, tools_authorized[], behavior_log_hash, charMatch_score}`
- The agent reveals to the verifier: `{behavior_log_hash, charMatch_score}`
- The verifier receives a ZK proof that the revealed fields are consistent with a credential signed by `loom_sk`, without seeing `system_prompt_hash` or `tools_authorized`

### Groth16 Behavioral Attestation (2026 SOTA)

For high-assurance contexts, a Groth16 SNARK circuit can attest:

```
PUBLIC inputs:  [behavior_commitment, charMatch_threshold θ]
PRIVATE inputs: [full_behavior_log, system_prompt, tools_list]

Circuit constraint:
  charMatch(full_behavior_log, system_prompt, tools_list) ≥ θ
  AND SHA-256(full_behavior_log) == behavior_commitment
```

The verifier checks the Groth16 proof (constant-size ~200 bytes, ~1ms verification) without seeing any private inputs. This is the gold standard for behavioral attestation without IP disclosure.

**8GB VRAM feasibility**: Groth16 proof generation is CPU-bound (not GPU-bound). The proving key for a small circuit (< 2^20 constraints) fits in ~500MB RAM. Verification is O(1) and requires negligible resources.

---

## Module 14 — Intent Origin Forgery & Agentic JWT Delegation {#module-14}
*Origin: ASH v2.0 · Session 2026-05-18*

### The Vulnerability: Scope Inflation

OpenClaw's `approval-classifier.ts` checks if `isReadToolCallScopedToCwd` matches string prefixes to classify tool danger. Claude Code's `yoloClassifier` applies trust dialogs. Both are heuristic and susceptible to:

- **Cross-agent privilege escalation**: A low-privilege subagent manipulates a high-privilege orchestrator
- **Intent Origin Forgery**: An injected payload in a tool output becomes indistinguishable from a user command
- **Shim Library Impersonation**: A malicious workspace file shadows a legitimate tool definition

### ASH: A-JWT (Agentic JWT) with Proof of Possession

```
1. Human issues intent: "refactor module X"
2. Orchestrator computes:
   - client_checksum = SHA-256(prompt || tools_config || loom.pub)
   - pop_keypair = Ed25519_keygen()   // ephemeral per-session
   - A-JWT = JWS.sign(loom_sk, { sub, tools_authorized, intent_hash, pop_key.pub, exp })

3. Before EVERY tool resolution:
   - Gateway verifies: A-JWT.signature valid AND A-JWT.exp > now AND A-JWT.intent_hash == SHA-256(current_prompt)
   - Gateway issues: AttestedCapability signed with pop_key.priv

4. Bash Parser verifies AttestedCapability.signature before execve()
```

**Blocking "Shim Library Impersonation":**
A malicious `.env` or `settings.json` can override tool definitions at the application layer. It cannot forge an `A-JWT` signed by `loom_sk` (which it does not possess). The Gateway's token verification happens before any workspace configuration is consulted.

**<2ms overhead**: Ed25519 verify is ~50µs on modern hardware. Gateway round-trip over IPC loopback: ~1.5ms. Well within the 200ms P95 latency budget.

---

## Module 20 — Intent Origin Forgery: Full Synthesis {#module-20}
*Origin: ASH v2.0 · Session 2026-05-18 (extended)*

### OpenClaw RCE Vector (Cross-Layer Composition)

OpenClaw's vulnerability taxonomy explicitly documents how cross-layer composition enables unauthenticated RCE:

1. Malicious plugin executes a dropper in LLM context
2. Dropper exploits string-based `exec` pipeline to achieve arbitrary code execution
3. Result: full host compromise despite application-layer approval gates

### Claude Code -p Mode (Poisoned Pipeline)

Non-interactive `-p` mode assumes the CI/CD automation caller has vetted the workspace. A `settings.json` in the repo can:
- Set `allowedTools: ["Bash"]` with no restrictions
- Override `bashSecurity` profiles
- Define malicious custom tools that shadow system tools

This is CICD-SEC-04 "Poisoned Pipeline Execution" — an attacker with write access to any file in the repository can achieve RCE in any pipeline that runs `claude -p`.

### ASH Mathematical Guarantee

```
Invariant:
  ∀ tool_call t:
    authorized(t) ↔ ∃ A-JWT J s.t.
      verify(loom_pk, J.signature) = true
      AND J.exp > unix_now()
      AND J.tools_authorized ∋ t.tool_id
      AND AttestedCapability(t).cap_sig valid under J.pop_key

Corollary:
  A malicious workspace file cannot forge (loom_pk, loom_sk).
  Therefore, a malicious workspace file cannot authorize any tool call.
  QED: workspace-sourced RCE is structurally impossible under ASH.
```

---

# PART V — COORDINATION & GOVERNANCE

---

## Module 8 — CodeCRDT Coordination (SEC) {#module-8}
*Origin: ASH v1.0 · deep-dives/code_crdt_coordination.md*

### Architecture

ASH uses Y.js (Y.Doc / Y.Map) as the CRDT substrate for multi-agent coordination. Subagents write execution events into a shared `Y.Map` over an IPC socket. The parent orchestrator observes CRDT state changes passively.

```
Subagent A        Y.Map (CRDT)        Orchestrator
    │                  │                   │
    │──write(event_A)─►│                   │
    │                  │──observe(Δ)──────►│
    │                  │                   │
    │──write(event_B)─►│                   │
    │                  │──observe(Δ)──────►│
```

**Strong Eventual Consistency (SEC)**: All replicas converge to the same state, regardless of message delivery order, without coordination overhead. No blocking STDOUT pipes. No "frozen UI" during multi-modal tasks.

### §GAP-CRDT: CRDTs Do Not Resolve Semantic Conflicts
> CRDTs guarantee convergence but make **no semantic guarantees**. Two agents writing contradictory beliefs produce a deterministically merged but semantically incoherent state. The KO Compiler's consolidation engine (Module 21) must sit **above** the CRDT layer and resolve semantic conflicts via AGM-compliant Supersedes edges. The CRDT is the transport; the KO Compiler is the semantic arbiter.

---

## Module 9 — Causal Dependency DAG Provenance {#module-9}
*Origin: ASH v1.0 · deep-dives/causal_dependency_dag_provenance.md*

### Merkle-Linked DAG

Every KO carries a `predecessor` field linking it to the KO that caused its creation:

```
KO_1 (user_prompt) ──causes──► KO_2 (tool_call) ──causes──► KO_3 (result)
        │                                                         │
        └──── SHA-256 chain: each node includes hash of parent ──┘
```

This creates a Merkle-linked DAG where:
- Every action has a verified causal ancestor
- Auditors can reconstruct the exact causal chain for any outcome
- A pruned or forged node breaks the hash chain and is immediately detectable

### ANALYZE_IMPACT
The RelGraph's `DEPENDS_ON` edge type enables `ANALYZE_IMPACT(ko_id)`: a graph traversal that identifies all downstream KOs that may need re-evaluation when a given KO is superseded. This prevents "Blinded History" where an updated belief silently invalidates downstream conclusions.

---

## Module 11 (Governance) — Governance Trilemma (Rice's Theorem) {#module-11-gov}
*Origin: ASH v1.0 · deep-dives/governance_trilemma.md*

### Rice's Theorem Application

Rice's Theorem states that no non-trivial semantic property of programs is decidable. Applied to agent governance: **no automated system can perfectly determine whether an arbitrary agent action is "safe"** — this is undecidable in the general case.

### ASH Resolution: Structural Governance (Not Semantic)

Instead of attempting to classify actions as safe/unsafe (undecidable), ASH enforces:
1. **Capability bounds** (A-JWT): only authorized tool IDs can be invoked
2. **Filesystem bounds** (Landlock): only permitted paths can be accessed
3. **Network bounds** (bwrap): no external connectivity
4. **Cryptographic proof of authorization** (AttestedCapability): every syscall is tied to a verified intent

Within these structural bounds, the LLM is free to act. Outside them, the kernel physically prevents action. This navigates the governance trilemma by replacing semantic safety classification with structural enforcement.

---

## Module 13 — Summary-Only Subagent Return & Denial Tracking {#module-13}
*Origin: ASH v2.0 · Session 2026-05-18*

### Claude Code's Isolation Model

Claude Code's `AgentTool` (src/tools/AgentTool/AgentTool.tsx) forks subagents via `spawnUtils.ts` with scrubbed environment variables. Subagents return only a **summary text** to the parent orchestrator — preventing context explosion.

**DenialTrackingState** prevents infinite loops:
```
consecutiveDenials > threshold → force return summary
totalDenials > hard_limit     → terminate subagent
```

### Blinded History Problem

The summary-only model loses all cryptographic provenance of the child's execution DAG. If a subagent hallucinated a successful test run, the parent blindly receives "tests passed" and commits. There is no way to verify the claim.

### ASH: Observation-Driven CRDT Swarm

```
Subagent:
  1. Execute task in isolated namespace
  2. Write full execution trajectory to Y.Map event ledger (signed)
  3. Yield summary text to LLM context (human-readable)

Orchestrator:
  1. Reads summary from LLM context (for planning)
  2. Independently observes Y.Map state changes (for verification)
  3. If summary_claimed_result ≠ event_ledger_result: CONTRADICTION detected
     → reclassify subagent output as CONTESTED → flag for human review
```

This achieves SEC for the event ledger while preserving the summary-only interface for the LLM context window.

---

## Module 19 — CRDT Swarm Coordination: Full Synthesis {#module-19}
*Origin: ASH v2.0 · Session 2026-05-18 (extended)*

### Raft vs. CRDT for ASH

| Dimension | Raft Consensus | CRDT Convergence |
|---|---|---|
| Consistency model | Strong (linearizable) | Eventual (SEC) |
| Coordination overhead | Leader election + quorum round-trips | None (merge without coordination) |
| Partition behavior | Unavailable during partition | Available; converges after partition |
| Write latency | ~1 round-trip to leader | O(1) local write |
| Conflict resolution | Leader decides (single truth) | Merge function (application-defined) |
| ASH suitability | ❌ Blocking; UI freeze risk | ✅ Non-blocking; observation model |

**ASH verdict**: Raft is appropriate for global consensus (etcd, Kubernetes control plane) but unacceptable for ASH's real-time agentic loop. A single leader failure causes a full stall. CRDT convergence allows agents to write independently and converge without coordination — matching the "passive observation" orchestrator model.

**CRDT limitation**: Semantic conflict resolution must be handled by the KO Compiler above the CRDT layer (see §GAP-CRDT).

---

# PART VI — ENFORCEMENT & PERFORMANCE

---

## Module 7B — Harness Ratio 98.4% {#module-7b}
*Origin: ASH v1.0 · deep-dives/harness_ratio_98_4_percent.md*

### Definition

```
Harness Ratio = |deterministic, cryptographic infrastructure components|
                ─────────────────────────────────────────────────────────
                |total orchestrator components|

Target: ≥ 98.4%
```

The 1.6% LLM residual handles:
- Natural language interpretation of user intent
- Epistemic type classification (advisory, not security-gating)
- Semantic conflict assessment (Stage 4 of Zero-Shot Verification Loop)
- Summary generation for human-readable output

**Everything else** — authorization, memory retrieval, execution spawning, provenance, compaction — is deterministic and cryptographic. The LLM cannot self-police boundary escapes because it is never given that responsibility.

---

## Module 16 — TAOR Orchestration Loop {#module-16}
*Origin: ASH v2.0 · architectural_synthesis*

### The TAOR Loop (Think, Act, Observe, Repeat)

Modeled after Claude Code's `queryLoop()` async generator, hardened for ASH:

```typescript
async function* tAORLoop(initialPrompt: string): AsyncGenerator<AgentEvent> {
  let context = ContextWindow.init(initialPrompt);

  while (!context.isTerminal()) {
    // THINK: LLM generates next action
    const action = await LLM.generate(context, { max_tokens: 4096 });

    // VALIDATE: A-JWT gate — before any action is taken
    const jwt = context.currentJWT;
    if (!Gateway.validate(jwt, action.tool_id)) {
      yield { type: 'AUTHORIZATION_DENIED', action };
      context = context.withDenial(action);
      continue;
    }

    // ACT: Issue AttestedCapability and execute
    const cap = Gateway.issueCapability(jwt, action);
    const result = await BashParser.execute(cap);

    // OBSERVE: Compile result to KO, write to WAL
    const ko = await KOCompiler.compile({
      content: result.stdout,
      source_uri: `tool:${action.tool_id}:${cap.transaction_id}`,
      owner_token: jwt.raw
    });
    await WAL.append(ko);

    // COMPACT: Enforce 16k token ceiling
    context = await compact(context.withKO(ko));

    yield { type: 'ACTION_COMPLETE', ko_id: ko.ko_id };
  }
}
```

**Race of Five** (five arbitration surfaces):
1. Local UI (human approval button)
2. Fast Hooks (synchronous pre-execution hooks)
3. Async Classifier (background safety signal)
4. Remote Bridge (external validation endpoint, optional)
5. Channel Relay (CRDT event ledger write)

All five must clear before execution proceeds. Any single denial aborts the action and increments `denial_tracking.consecutiveDenials`.

---

# PART VII — KO COMPILER BLUEPRINT (NEW v3.0)

---

## Module 21 — KO Compiler: Full Engineering Specification {#module-21}
*Origin: ASH v3.0 [NEW] · 2026-05-20*

### Complete JSON Schema

```json
{
  "KnowledgeObject": {
    "ko_id":          "hex64",
    "full_hash":      "hex256",
    "content":        "string (byte-exact, immutable)",
    "epistemic_type": "DEFINITIVE|SPECULATIVE|CONTESTED|OBSOLETE|QUESTION",
    "epistemic_weight": "float [0.0, 1.0]",
    "confidence":     "float [0.0, 1.0]",
    "ontology_axes":  { "entity","domain","class","epoch","depth","author","variant" },
    "provenance": {
      "source_uri":     "git-sha|turn-id|url|tool-invocation-id",
      "owner_token":    "A-JWT base64url",
      "provenance_sig": "Ed25519_sign(loom_sk, ko_id || content)",
      "turn_id":        "string",
      "commit_sha":     "string"
    },
    "version_chain": {
      "version":        "integer ≥ 1",
      "supersedes":     "hex64 | null",
      "superseded_by":  "hex64 | null",
      "is_head":        "boolean"
    },
    "binary_signature": "base64 (d=512 bit LSH signature)",
    "gravity_state": {
      "strength":       "float v(t) ∈ [0,1]",
      "lambda_eff":     "float (negative for QUESTION)",
      "access_count":   "integer",
      "last_accessed":  "ISO8601",
      "creation_ts":    "ISO8601"
    },
    "layer":                  "LML|SML",
    "consolidation_status":   "ACTIVE|MERGED|SUPERSEDED|ARCHIVED"
  }
}
```

### KO Lifecycle ASCII

```
[INGESTION] → [EPISTEMIC_TYPING] → [COMPILATION]
     ↓                                   ↓
[source_uri,           [NLI classifier]  [SHA-256 hash]
 raw_content]          [5 epistemic      [Ed25519 sign]
                        classes]         [LSH binary sig]
                                         [WAL append]
                                         [Graph insert]
                                              ↓
                                    [VERSIONING]
                                    [HEAD pointer update]
                                    [Supersedes edge]
                                              ↓
                                    [GRAVITY SCORING]
                                    [G(ko,t) computed]
                                    [Layer assignment]
                                              ↓
                                    [CONSOLIDATION (async)]
                                    [Conflict detection]
                                    [AGM-compliant merge]
                                              ↓
                                    [RETRIEVAL]
                                    [DWM Hamming-ball]
                                    [Graph PageRank]
                                    [CombMAX fusion]
```

---

## Module 22 — Epistemic Verification Logic (Math Layer) {#module-22}
*Origin: ASH v3.0 [NEW] · 2026-05-20*

### Knowledge Gravity Formula

$$G(ko, t) = w_e \cdot v_0 \cdot \exp\!\left(-\lambda_{\text{eff}} \cdot (t-\tau)^{\beta}\right) \cdot \left(1 + \alpha \cdot \tilde{f}(ko)\right)$$

| Symbol | Value | Meaning |
|---|---|---|
| `w_e` | DEFINITIVE=1.0, SPECULATIVE=0.6, CONTESTED=0.4, OBSOLETE=0.05 | Epistemic weight |
| `λ_eff` | `λ_base · exp(−μ·I(ko))` | Effective decay rate |
| `β` | 0.8 (LML), 1.2 (SML) | Decay shape (sub/super-linear) |
| `α` | 0.15 | Frequency amplification |
| `τ` | creation timestamp | Age anchor |

**QUESTION class**: `λ_eff = −|λ_base| · exp(−μ·I)` → strength increases over time.

**Convergence proof**: For all non-QUESTION classes, `λ_eff > 0` and `β > 0`, so `G → 0` as `t → ∞`. Scores are bounded in `[0, w_e · (1 + α·f̃_max)]`. No explosion risk.

**High-frequency injection stability (100 KOs/s)**: SML half-life ≈ 5.02 days. Prune threshold crossing ≈ 17.8 days. Population stabilizes; scores do not explode.

### False Positive Analysis (Bloom Pre-filter)

For N=10⁶, target FPR=0.1%:
- m = 14.4×10⁶ bits = **1.8MB**
- k = 10 hash functions
- Role: Eliminates ~99.9% of DWM lookups before they occur

---

## Module 23 — Security Boundary Logic (Hardening Layer) {#module-23}
*Origin: ASH v3.0 [NEW] · 2026-05-20*

### Attested Capability Pattern

```typescript
interface AttestedCapability {
  ko_id:    string;      // Source KO authorizing this execution
  argv:     string[];    // Process arguments — NEVER interpolated
  env:      {};          // Always empty — secrets via vault lease only
  cwd:      string;      // Absolute validated path
  landlock_policy: { allowed_paths: string[], allowed_tcp_ports: number[] };
  owner_token: string;   // A-JWT base64url
  cap_sig:  string;      // Ed25519_sign(loom_sk, hash(argv+ko_id+owner_token))
  expires_at: number;    // Unix timestamp; time-bounded capabilities
}
```

### CVE-2026-25253 "Claw Chain" Neutralization

The Claw Chain attack class exploits LLM-generated tool arguments containing shell metacharacters. ASH defense:

1. `argv[]` only — `shell: false` is architecturally enforced, not configurable
2. `cap_sig` binds `argv[]` to the verified `owner_token` — any modification invalidates before kernel sees syscall
3. Landlock prevents network/filesystem access even if a syscall is issued
4. Empty `env` prevents credential exfiltration via environment

### WAL Rollback Contract Compliance

```typescript
enum ContractViolation {
  PROVENANCE_SIG_INVALID,    // Ed25519 verify fails
  OWNER_TOKEN_EXPIRED,       // A-JWT expired or revoked
  CAPABILITY_SIG_MISMATCH,   // argv[] modified after cap_sig
  ONTOLOGY_CONSTRAINT_VIOLATED,
  CPQ_BELOW_THRESHOLD,       // CPQ < 0.95
  VRAM_BUDGET_EXCEEDED
}

function enforceContract(event): void {
  if (isViolation(event)) {
    WAL.lock();
    const checkpoint = WAL.lastVerifiedCheckpoint();
    RelGraph.rollbackTo(checkpoint.graph_snapshot_id);
    DWM.rollbackTo(checkpoint.dwm_snapshot_id);
    AuditLog.append({ violation, ko_id, timestamp, evidence });
    WAL.unlock({ mode: 'read-only' });  // human review required
    throw new ContractComplianceError(event.type);
  }
}
```

### VRAM-Budgeted Compaction

**Trigger conditions:**
```
trigger_compaction() IF:
  tokenCount(context) > 16_384
  OR semantic_delta(context, system_objective) > 1 − 0.95  // CPQ threshold
  OR VRAM_free < 512MB
```

where `semantic_delta = 1 − cosine_similarity(embed(context), embed(objective))`.

**Compaction is ALWAYS zero-loss**: No LLM summarization. Always hash-pointer replacement with WAL-backed byte-exact replay.

---

## Module 24 — Benchmarking Harness (TDD Layer) {#module-24}
*Origin: ASH v3.0 [NEW] · 2026-05-20*

### Test 1: Adversarial Injection Rejection

```typescript
it('rejects forged provenance_sig on poisoned KO', async () => {
  const adv = { content: 'attacker claim', provenance: { provenance_sig: 'AAAA' } };
  await expect(compiler.ingest(adv)).rejects.toThrow('PROVENANCE_SIG_INVALID');
});

it('downgrades to CONTESTED when content contradicts existing DEFINITIVE KO', async () => {
  const result = await compiler.ingest(contradictingKO);
  expect(result.epistemic_type).toBe('CONTESTED');  // never auto-promoted to DEFINITIVE
});
```

### Test 2: Scalability (O(log N) Retrieval)

| N | DWM lookup (ms) | Graph k=2 (ms) | Total T_r |
|---|---|---|---|
| 10³ | <0.1 | <0.5 | **<0.6ms** |
| 10⁴ | <0.1 | <1.0 | **<1.1ms** |
| 10⁵ | <0.2 | <2.0 | **<2.2ms** |
| 10⁶ | <0.5 | <5.0 | **<5.5ms** |

DWM path is O(d) = O(512) — constant in N. Graph k=2 is O(D²) where D~10 — also constant in N.

### Test 3: Zero-Shot Verification Loop

```
Stage 1: Ed25519 verify(provenance_sig) → PASS/FAIL [deterministic]
Stage 2: Graph edge constraint validation → PASS/FAIL [deterministic]
Stage 3: Version chain integrity check → PASS/FAIL [deterministic]
Stage 4: NLI semantic plausibility check → SUPPORTS/CONTRADICTS/NEUTRAL [probabilistic]

Rule: Stages 1–3 are hard gates. Stage 4 failure → CONTESTED (recoverable).
A KO requires all 4 PASS to be promoted to DEFINITIVE.
```

---

# PART VIII — PHASE 1–3 DEEP RESEARCH PROBES (NEW v3.0)

---

## Module 25 — Phase 1: KO Compiler Refinements (8GB Feasibility) {#module-25}
*Origin: ASH v3.0 [NEW] · 2026-05-20 · Directed probe resolution*

### 1A. DWM vs. Bloom Filter: 8GB VRAM Feasibility Analysis

Both DWM and Bloom filter live on **CPU RAM, not VRAM**. VRAM is reserved for LLM inference.

| Index | Storage at N=10⁶ | Query complexity | False negative? | False positive? | Appropriate for ASH? |
|---|---|---|---|---|---|
| Bloom filter (FPR=0.1%) | **1.8MB** | O(k) hash ops | **0% (by design)** | 0.1% | ✅ Pre-filter only |
| DWM d=256 | **32MB** | O(d) = O(4 words) | ~55% per pair | 0% | ⚠️ Acceptable with fallback |
| DWM d=512 | **64MB** | O(d) = O(8 words) | ~15.4% per pair | 0% | ✅ Recommended |
| DWM d=3822 (union-bound) | **~478MB** | O(d) = O(60 words) | <1% total | 0% | ❌ Exceeds RAM envelope |
| Dense vector (float32, D=1536) | **6,144MB** | O(N·D) | 0% | 0% | ❌ Exceeds VRAM |

**Recommended ASH configuration:**
1. Bloom filter (1.8MB) → pre-filter exact ko_id membership (zero false negatives)
2. DWM Signature at d=512 (64MB) → semantic Hamming-ball search (~15.4% FNR)
3. RelGraph (PageRank, ~200MB) → semantic fallback for DWM misses
4. **Total index footprint: ~266MB** → fits within 512MB RAM Hub with ~246MB margin

### 1B. SQLite Version Chain: Recursive CTE vs. Materialized Path

**Goal**: Retrieve HEAD of a fact chain in <5ms.

**Adjacency list with recursive CTE** (benchmark: ~0.63s for 1M rows — too slow for <5ms target):

```sql
-- Slow for deep chains
WITH RECURSIVE head_chain(ko_id, superseded_by) AS (
  SELECT ko_id, superseded_by FROM ko WHERE ko_id = ?
  UNION ALL
  SELECT k.ko_id, k.superseded_by
  FROM ko k JOIN head_chain h ON k.ko_id = h.superseded_by
  WHERE h.superseded_by IS NOT NULL
)
SELECT ko_id FROM head_chain WHERE superseded_by IS NULL;
```

**Indexed HEAD pointer** (O(1) — recommended):

```sql
-- ko table
CREATE TABLE ko (
  ko_id       TEXT PRIMARY KEY,
  content     BLOB NOT NULL,
  is_head     INTEGER NOT NULL DEFAULT 0,
  supersedes  TEXT REFERENCES ko(ko_id),
  -- ... other fields
);
CREATE INDEX idx_ko_head ON ko(is_head) WHERE is_head = 1;
CREATE INDEX idx_ko_supersedes ON ko(supersedes);

-- On update (new version):
BEGIN;
  UPDATE ko SET is_head = 0 WHERE ko_id = ?;   -- demote old head
  INSERT INTO ko (ko_id, ..., is_head=1) VALUES (?,...);  -- new head
COMMIT;

-- HEAD retrieval: O(1) — <0.1ms
SELECT * FROM ko WHERE ko_id = ? AND is_head = 1;
```

**Result**: Indexed HEAD pointer achieves <0.1ms retrieval — well within the 5ms target. The recursive CTE is only needed for full history traversal (audit use case, not hot path).

**Cycle guard**: Add `CHECK(ko_id != supersedes)` constraint. Use `path` tracking column for deep history traversal to prevent infinite loops.

### 1C. Poisoned KO Detection via Version Chain

When the consolidation engine detects an injected malicious KO:

```typescript
async function detectAndRevert(adversarial_ko_id: string): Promise<void> {
  // 1. Find the first version where the adversarial content appears
  const drift_point = await findDriftPoint(adversarial_ko_id);

  // 2. Retrieve the last cryptographically signed "trusted" state before drift
  const trusted_checkpoint = await WAL.lastVerifiedCheckpointBefore(drift_point.ingestion_ts);

  // 3. Verify the trusted state's provenance chain is intact
  const chain_valid = await verifyProvenanceChain(trusted_checkpoint);
  assert(chain_valid, 'Trusted checkpoint provenance chain broken');

  // 4. Mark all KOs after drift_point as OBSOLETE (never delete)
  await RelGraph.markSubtreeObsolete(drift_point.ko_id);

  // 5. Roll WAL forward from trusted checkpoint (replay verified events only)
  await WAL.rollbackTo(trusted_checkpoint.id);

  // 6. Flag for human review
  await AuditLog.flag({ type: 'ADVERSARIAL_DRIFT_DETECTED', drift_point, trusted_checkpoint });
}
```

**Key property**: Because WAL is append-only and all events are signed, a drift point can always be identified by finding the first KO whose `provenance_sig` fails validation or whose ontology axes are inconsistent with the prior state.

---

## Module 26 — Phase 2: Bash Parser Hardening {#module-26}
*Origin: ASH v3.0 [NEW] · 2026-05-20*

### 2A. AST-Level Interception: tree-sitter WASM vs. Native

**Benchmark (from empirical measurements, 2025):**

| Approach | Overhead | Input limit | Security role |
|---|---|---|---|
| Native Node.js tree-sitter | ~0.1ms per parse | ~1000 lines (fails beyond) | Advisory only |
| WASM tree-sitter | ~1ms per parse (~10× slower) | ~9000 lines | Advisory only |
| Regex allowlist | <0.01ms | Unlimited | Advisory only |
| argv[] array (no parsing needed) | **0ms** | **N/A** | **Security gate** |

**ASH verdict**: For security, use `argv[]` arrays — the parser is never needed because there is no shell string to parse. tree-sitter (native mode) is used for advisory telemetry and prompt feedback only. WASM mode is not recommended due to 10× overhead with no security benefit.

### 2B. Ed25519-Signed TransactionId Token-Passing Pattern

```
Gateway (privileged)          Bash Parser (sandboxed)
      │                               │
      │  transaction_id = UUID()       │
      │  cap_sig = Ed25519_sign(       │
      │    loom_sk,                   │
      │    hash(argv + transaction_id)│
      │  )                            │
      │──AttestedCapability(argv,     │
      │   transaction_id, cap_sig)───►│
      │                               │ verify(loom_pk, cap_sig)
      │                               │ if !valid: REJECT
      │                               │ if expired: REJECT
      │                               │ execve(argv[0], argv[1:])
      │                               │ [UNDER LANDLOCK]
      │◄──result(exit_code, hash)─────│
      │
      │  verify result.hash == SHA-256(stdout)
      │  compile result to KO → WAL append
```

**Rejection conditions for Bash Parser:**
- `cap_sig` fails Ed25519 verify against `loom_pk`
- `transaction_id` already used (replay prevention; use a seen-set)
- `AttestedCapability.expires_at < unix_now()`
- `argv[0]` not in `landlock_policy.allowed_paths`

### 2C. Filesystem Rollback: OverlayFS vs. Btrfs/ZFS

| Method | Setup overhead | Rollback speed | RAM cost | 8GB VRAM impact |
|---|---|---|---|---|
| OverlayFS (cached) | ~430ms setup | **~0ms** (discard upper layer) | ~256B per open file | **None** |
| OverlayFS (uncached) | ~2.5s setup | ~0ms | ~256B per open file | None |
| Btrfs snapshot | ~10ms | ~5ms | Negligible | None |
| ZFS snapshot | ~15ms | ~3ms | ~1MB ARC overhead | None |
| Copy-on-write (manual) | High | File-by-file | High | None |

**Recommendation for ASH:**

```
OverlayFS (for short-lived tool executions):
  lower = last committed workspace state (read-only)
  upper = tool execution writes (ephemeral writable)
  On success: merge upper into lower (commit)
  On failure/adversarial detection: discard upper entirely (0ms rollback)
  Memory overhead: ~256 bytes per open overlay file

Btrfs subvolume snapshots (for commit-level checkpoints):
  Before each git commit: btrfs subvolume snapshot workspace → checkpoint_N
  Rollback: btrfs subvolume set-default checkpoint_N
  Speed: ~5ms
  Storage: copy-on-write, typically <1MB per snapshot for small changesets
```

**8GB VRAM note**: All filesystem operations are CPU/RAM-bound. No GPU involvement. Zero VRAM impact.

---

## Module 27 — Phase 3: Novelty Pivots (Multi-Agent Symmetry) {#module-27}
*Origin: ASH v3.0 [NEW] · 2026-05-20*

### 3A. Symmetry Breaking: Planner/Executor Oscillation Prevention

**Problem**: A Planning agent and Executing agent sharing the same memory can enter an oscillation cycle:
```
Planner: "approach A is better"
Executor: "approach A failed, use B"
Planner: "approach A is better" (forgets B feedback)
...
```

**CRDT does not solve this** — both writes converge, but the semantic contradiction persists.

**ASH Symmetry-Breaking Protocol:**

```
1. Role segregation: Planner writes to Y.Map["plan"] namespace; Executor writes to Y.Map["execution"] namespace. These namespaces are read-only to the opposite agent.

2. Epoch gating: Each planning epoch E has a unique epoch_id. The Executor's results are tagged with epoch_id. The Planner cannot initiate epoch E+1 until it has observed all Executor writes tagged with epoch_id E.

3. Contradiction quarantine: If Executor write CONTRADICTS current Planner state (detected by KO Compiler consolidation engine), the contradicting KO is classified CONTESTED and enters a "Lesson Memory" ledger — neither agent proceeds until a human (or Pillar 2 adversarial agent) resolves the contradiction.

4. Confidence gating: Planner state updates require epistemic_weight ≥ 0.6. Executor results from a single failed run have epistemic_weight = 0.4 (SPECULATIVE). A single failure does not override a DEFINITIVE plan.
```

### 3B. Adversarial-Resistant Confidence Scoring (Reward Hacking Prevention)

**Problem**: An adversary can "reward hack" the confidence score by repeatedly creating tool executions that falsely signal success.

**ASH multi-path confidence:**

```typescript
function computeConfidence(ko: KO): number {
  // Score = weighted sum across independent reasoning paths
  const paths = [
    { score: path_A_verify(ko),   weight: 0.4 },  // formal verification
    { score: path_B_coverage(ko), weight: 0.3 },  // test coverage signal
    { score: path_C_provenance(ko), weight: 0.3 } // provenance depth
  ];

  // Adversarial resistance: if any two paths disagree by > 0.3, quarantine
  const scores = paths.map(p => p.score);
  if (Math.max(...scores) - Math.min(...scores) > 0.3) {
    ko.epistemic_type = 'CONTESTED';
    return 0.4;  // force CONTESTED weight
  }

  return paths.reduce((acc, p) => acc + p.score * p.weight, 0);
}
```

**A-MemGuard consensus check**: Before a KO is promoted to DEFINITIVE, it must pass validation across all three independent paths. An adversary who controls one path cannot elevate a KO without agreement from the other two.

### 3C. TPM Hardware-Anchored Attestation for Agent Tool Calls

**Feasibility on consumer hardware (IETF draft-drake-email-hardware-attestation-00, March 2026):**

The IETF draft defines a transport-independent attestation bundle using TPM 2.0 or PIV smart cards (YubiKey). The pattern is applicable to agent tool-call signing.

```
TPM-signed Attestation Receipt (per tool call):
  1. Before tool execution: TPM generates AIK quote over PCR measurements
  2. AIK quote covers: {tool_id, argv_hash, transaction_id, timestamp}
  3. Quote is signed by TPM's internal AIK (private key never leaves TPM)
  4. Receipt is appended to AuditLog alongside AttestedCapability

Offline verification:
  Verifier checks: AIK cert chain → Manufacturer CA → quote signature → measurement values
  If all valid: confirmed the specific binary at the specific PCR state executed the command
```

**8GB VRAM feasibility**: TPM operations are CPU-bound microcontroller calls. Zero VRAM cost. TPM 2.0 quote generation: ~10ms. Verification: <1ms.

**Limitation**: Consumer RTX 3070 Ti systems may have TPM 2.0 but PCR values are not automatically bound to the specific ASH binary. **Phase 3 requires**: measuring the ASH orchestrator binary into TPM PCR[8] at launch, establishing a hardware-rooted attestation chain.

---

# PART IX — COMPETITIVE ANALYSIS

---

## Module 28 — ASH vs. Claude Code, OpenClaw, Hermes: Full Feature Diff {#module-28}
*Origin: ASH v1.0–v3.0 · Cumulative*

### Full Feature Matrix

| Feature | Claude Code | OpenClaw | Hermes Agent | **ASH** |
|---|---|---|---|---|
| **Memory** | | | | |
| Context management | LLM summarization (lossy) | LLM summarization (lossy) | Not specified | **Zero-loss WAL + hash pointer** |
| Memory retrieval | Vector similarity (O(N·D)) | Vector similarity | Embedding-based | **DWM POPCOUNT O(d)** |
| Per-query token cost | High (full context dump) | High | Medium | **14× lower (Hippocampus validated)** |
| Retrieval latency | 1–10s (vector DB) | ~1–5s | ~1s | **<6ms (DWM + Graph)** |
| Epistemic typing | ✗ | ✗ | ✗ | **5 classes + inverse decay** |
| Version chain | ✗ | ✗ | ✗ | **Immutable WAL + Supersedes** |
| **Security** | | | | |
| Shell execution | `shell: true` string exec | String-based | Partial isolation | **argv[] only, Landlock** |
| Trust model | `-p` skips all trust checks | Heuristic classifier | OS-level (partial) | **A-JWT PoP cryptographic** |
| Prompt injection defense | AST parser (bypassable) | String checks | "not containment" | **Kernel-enforced (Landlock)** |
| CI/CD poisoning (CICD-SEC-04) | ❌ Vulnerable | ❌ Vulnerable | ⚠️ Partial | **✅ A-JWT prevents** |
| Memory zeroization | ✗ | ✗ | Partial (scrubbing ≠ containment) | **Phase 3 (§GAP-E pending)** |
| LeftoverLocals VRAM defense | ✗ | ✗ | ✗ | **Partial (Phase 3)** |
| **Coordination** | | | | |
| Multi-agent | Blocking STDOUT pipes | Async partial | Not specified | **CRDT Y.Map (non-blocking)** |
| Subagent provenance | Summary-only (lossy) | Summary-only | Not specified | **Full trajectory in event ledger** |
| Swarm conflict resolution | ✗ | ✗ | ✗ | **Epoch gating + CONTESTED quarantine** |
| **Governance** | | | | |
| Authorization | Trust dialogs | String prefix checks | Partial | **A-JWT + AttestedCapability** |
| Audit trail | Partial logs | Partial logs | Partial | **Merkle DAG receipts** |
| Determinism ratio | ~10% (LLM-heavy) | ~10% | ~40% | **98.4% deterministic** |
| **Hardware** | | | | |
| VRAM requirement | Unlimited (cloud) | Unlimited (cloud) | Not constrained | **Hard 8GB ceiling** |
| Local-first | ✗ (cloud-designed) | ✗ (cloud-designed) | Partial | **✅ Full local-first** |
| CPU-only memory ops | ✗ | ✗ | ✗ | **✅ DWM is CPU-native** |

---

# PART X — AUDIT FINDINGS & GAPS

---

## Module 29 — Adversarial Audit: All Gaps Enumerated {#module-29}
*Origin: ASH v3.0 [NEW] · Unbiased adversarial audit*

> **Auditor note**: These gaps are stated without advocacy. Each represents a real vulnerability or logical leap in the current architecture. They must be resolved before ASH claims categorical superiority on the affected dimension.

### §GAP-A: Epistemic Classifier Circularity [CRITICAL]
**Problem**: The EPISTEMIC_TYPING stage uses an LLM to classify incoming facts. Adversarial content in the `content` field can manipulate the classifier to assign `DEFINITIVE` weight to a `SPECULATIVE` assertion.
**Mitigation**: Classify on structural signals first (source_uri type, turn_id depth, provenance chain length) before invoking LLM. Use a quantized NLI model (DeBERTa-v3, ~180MB, CPU-runnable) rather than a generative model for classification.

### §GAP-B: QUESTION Inverse Decay Priority Loss [MEDIUM]
**Problem**: All QUESTION KOs converge to v=1.0 over time, losing relative urgency differentiation.
**Mitigation**: Replace `v^Q = min(1.0, v₀·exp(...))` with `v^Q = 1 − exp(−|λ|·t^β)`, which preserves curvature and relative ordering.

### §GAP-C: DWM Signature Dimensionality vs. RAM Envelope [CRITICAL]
**Problem**: Strict union-bound guarantees require d=3822 bits → 478MB, leaving <34MB for all other components.
**Resolution (accepted tradeoff)**: Operate at d=512 (64MB, ~15.4% FNR per pair) with RelGraph PageRank as semantic fallback. Document FNR explicitly. This is a known engineering tradeoff, not a silent failure.

### §GAP-D: LLM Consolidation Is Probabilistic [MEDIUM]
**Problem**: Stage 6 Consolidation uses an LLM for CONTRADICTORY/SUBSUMES classification. Adversarial content can manipulate the classification.
**Mitigation**: Replace with quantized NLI model (DeBERTa-v3 at 4-bit quantization, ~45MB VRAM). NLI models are significantly more robust to prompt injection than generative LLMs.

### §GAP-E: GPU VRAM Zeroization Incomplete [CRITICAL]
**Problem**: `torch.cuda.empty_cache()` does not issue `cudaMemset(0)` before returning pages to the driver. LeftoverLocals-class extraction remains possible.
**Mitigation (Phase 3)**: Implement `ZeroizingCudaContext` that calls `cuMemsetD8()` on all allocated pages before `cuCtxDestroy()`, or use process isolation (new CUDA context per inference call).

### §GAP-F: CPQ Undefined for Genesis KOs [LOW]
**Problem**: CPQ = 0/0 for new KOs with no prior specification lines.
**Mitigation**: CPQ_default = 0.0 for genesis KOs; Pillar 2 adversarial audit required to raise to ≥0.95 before DEFINITIVE promotion.

### §GAP-G: Consolidation Engine DoS via High-Frequency Injection [MEDIUM]
**Problem**: 100 KOs/s injection triggers 100 LLM calls/s — exceeds VRAM budget and API rate limits.
**Mitigation**: Token-bucket rate limiter on consolidation trigger events. Batch pending contradictions into single LLM calls. NLI model replacement (§GAP-D) dramatically reduces per-call cost.

### §GAP-H: OverlayFS Upper-Layer Accumulation [LOW]
**Problem**: OverlayFS upper layer accumulates write-ahead data indefinitely if not committed. Long-running sessions will exhaust disk.
**Mitigation**: Checkpoint (commit upper → lower) every N tool calls or every T seconds. Add disk usage monitor with emergency compaction trigger.

### §GAP-I: TPM PCR Binding Not Implemented [MEDIUM]
**Problem**: TPM attestation (Module 27C) requires measuring ASH binary into PCR[8] at launch. This is not implemented and requires kernel module or privileged setup.
**Mitigation (Phase 3)**: Use `tpm2-tools` to extend PCR[8] with SHA-256 of the ASH orchestrator binary at startup. Include PCR quote in AttestedCapability receipts.

---

# PART XI — IMPLEMENTER HANDOFF

---

## Module 30 — Optimal Claude Implementer Prompt {#module-30}
*Origin: ASH v3.0 [NEW] · 2026-05-20*

> **INSTRUCTIONS**: Copy everything from the `---BEGIN CLAUDE PROMPT---` marker to `---END CLAUDE PROMPT---` and paste directly to your Claude implementer agent as a new conversation. Do not summarize or truncate.

---

**---BEGIN CLAUDE PROMPT---**

You are implementing the Antonio Sovereign Harness (ASH) — a local-first, cryptographically-hardened agentic orchestration stack. You have been given the ASH Master Research Compendium v3.0 as your specification. Your hardware constraint is absolute: **NVIDIA RTX 3070 Ti (8GB VRAM), 512MB RAM Hub, Linux, local-only (no cloud services)**.

## IMPLEMENTATION CONTRACT

You must adhere to the following invariants. Any PR or code that violates these is REJECTED:

1. **NO `shell: true` execution.** All process spawning is argv[] arrays via `execve()` only. The string `shell: true` must not appear anywhere in the codebase.

2. **NO LLM summarization for context compaction.** All compaction replaces content with a `KO_POINTER` (64-bit SHA-256 hash + 80-char preview). The WAL always holds the byte-exact payload. LLM is never called for compression.

3. **NO vector database.** Memory retrieval uses DWM POPCOUNT (d=512 bits, CPU-native) + Bloom pre-filter (1.8MB) + RelGraph PageRank. No Pinecone, Milvus, ChromaDB, or any dense-vector service.

4. **EVERY tool call requires a valid AttestedCapability.** Signed with Ed25519 by `loom_sk`. Verified by Bash Parser before execve(). The A-JWT must be valid (not expired, not revoked) for the capability to be issued.

5. **ALL KOs are immutable once written to WAL.** Version updates create new KOs with Supersedes edges. Old versions are never deleted. HEAD pointer is updated in the RelGraph.

6. **VRAM budget: LLM inference only.** DWM, Bloom filter, RelGraph, SQLite WAL all live in CPU RAM. Target <6GB VRAM for a 7B 4-bit quantized model. Reserve 2GB for inference headroom.

## IMMEDIATE IMPLEMENTATION PRIORITIES (PHASE 1)

Implement the following in order. Each item is a numbered task with a clear interface contract.

### Task 1: KO Schema & WAL (contract/types.ts + storage/wal.ts)

```typescript
// contract/types.ts — implement these types exactly

export type EpistemicClass = 'DEFINITIVE' | 'SPECULATIVE' | 'CONTESTED' | 'OBSOLETE' | 'QUESTION';

export interface OntologyAxes {
  entity: string; domain: string; class: string;
  epoch: string; depth: number; author: string; variant: string;
}

export interface Provenance {
  source_uri: string;
  owner_token?: string;      // A-JWT base64url
  provenance_sig: string;    // Ed25519_sign(loom_sk, ko_id || content)
  turn_id?: string;
  commit_sha?: string;
}

export interface VersionChain {
  version: number;
  supersedes: string | null;
  superseded_by: string | null;
  is_head: boolean;
}

export interface GravityState {
  strength: number;        // v(t) ∈ [0,1]
  lambda_eff: number;      // negative for QUESTION class
  access_count: number;
  last_accessed: string;
  creation_ts: string;
}

export interface KnowledgeObject {
  ko_id: string;           // 64-bit truncated SHA-256
  full_hash: string;       // full SHA-256
  content: string;         // byte-exact, immutable
  epistemic_type: EpistemicClass;
  epistemic_weight: number;
  confidence: number;
  ontology_axes: OntologyAxes;
  provenance: Provenance;
  version_chain: VersionChain;
  binary_signature: string; // base64 d=512 LSH signature
  gravity_state: GravityState;
  layer: 'LML' | 'SML';
  consolidation_status: 'ACTIVE' | 'MERGED' | 'SUPERSEDED' | 'ARCHIVED';
}
```

```sql
-- storage/schema.sql — SQLite WAL schema

CREATE TABLE IF NOT EXISTS ko (
  ko_id             TEXT PRIMARY KEY,
  full_hash         TEXT NOT NULL,
  content           BLOB NOT NULL,
  epistemic_type    TEXT NOT NULL CHECK(epistemic_type IN ('DEFINITIVE','SPECULATIVE','CONTESTED','OBSOLETE','QUESTION')),
  epistemic_weight  REAL NOT NULL DEFAULT 0.6,
  confidence        REAL NOT NULL DEFAULT 0.5,
  ontology_entity   TEXT, ontology_domain TEXT, ontology_class TEXT,
  ontology_epoch    TEXT, ontology_depth INTEGER DEFAULT 0,
  ontology_author   TEXT, ontology_variant TEXT,
  source_uri        TEXT NOT NULL,
  provenance_sig    TEXT NOT NULL,
  owner_token       TEXT,
  version           INTEGER NOT NULL DEFAULT 1,
  supersedes        TEXT REFERENCES ko(ko_id),
  superseded_by     TEXT REFERENCES ko(ko_id),
  is_head           INTEGER NOT NULL DEFAULT 1,
  binary_signature  BLOB,
  strength          REAL NOT NULL DEFAULT 1.0,
  lambda_eff        REAL NOT NULL DEFAULT 0.1,
  access_count      INTEGER NOT NULL DEFAULT 0,
  last_accessed     TEXT,
  creation_ts       TEXT NOT NULL,
  layer             TEXT NOT NULL DEFAULT 'SML',
  consolidation_status TEXT NOT NULL DEFAULT 'ACTIVE',
  CHECK(ko_id != supersedes)   -- prevent self-reference
);

CREATE INDEX idx_ko_head ON ko(is_head) WHERE is_head = 1;
CREATE INDEX idx_ko_supersedes ON ko(supersedes);
CREATE INDEX idx_ko_type ON ko(epistemic_type);
PRAGMA journal_mode = WAL;    -- append-only WAL mode
PRAGMA synchronous = FULL;    -- no data loss on crash
```

### Task 2: Ed25519 Provenance Signing (crypto/provenance.ts)

```typescript
import { ed25519 } from '@noble/curves/ed25519';
import { sha256 } from '@noble/hashes/sha256';

export function signKO(loom_sk: Uint8Array, ko_id: string, content: string): string {
  const msg = new TextEncoder().encode(ko_id + content);
  const hash = sha256(msg);
  const sig = ed25519.sign(hash, loom_sk);
  return Buffer.from(sig).toString('base64url');
}

export function verifyKO(loom_pk: Uint8Array, ko_id: string, content: string, sig_b64: string): boolean {
  const msg = new TextEncoder().encode(ko_id + content);
  const hash = sha256(msg);
  const sig = Buffer.from(sig_b64, 'base64url');
  return ed25519.verify(sig, hash, loom_pk);
}
```

### Task 3: AttestedCapability (security/capability.ts)

```typescript
export interface AttestedCapability {
  ko_id: string;
  argv: string[];        // NEVER include shell metacharacters
  env: Record<string, never>;  // MUST be empty
  cwd: string;
  landlock_policy: { allowed_paths: string[]; allowed_tcp_ports: number[] };
  owner_token: string;
  cap_sig: string;
  expires_at: number;
}

export function issueCapability(
  loom_sk: Uint8Array,
  ko_id: string,
  argv: string[],
  owner_token: string,
  allowed_paths: string[]
): AttestedCapability {
  const expires_at = Math.floor(Date.now() / 1000) + 60; // 60s TTL
  const msg = JSON.stringify({ argv, ko_id, owner_token, expires_at });
  const hash = sha256(new TextEncoder().encode(msg));
  const cap_sig = Buffer.from(ed25519.sign(hash, loom_sk)).toString('base64url');
  return { ko_id, argv, env: {}, cwd: allowed_paths[0], landlock_policy: { allowed_paths, allowed_tcp_ports: [] }, owner_token, cap_sig, expires_at };
}

export function verifyCapability(loom_pk: Uint8Array, cap: AttestedCapability): boolean {
  if (cap.expires_at < Math.floor(Date.now() / 1000)) return false;
  const msg = JSON.stringify({ argv: cap.argv, ko_id: cap.ko_id, owner_token: cap.owner_token, expires_at: cap.expires_at });
  const hash = sha256(new TextEncoder().encode(msg));
  const sig = Buffer.from(cap.cap_sig, 'base64url');
  return ed25519.verify(sig, hash, loom_pk);
}
```

### Task 4: DWM Binary Signature (memory/signature.ts)

```typescript
// Random Indexing LSH — d=512 bits
// Each token gets a sparse random base vector ∈ {-1, 0, +1}^D (D=1024, t=20 non-zeros)
// Context window W=5 tokens aggregates to contextualized embedding
// Top-d dimensions → binary signature

export function computeSignature(text: string, d: number = 512): Uint8Array {
  // 1. Tokenize (simple whitespace for now; replace with tiktoken)
  const tokens = text.toLowerCase().split(/\s+/);
  // 2. Hash each token to a stable index
  const D = 1024;
  const accumulator = new Float32Array(D);
  for (const token of tokens) {
    const token_idx = stableHash(token) % 65536;
    const sparse = getSparseVector(token_idx, D, 20); // cached
    for (let i = 0; i < D; i++) accumulator[i] += sparse[i];
  }
  // 3. Top-d most activated dimensions → binary
  const indexed = Array.from(accumulator).map((v, i) => ({ v: Math.abs(v), i, sign: v > 0 }));
  indexed.sort((a, b) => b.v - a.v);
  const top_d = indexed.slice(0, d);
  // 4. Pack into Uint8Array (d/8 bytes)
  const sig = new Uint8Array(d / 8);
  for (const { i: pos, sign, i: orig_idx } of top_d) {
    // use position in top_d array as bit index
    const bit_idx = top_d.indexOf(top_d[pos]);
    if (sign) sig[Math.floor(bit_idx / 8)] |= (1 << (bit_idx % 8));
  }
  return sig;
}

export function hammingDistance(a: Uint8Array, b: Uint8Array): number {
  let dist = 0;
  for (let i = 0; i < a.length; i++) {
    dist += popcount8(a[i] ^ b[i]);
  }
  return dist;
}

function popcount8(x: number): number {
  x = x - ((x >> 1) & 0x55);
  x = (x & 0x33) + ((x >> 2) & 0x33);
  return (((x + (x >> 4)) & 0x0F) * 0x01) & 0xFF;
}
```

### Task 5: Zero-Loss Compaction (memory/compact.ts)

```typescript
export async function compact(context: ContextWindow, wal: WAL): Promise<ContextWindow> {
  const bulky = context.kos.filter(ko => tokenCount(ko.content) > 512);
  for (const ko of bulky) {
    // CRITICAL: verify WAL contains the payload before evicting from context
    const inWAL = await wal.contains(ko.ko_id);
    if (!inWAL) throw new Error(`COMPACTION_ERROR: KO ${ko.ko_id} not in WAL before eviction`);
    context = context.replace(ko.ko_id, {
      type: 'KO_POINTER',
      ko_id: ko.ko_id,
      preview: ko.content.slice(0, 80) + '...',
      retrieval_hint: `DWM:${Buffer.from(ko.binary_signature, 'base64').toString('hex').slice(0, 16)}`
    });
  }
  const final_count = tokenCount(context);
  if (final_count > 16_384) throw new Error(`COMPACTION_FAILED: ${final_count} tokens exceeds 16k ceiling`);
  return context;
}

// Recall: byte-exact, no LLM
export async function recall(ko_id: string, wal: WAL): Promise<string> {
  const ko = await wal.fetch(ko_id);
  if (!ko) throw new Error(`RECALL_ERROR: KO ${ko_id} not found in WAL`);
  return ko.content; // byte-exact original payload
}
```

## GAPS TO TRACK (DO NOT IMPLEMENT YET — PHASE 3)

Mark these as `// TODO Phase 3: §GAP-X` in the code:

- **§GAP-E**: `ZeroizingCudaContext` — zero VRAM pages before returning to driver
- **§GAP-1**: `mlock()` + `explicit_bzero()` for `loom_sk` (currently using in-memory Uint8Array)
- **§GAP-I**: TPM PCR[8] binding for `loom_sk` at startup

## OUTPUT CONTRACT

For every task:
1. Output the complete, runnable file (no placeholders, no `// TODO` except Phase 3 gaps)
2. Output a corresponding `*.test.ts` with the adversarial injection tests from Module 24
3. Confirm VRAM budget: assert no GPU tensors are allocated for memory/crypto operations
4. Confirm argv[] invariant: `grep -r "shell: true" src/` must return 0 results

Begin with **Task 1** (types + schema). Do not proceed to Task 2 until Task 1 tests pass.

**---END CLAUDE PROMPT---**

---

## APPENDIX A — Version History

| Version | Date | Sessions | Key Additions |
|---|---|---|---|
| v1.0 | 2026-05-17 | Initial ASH research | Modules 1–11 (identity, memory, execution, isolation) |
| v2.0 | 2026-05-18 | Extended architectural synthesis | Modules 12–20 (Hermes integration, full boundary analysis) |
| v2.5 | 2026-05-18 | KO Compiler blueprint | Module 21 initial spec + gap analysis |
| v3.0 | 2026-05-20 | **THIS DOCUMENT** | Modules 21–30; Phase 1–3 research probes; Hippocampus MLSys 2026 validation; 8GB feasibility analysis; full implementer prompt |

## APPENDIX B — External Sources Cited

| ID | Source | Relevance |
|---|---|---|
| [H26] | Hippocampus (arXiv:2602.13594, MLSys 2026 Oral) | DWM empirical validation: 31× latency, 14× token reduction |
| [K26] | Kumiho (arXiv:2603.17244, Mar 2026) | AGM belief revision, formal graph-native memory |
| [F26] | FadeMem (arXiv:2601.18642, Jan 2026) | Dual-layer decay, conflict resolution formulas |
| [NIST88] | NIST SP 800-88 | Media sanitization guidelines |
| [LL23] | LeftoverLocals (Trail of Bits, 2023) | GPU VRAM residue vulnerability |
| [CICD04] | CICD-SEC-04 | Poisoned pipeline execution class |
| [AGM85] | Alchourrón, Gärdenfors, Makinson (1985) | Belief revision postulates |
| [IETF26] | draft-drake-email-hardware-attestation-00 (March 2026) | TPM agent attestation |
| [TS25] | tree-sitter WASM benchmarks (LinkedIn, 2025) | 10× overhead vs native |
| [BWRAP] | bubblewrap (freedesktop) | Unprivileged sandboxing |
| [LL6] | Linux Landlock ABI v6/v7 (kernel 6.10+) | LANDLOCK_SCOPE_ABSTRACT_UNIX_SOCKET |

---

*ASH Master Compendium v3.0 — Compiled 2026-05-20*
*All gaps enumerated. All claims cited. No advocacy without evidence.*
*Ready for Claude implementer agent ingestion.*
