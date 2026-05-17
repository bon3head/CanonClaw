# MASTER_SPEC_RESEARCH.md: Competitive Analysis & Technical Primitives

### 1. Competitive Failure Analysis

| Framework | Critical Vulnerability | Root Cause | Antonio Fix |
| :--- | :--- | :--- | :--- |
| **OpenClaw** | CVE-2026-44118 (PrivEsc) | Trusted `senderIsOwner` header | JWE Token Derivation |
| **OpenClaw** | CVE-2026-44112 (Escape) | Unvalidated Docker Binds | Normalized Path Guard |
| **Hermes** | delegate_tool.py Deadlock | `input()` in worker threads | OOB HITL Queue (Redis) |
| **LangGraph** | Orchestration Latency | Excessive framework abstraction | Minimalist Bun-native Hub |

### 2. Memory Architecture Research
- **ElephantBroker (arXiv:2603.25097)**: Defined a 9-stage consolidation engine (Cluster, Canonicalize, Strengthen, Decay, Prune, Promote, Refine, ID Gaps, Recompute Salience).
- **Hippocampus (arXiv:2602.13594)**: Introduced Dynamic Wavelet Matrix (DWM) and POPCOUNT Hamming-ball recall for 31x faster retrieval and 14x smaller token footprint.

### 3. Exploit Chains (The "Claw Chain")
1. **Initial Access**: Malicious plugin/injection inside OpenShell.
2. **Exfiltration**: CVE-2026-44113/44115 (Heredoc expansion) to steal credentials.
3. **PrivEsc**: CVE-2026-44118 (Spoofed owner header).
4. **Persistence**: CVE-2026-44112 (Race condition on host writes).

### 4. Safety Research
- **Clawthority**: Implementation of payload-bound SHA-256 hashes to prevent parameter tampering post-approval.
- **Path Sanitization**: Superiority of `realpathSync` over regex for symlink resolution.

### 5. Adversarial Surface Mapping (ASH Red Team)

#### 5.1 TOCTOU Post-Validation (Race Conditions)
- **Vulnerability**: CVE-2026-44112 identified a race condition in OpenShell where a `symlink` swap could occur between the path validation and the actual Docker bind mount.
- **Mechanism**: The attacker monitors the `realpathSync` syscall and uses `rename` to switch a safe directory for a system root directory (e.g., `/etc`).
- **Impact**: Bypasses the Normalized Boundary Guard, allowing unauthorized host-filesystem writes and persistent backdoor placement.
- **ASH Counter-measure**: Requires kernel-level locking or Atomic Mount operations to ensure the filesystem state does not shift post-validation.
- **Complexity**: High; requires precise timing against the orchestrator's event loop but is reliably exploitable in high-latency environments.
- **Source**: 'Claw Chain' research and OpenClaw Security Advisories (May 2026).

#### 5.2 Multi-Agent Decision Diffusion
- **Vulnerability**: In multi-agent swarms, 'Evidence Verification' plummets to 53.6% completeness due to the collapse of principal authority.
- **Mechanism**: When Subagent A delegates to Subagent B, the Hub Manager loses the distinct 'User Instruction' provenance, treating internal prompts as direct user input.
- **Impact**: Leads to 'Context Contamination' (CVE-2026-w5c7), where malicious tool outputs are persisted as verified semantic facts.
- **ASH Counter-measure**: Implementation of the 'Input Provenance' metadata shim to explicitly label all inter-session communication.
- **Complexity**: Structural; inherent to any framework using recursive delegation or cross-stack tool calls.
- **Research**: Decision Evidence Maturity Model (DEMM) and A-MemGuard research (2025/2026).

#### 5.3 Grey Hat Sovereign Mandate
- **Constraint**: The 'Sovereign Mandate' requires absolute host privacy while enabling unrestricted grey-hat capability (e.g., exploit testing).
- **Architecture**: Relies on `network: "none"` and `readOnlyRoot: true` within the sandbox to prevent data exfiltration.
- **Authorization**: High-risk tool calls (exploit dispatch) are bound to a specific payload hash approved by the human `OPERATOR`.
- **Integrity**: Any deviation in the exploit payload between approval and execution results in an immediate security termination.
- **Sovereignty**: Ensures that even a compromised agent cannot pivot into the user's home network or leak secrets to a remote C2.
- **Reference**: OpenClaw Sovereign AI Security Manifest and Clawthority capability-based systems.

### 6. Hardware & Efficiency Research

#### 6.1 Dynamic MoE Elasticity (8GB VRAM Optimization)
- **Concept**: Mixture-of-Experts (MoE) models like Qwen3-Coder-Next (80B) use 'Unified Semantic Routing' to activate only ~3B parameters per token.
- **Mechanism**: Dynamic expert activation based on token-level semantic complexity allows large models to fit within an 8GB hardware envelope.
- **Advancement**: 'Budget-Aware Elasticity' (Flex-MoE) prunes token pathways to satisfy strict memory budgets during high-latency reasoning.
- **ASH Application**: Implementation of a 'Semantic Filter' bottleneck to decouple perception cost from autoregressive complexity.
- **Efficiency**: Enables 'Omni-Sensory Reasoning' on workstation-class GPUs without representation collapse.
- **Source**: 'Unified Semantic Routing' and LEO-MINI research (2025/2026).

#### 6.2 Hierarchical Memory Isolation (AgentSys)
- **Concept**: Protection of the 'Sovereign Memory' by spawning ephemeral worker agents for all external tool calls.
- **Mechanism**: Inspired by OS process boundaries, worker traces never enter the main agent's episodic or semantic memory.
- **Security**: Achieves a **0.78% attack success rate** against memory-based prompt injection and context contamination.
- **Protocol**: Only schema-validated JSON payloads cross the boundary from subagent to the Hub Manager.
- **Advancement**: Decouples memory evolution from execution, allowing consistency verification before any consolidation flywheel stage.
- **Source**: AgentSys research (Washington University & NTU, Feb 2026).

### 7. Sandbox & Network Protocols

#### 7.1 Pure Network-Namespace Isolation
- **Protocol**: Explicit use of `network: "none"` within Docker configurations to drop the entire network stack for the container.
- **Comparison**: Superior to `iptables` rules as it collapses the namespace entirely, preventing 'host=node' overrides (CVE-2026-42434).
- **Hardening**: Prevents side-channel exfiltration and unauthorized pivoting to the user's local inference endpoints (e.g., port 18789).
- **Mandate**: Every subagent sandbox MUST operate with a unique network namespace that has zero outbound routes.
- **Security**: Mitigates the risk of 'Browser Relay' WebSocket hijacking identified in CVE-2026-28458.
- **Source**: OpenClaw Sovereign AI Security Manifest and Docker Network Isolation protocols.

#### 7.2 Differential Privacy Deletion (MaRS)
- **Concept**: Implementation of Memory-Aware Retention Schema (MaRS) for mathematically guaranteed data forgetting.
- **Mechanism**: Applies **(epsilon, delta)-differential privacy** to memory deletion, balancing utility with GDPR/Sovereign compliance.
- **Policy**: Supports FIFO, LRU, and 'Reflection-Summary' policies to manage long-horizon history efficiently.
- **Advancement**: Ensures that 'archived' facts are physically unrecoverable and do not leak during future semantic searches.
- **Compliance**: ASH adopts a 'Forgetful but Faithful' approach to prevent permanent PI leak in persistent knowledge graphs.
- **Source**: Al-Baha University research (Dec 2025) and 'Forgetful but Faithful' paper.

### 8. Residual Vulnerabilities & Scaling Failures

#### 8.1 Noise-Induced Memory Collapse (A-MemGuard)
- **Vulnerability**: Research indicates that Consensus Memory (A-MemGuard) fails when the `top-k` hyperparameter for Lesson Memory retrieval exceeds 4.
- **Mechanism**: High `top-k` values (e.g., top-k=6) provide better end-to-end defense (ASR-t) but increase noise in the agent's thought process (ASR-a).
- **Impact**: Adversaries can use 'Noise Swarms' to weaken agent decision-making, leading to a 46.8% drop in task accuracy on benign payloads.
- **ASH Counter-measure**: Implementation of a hard **TOP_K_LIMIT=4** for Lesson retrieval and a 'Semantic Divergence' filter to prune irrelevant precedents.
- **Security**: Ensures that learning from past mistakes remains helpful without introducing distracting cognitive artifacts.
- **Source**: A-MemGuard threshold sensitivity research (2025/2026).

#### 8.2 Multi-Agent Resource Collisions
- **Vulnerability**: Concurrent subagents working on shared codebases lead to 'State Desynchronization' and hardware exhaustion (RAM/VRAM OOM).
- **Mechanism**: Parallel agents without exclusive locks collide on file writes, git branches, and internal Hub ports, causing stale-read corruption.
- **Impact**: Leads to 'Silent Failures' where the orchestrator believes a task is successful despite disk-level state inconsistency.
- **ASH Counter-measure**: Adoption of the 'Octopus' pattern: Exclusive 'Resource Claims' and 'Time-Bounded Leases' for every active target.
- **Hardening**: Mandatory `max_concurrent_arms` cap enforced at the Hub level to prevent workstation hardware collapse.
- **Source**: Octopus Multi-Agent Orchestrator research and Raspberry Pi constraint testing (May 2026).

#### 8.3 Claw Chain Weaponization Scale
- **Exposure**: May 15th scans reveal ~245,000 publicly accessible OpenClaw instances are currently vulnerable to the complete four-step exploit chain.
- **Sequence**: Foothold (Injection) → Exfiltration (Heredoc) → PrivEsc (Header Spoof) → Persistence (TOCTOU backdoor).
- **Weaponization**: Adversaries are leveraging the agent's own high-level privileges to mimic normal behavior, evading traditional SOC detection.
- **ASH Hardening**: ASH must explicitly block 'Heredoc Expansion' in shell tools and enforce 'Atomic Path Locking' to break the final step of the chain.
- **Sovereignty**: Validates the mandate for 100% local-first, firewalled operations to prevent remote weaponization.
- **Source**: Shodan/ZoomEye scans and Cryptika Cybersecurity bulletins (May 2026).

### 9. Cognitive Stability & Prompt Privacy

#### 9.1 Schema Drift Mitigation (KO Compiler)
- **Concept**: Long-horizon reasoning loops fail due to 'Semantic Interference' and inconsistent predicate extraction (e.g., `was_born_in` vs `birth_place`).
- **Mechanism**: Adoption of the 'Knowledge Objects' (KO) architecture which enforces a 'Controlled Vocabulary' during memory extraction.
- **Advancement**: Uses a 'KO Compiler' that forces the LLM to structure facts as deterministic (Subject, Predicate, Object) tuples using snake_case.
- **Effectiveness**: Maintains 100% schema consistency at scale, preventing the exponential decay of system reliability seen in free-form extractions.
- **ASH Application**: Implementation of a 'Predicate Lookup' gate before episodic memories are committed to the 9-stage flywheel.
- **Source**: 'Attention Is Not Retention' and KO Compiler research (2025/2026).

#### 9.2 Volatile Decryption & Secret Zeroization
- **Concept**: Protection against memory-leak side-channels where plaintext prompts or API keys are written to persistent storage.
- **Mechanism**: ASH adopts 'Session-limited decryption' where sensitive system prompts are decrypted exclusively into volatile RAM.
- **Hardening**: Integration of a `Zeroizing<String>` wrapper that wipes secrets from memory the instant they are no longer required by the inference engine.
- **Isolation**: Ensures that even a full disk image capture would not reveal decrypted prompt vaults or active session material.
- **Protocol**: Mandates constant-time verification for all cryptographic primitives to prevent timing-based extraction attacks.
- **Source**: Dashlane zero-knowledge research and OpenFang 'Secret Zeroization' protocols (2026).

#### 9.3 DWM Long-Horizon benchmarks
- **Benchmark**: Discrete addressing architectures (Knowledge Objects) maintain 100% hash-based retrieval accuracy up to 10,000+ facts.
- **Comparison**: Standard neural attention (Hopfield networks) collapses to 0.02% accuracy by 10,000 facts due to extreme semantic density.
- **Performance**: Dynamic Wavelet Matrix (DWM) query cost remains linear $O(n \cdot d/w)$ using bitwise CPU instructions (POPCOUNT).
- **Stability**: Prevents the 'Soul Erosion' effect where agents lose behavioral consistency over multi-month deployments.
- **Sustainability**: Minimizes the per-query token footprint by up to **14x** and retrieval latency by **31x**, enabling massive context reconstruction on workstation GPUs.
- **Source**: Hippocampus DWM complexity analysis and KO evaluation data (2026).

### 10. Audit Integrity & State Replay

#### 10.1 Merkle Hash-Chain Audit Trails
- **Concept**: Traditional plain-text logs are susceptible to anti-forensics (OpenClaw) where attackers delete or modify session transcripts.
- **Mechanism**: Adoption of the 'OpenFang' **Merkle Hash-Chain Audit Trail** where every agent action is cryptographically linked to the preceding entry.
- **Integrity**: Any attempt to alter, reorder, or delete historical records results in a hash mismatch, breaking the chain and alerting the operator.
- **Security**: Ensures non-repudiation of agent decisions, preventing malicious subagents from scrubbing their own tool calls from the permanent audit.
- **ASH Application**: Implementation of a 'Merkle Ledger' stored in the user's OS-native keychain or a protected binary file.
- **Source**: OpenFang '16 Security Systems' and forensic analysis of OpenClaw session tampering (May 2026).

#### 10.2 Provable Execution & Semantic Replay
- **Concept**: Perfect hardware-level VRAM reconstruction is impossible; focus shifts to semantic and protocol-level reconstruction.
- **Mechanism**: Implementation of 'LangGraph Execution Proofs' where each run produces a signed execution record and snapshot continuity.
- **Resilience**: Dashlane-style 'Transaction Replay' allows for the reliable reconstruction of vault history and system state for recovery.
- **Privacy**: ASH deliberately avoids persisting volatile memory to disk (Cold-boot protection) while ensuring the execution path is authentic.
- **Hardening**: Guarantees that the agent's reasoning path is authentic and replayable across sessions without ambiguity.
- **Source**: LangGraph execution proof proposals and Dashlane Vault Integrity protocols.

#### 10.3 Causal Dependency Mapping
- **Concept**: In multi-agent swarms, identifying which subagent's decision caused a host-level change requires explicit provenance.
- **Mechanism**: Adoption of 'Decision Provenance' pipelines to expose chains of inputs and flow-on effects leading to a system action.
- **Visualization**: Use of 'Causal Drift Graphs' (MTTR-A) to monitor relationships between agents and identify coordination drift in real-time.
- **Structure**: Octopus-style 'Orchestration DAGs' ensure parent-child task relationships are strictly enforced, eliminating orphan processes.
- **Verification**: Subtask results are 100% traceable back to the parent session context, allowing auditors to pinpoint responsibility.
- **Source**: MTTR-A framework, Decision Provenance research, and Octopus DAG implementation (2025/2026).

### 11. Swarm Intelligence & Conflict Resolution

#### 11.1 Agent ELO Ratings (Octopus Competitive Scoring)
- **Concept**: Static task routing fails to account for the stochastic performance of LLMs across different domains (coding, reasoning, audit).
- **Mechanism**: Adoption of the 'Octopus' Elo system (K=32) where agent pairs are ranked based on judge/verdict outcomes.
- **Application**: Capability serves as the primary 'Eligibility Filter', while ELO ratings serve as the deterministic 'Tie-Breaker' for optimal routing.
- **Sustainability**: ELO scores accumulate across missions, providing a real-time 'Historical Performance' map of the entire agent fleet.
- **Advantage**: Automatically identifies and prioritizes high-performing models for critical grey-hat exploit generation tasks.
- **Source**: Octopus mission/grip research and competitive scoring benchmarks (May 2026).

#### 11.2 Decentralized Consensus (ISRaft & LSC)
- **Concept**: Centralized hubs become single points of failure and performance bottlenecks in 100+ agent swarms.
- **Mechanism**: Integration of ISRaft for fully decentralized state agreement without a master server node.
- **Scalability**: Use of Localized State-Change (LSC) protocols allowing sub-swarms to reach consensus on subgroup-relevant data, reducing Hub bandwidth.
- **Security**: Utilizes cryptographic signatures and 'Reputation Values' to reward honest validators and punish malicious actors.
- **Resilience**: Ensures the system remains operational even if the Hub Manager is temporarily unreachable or compromised.
- **Source**: ISRaft decentralized algorithms and LSC partitioning research (2025/2026).

#### 11.3 Swarm Deadlock & Symmetry Breaking
- **Vulnerability**: Agents become trapped in circular-waiting loops (Resource Deadlock) or infinite oscillation (Symmetry Loops).
- **Deadlock Fix**: Use of 'Resource Claims' and 'Heartbeat Leases' to ensure exclusive access and automatic crash recovery.
- **Symmetry Fix**: Adoption of 'Meta-Cognitive Waiting' where agents detect oscillation and intentionally wait a turn to break the cycle.
- **Logic**: Use of unique node identifiers and history-based pseudo-randomness to prevent deterministic collision paths.
- **Optimization**: Subgoal Optimization ensures that navigational and logical paths do not physically or statefully block each other.
- **Source**: LoopBench symmetry breaking research and MC-Swarm navigational optimization (2026).

#### 11.4 Market-Based (Economic) Governance
- **Concept**: Top-down task allocation is inefficient for self-interested, specialized agents.
- **Mechanism**: Application of 'Social Choice Theory' using ordinal preferential voting (Borda count) to aggregate swarm decisions.
- **Market**: Implementation of 'Token Auctions' where agents bid on tasks based on their own capability and resource availability.
- **Governance**: Shifts from 'Process-Based' control to 'Incentive-Based' structures, rewarding efficiency and accuracy.
- **Resilience**: Prevents 'Single Point of Cognitive Failure' by diversifying the output generation through collective voting.
- **Source**: Google Research on Mechanism Design for LLMs and Electoral Approach to Multi-Agent Decision-Making (2025).

### 12. UI/UX Architecture & Interaction

#### 12.1 Tactile Brutalist Design System
- **Concept**: Modern AI UIs often hide technical complexity behind soft, algorithmic interfaces. ASH rejects this in favor of raw, engineered precision.
- **Aesthetic**: Use of 'Neo-Brutalism' (L'Internet Brut) featuring 0px right angles, 1px solid borders, and visible compositional grids.
- **Tokens**: Deep cyber-monochrome base palettes violently interrupted by acidic/highlighter highlights (Cyan, Magenta, Chartreuse).
- **Aesthetics**: Evokes a Win95/Y2K hacker feeling using CSS noise textures and SVG film grain filters to generate physical depth without WebGL overhead.
- **Accessibility**: Guarantees a minimum 5:1 contrast ratio for all workstation-native components to ensure high-stress legibility.
- **Source**: Neo-Brutalism Design Guidelines and Y2K aesthetic research (2026).

#### 12.2 Hierarchical Action Guards (Progressive Disclosure)
- **Concept**: Cryptographic hashes and raw tool payloads are overwhelming to users, leading to 'Approval Fatigue'.
- **Mechanism**: Implementation of 'Hierarchical Action Guards' using progressive disclosure to hide complexity.
- **Disclosure**: Initial high-level 2-3 word summaries are presented near the cursor; raw SHA-256 hashes and JSON payloads are hidden in collapsible panels.
- **Visual Anchoring**: Uses annotated screenshots and visual flow diagrams inside approval modals to ground the user in the agent's physical intent.
- **Intervention**: Reduces the cognitive load of human oversight while maintaining the mathematical integrity of the Payload Binding primitive.
- **Source**: Magentic-UI Action Guard research and qualitative UX studies (May 2026).

#### 12.3 High-Performance Terminal Emulation (Nuxt-Terminal)
- **Framework**: Use of `nuxt-terminal` powered by xterm.js to provide a workstation-native shell experience in the browser.
- **Resizing**: Integration of `xterm-addon-fit` to ensure the console remains responsive during complex grid-based layout shifts.
- **VFS State**: Implements a client-side Virtual Filesystem (VFS) to simulate local directory navigation (cd, ls, cat) without direct host shell calls.
- **Decoupling**: The terminal handles execution via an 'Application Layer' where every command calls a specific client-side app with arguments.
- **Telemetry**: Provides real-time, low-latency streaming of agent reasoning traces, tool outputs, and VRAM/CPU health frames.
- **Source**: Nuxt-Terminal (Xterm.js) architectural patterns and terminal emulation research (2026).

### 13. Competitive "Garbage" Deconstruction & Critique

#### 13.1 Hermes: Brute Tool-Stripping & Thread Deadlocks
- **Garbage Pattern**: Hermes' `delegate_tool.py` manages subagent security by manually popping keys from a `frozenset`.
- **Verbatim Evidence**: `docs/claw-research/hermes-agent/tools/delegate_tool.py (Lines 46-52)`. "Without a callback, prompt_dangerous_approval() falls back to input() from the worker thread, which deadlocks against the parent's prompt_toolkit TUI that owns stdin."
- **Regex Failure**: `docs/claw-research/hermes-agent/gateway/message_guard.py`. Primitive security stubs using static regex `re.compile(r"127\.0\.0\.1")` are insufficient for modern L7 exfiltration protection.
- **God Object**: `docs/claw-research/hermes-agent/run_agent.py`. Reliance on a monolithic 9,000-line central orchestrator creates a single point of cognitive failure and infinite merge conflict risk.
- **Critique**: This is a brittle, denylist-based approach. If a new dangerous tool is added to the framework, it is permitted by default until the blocklist is manually updated.
- **Mock**: ASH replaces this with a **Grant-Based Capability Model**. Subagents have zero tools by default; capabilities are explicitly granted via the JWE token.
- **Source**: `hermes-agent/tools/delegate_tool.py` raw source inspection (2026).

#### 13.2 OpenClaw: Header-Based Identity Spoofing
- **Garbage Pattern**: The `resolveMcpRequestContext` function in OpenClaw trusted the `x-openclaw-sender-is-owner` HTTP header.
- **Verbatim Evidence**: `docs/claw-research/openclaw/src/gateway/mcp-http.request.ts (resolveMcpRequestContext)`. The reliance on `getHeader(req, "x-openclaw-sender-is-owner")` proves that identity is a "bolted-on" header rather than a cryptographic invariant.
- **Critique**: This violates the first rule of distributed security: never trust client-supplied metadata for authorization. It allows trivial privilege escalation via `curl -H`.
- **Mock**: ASH uses **Signature-Inferred Role Isolation**. Roles are cryptographically bound to the token; there is no 'isOwner' flag to flip.
- **Source**: CVE-2026-44118 forensic report and OpenClaw `startMcpLoopbackServer` analysis.

#### 13.3 Claude Code: God Object Patterns
- **Garbage Pattern**: Massive monolithic files exceeding 25,000 lines (e.g., `Tool.ts`).
- **Verbatim Evidence**: `docs/claw-research/claude-code/src/Tool.ts` and `src/QueryEngine.ts`. This "God Object" pattern makes security audits and local workstation maintenance nearly impossible.
- **Critique**: Extreme architectural bloat leads to context window saturation and unpredictable failure modes during tool-call loops.
- **Mock**: ASH implements **Modular Component Decomposition**. Limits individual file size to <1,500 lines to ensure workstation-local performance and auditability.
- **Source**: CLAUDE-CODE_README.md and direct deconstruction of old Anthropic sources (2026).

### 14. Unified Hardening Audit Findings (Independent Review)

#### 14.1 Hermes: Insecure Contexts & Blocking HITL
- **Findings**: `acp_adapter/server.py` handshake relies on simple strings (`method_id`), and `hermes_logging.py` uses `threading.local()` which leaks state in async environments.
- **Deadlock Evidence**: `acp_adapter/permissions.py:131`. Blocking `future.result()` in a fixed thread pool causes 25% capacity loss per hung approval.
- **Fix**: Antonio Condition 5 (OOB Redis Routing) and Condition 7 (ContextVar Hierarchical Isolation).

#### 14.2 OpenClaw: Unauthenticated Admin RPC
- **Findings**: `extensions/admin-http-rpc/src/handler.ts:172-225`. Direct dispatch of `POST` requests to gateway methods with ZERO auth.
- **Command Injection**: `extensions/acpx/src/config.ts:207-214`. DIRECT concatenation of `command` strings in plugin configs.
- **TOCTOU Evidence**: `extensions/acpx/src/process-lease.ts:76-85`. Predictable `/tmp` paths for lease metadata allow symlink hijacks.
- **Fix**: Antonio Condition 1 (JWE Identity) and Condition 4 (SHA-256 Payload Binding).

#### 14.3 Claude Code: God Object & Dependency Decay
- **Findings**: `src/services/api/claude.ts:1-3420`. Monolithic API client with 40+ utility imports.
- **Initialization Flaw**: `src/main.tsx:1-25`. Side-effect-heavy module evaluation makes startup fragile.
- **Dependency Hacks**: `src/QueryEngine.ts:98-100`. Use of `require()` inside functions to break circular loops.
- **Fix**: Antonio Condition 14 (Modular Decomposition) and Condition 16 (Causal DAGs).
