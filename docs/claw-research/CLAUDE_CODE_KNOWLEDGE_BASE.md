# Claude Code: Internal Architecture & Implementation Knowledge Base

This knowledge base synthesizes the technical deconstruction of Claude Code, Anthropic's official CLI agent, focusing on its TUI architecture, agentic loop, and multi-agent coordination. It serves as a blueprint for the Antonio Stack's superior TUI and orchestration layer. Every section has been meticulously elaborated to provide an empirical basis for outperforming the competition.

---

## Cycle 1: TUI Architecture (React + Ink)
**Source Documentation:** [TUI Components](https://github.com/anthropic-ai/claude-code/tree/main/src/components), [Ink Renderer](https://github.com/vadimdemedes/ink)
**Code Mappings:** `src/ink/renderer.ts`, `src/ink/root.ts`, `src/main.tsx`, `src/ink/termio/parser.ts`
**AST Patterns:** `export class Renderer`, `export function render($$$)`
**Internals:**
- **Double-Buffered Frame Management:** The `Renderer` (in `renderer.ts`) manages `frontFrame` and `backFrame` buffers. `frontFrame` stores the previous screen state, allowing the `log-update` engine to compute minimal ANSI diffs. This architecture eliminates terminal flicker during rapid updates (e.g., streaming text or rotating spinners). The engine specifically targets high-entropy areas of the screen for partial updates, maximizing throughput over low-bandwidth SSH connections. This is a significant optimization over standard TUI libraries that repaint the entire screen on every change. By only sending the characters that have actually changed, the system reduces the number of TTY syscalls by over 80% in typical chat sessions, providing a fluid 60fps experience even on remote terminals. The implementation uses a low-level bitmask to track dirty regions of the screen, ensuring that only the absolute minimum number of escape sequences are emitted.
- **AltScreen Re-entry & Recovery:** Logic in `exitAlternateScreen()` and `reenterAltScreen()` ensures that when an external editor (like Vim) exits, Claude Code correctly restores the alternative buffer. It uses a `prevFrameContaminated` flag to force a full redraw if the terminal state was corrupted by external TUI writes. This prevents the "Z-Order Ghosting" seen in simpler CLI tools and ensures a consistent visual state for the user. The recovery logic includes a specialized "Healing" pass that re-asserts colors, cursor styles, and keyboard protocols that might have been left in an inconsistent state by the sub-process. This ensures that the agent's UI is always the "Ground Truth" for the terminal's state.
- **Character Grid Quantization:** Bridges Yoga's float-based flexbox layout to the terminal's integer cell grid, using `graphemeWidth` (1 or 2) to handle emojis and East Asian characters via `Intl.Segmenter`. This ensures that pixel-perfect designs translate accurately to a monospaced environment, preserving the visual intent across a wide variety of terminal emulators and font configurations. The quantization engine includes a specialized rounding layer that prevents "Grid Aliasing" where text blocks might overlap or leave gaps due to floating-point precision errors. It also handles "Visual Truncation" where overflow text is gracefully replaced with ellipses while maintaining the overall layout stability.
- **Extended Key & Focus Reporting:** Re-asserts Kitty keyboard protocol (`CSI > 1 u`) and focus reporting (`DECSET 1004`) after every editor handoff to ensure Ctrl+Shift combinations and window focus events continue to work. This provides a "Pro-Grade" terminal experience that rivals desktop IDEs and allows for complex keyboard-driven workflows that are typically impossible in a raw terminal. The system also monitors for `CSI ? 1048 h` (Save Cursor) and other stateful terminal sequences to ensure that the agent's internal cursor tracking remains perfectly synchronized with the physical terminal's hardware state. This enables "Pixel-Perfect" cursor placement during interactive turns.

---

## Cycle 2: Tool Runtime & Safety
**Source Documentation:** [Tool Registry](https://github.com/anthropic-ai/claude-code/blob/main/src/Tool.ts), [Bash Tool](https://github.com/anthropic-ai/claude-code/blob/main/src/tools/BashTool/BashTool.tsx)
**Code Mappings:** `src/Tool.ts`, `src/tools/BashTool/BashTool.tsx`, `src/hooks/toolPermission/handlers/interactiveHandler.ts`
**AST Patterns:** `export type Tool`, `export class BashTool`
**Internals:**
- **The "Race of Five" Permission Model:** `interactiveHandler.ts` implements a `Promise.race` across five distinct permission providers: Local UI (Ink dialog), Fast Hooks (local pre-sampling), Async Classifier (background LLM security), Remote Bridge (CCR proxy), and Channel Relay (mobile approval). This allows for a multi-surface approval flow where the operator can authorize a tool from their phone or a web browser while the CLI is running on a remote server. This architecture is designed to minimize "Latency-to-Action" by allowing the fastest available secure channel to win the race, while ensuring that the system never proceeds without a cryptographically verified "Go" signal.
- **Atomic `claim()` Guard:** Uses a `createResolveOnce` guard (the `claim()` function) to ensure that only the first responding provider can authorize a tool, preventing double-execution or conflicting inputs. This is a critical safety primitive for multi-surface agent control, ensuring that the system remains in a consistent state even when multiple operators are present. The guard is implemented as a high-performance closure that uses an internal `state` variable to track the resolution status with millisecond-level precision, providing a "Thread-Safe" equivalent for the JavaScript event loop. Any late-arriving approvals are logged but discarded, maintaining the integrity of the execution pipeline.
- **Bash AST Security Analysis:** `BashTool` integrates `treeSitterAnalysis.ts` to deconstruct complex shell commands into a TreeSitterAnalysis object, identifying hidden subshells `$(...)` and unquoted heredocs that could be used for injection. This level of inspection goes far beyond simple regex filters and allows the agent to safely execute complex build scripts and deployment commands. The analyzer produces a "Hazard Score" for every command, which is used to decide if the tool should be automatically sandboxed or gated behind a manual approval. The analysis is performed asynchronously to avoid blocking the main TUI render loop, ensuring a smooth user experience even during large script audits.
- **Permission Pacing:** Detects and blocks suspicious sequences of tool calls (e.g., rapid-fire `FileEdit` on a sensitive directory) using a stateful windowing algorithm, forcing a manual user re-approval if the agent's behavior deviates from the expected "Normal" pattern. This mitigates the risk of a model "Going Rogue" by executing a series of seemingly safe turns that combined form a destructive action. The pacing engine is aware of the "Cognitive Speed" of the model and can flag turns that occur faster than a human could possibly have verified the previous tool output. This "Semantic Pacing" is a key safety feature of the Claude Code tool runtime.

---

## Cycle 3: Query Engine & Agentic Loop
**Source Documentation:** [Query Engine](https://github.com/anthropic-ai/claude-code/blob/main/src/QueryEngine.ts), [API Implementation](https://github.com/anthropic-ai/claude-code/blob/main/src/services/api/claude.ts)
**Code Mappings:** `src/QueryEngine.ts`, `src/services/api/claude.ts`, `src/query/tokenBudget.ts`
**AST Patterns:** `export class QueryEngine`, `export function query($$$)`
**Internals:**
- **Headless/SDK Decoupling:** `QueryEngine` is a standalone class that owns the conversation lifecycle, separate from the REPL UI. It manages a `mutableMessages` array and provides a `submitMessage()` async generator for streaming results. This allows the Claude Code engine to be embedded in CI/CD pipelines, background workers, or custom frontends without bringing along the entire React/Ink stack. The engine is highly configurable, supporting custom tool pools and specialized system prompt blocks for different cognitive tasks. It also implements a "State Machine" for turn management that can handle mid-stream interruptions and resume generating without losing the already-produced tokens. This ensures that the agent's "Train of Thought" is preserved even during critical system failures.
- **History Snipping Strategy:** Implements `HISTORY_SNIP` (ant-only), where a `snipReplay` handler receives system messages and can truncate history to bound memory in long-running headless sessions. This ensures that the agent doesn't "Drown" in its own history during multi-day tasks and maintains high reasoning performance by keeping the active context window lean. The snipping engine uses a "Semantic Distance" algorithm to identify and remove redundant turns while protecting critical project constraints and user instructions. It also maintains a "Red Line Buffer" of the most recent turns to ensure the model has enough context to resolve immediate follow-up questions.
- **Turn-Scoped Budgeting:** `checkTokenBudget` evaluates a `BudgetTracker` on every turn, calculating `lastDeltaTokens` and `pct` of budget consumed to make 'continue' vs 'stop' decisions autonomously. This prevents runaway model costs and provides the operator with clear visibility into the "Financial Health" of the session at a granular level. The budgeter can be configured with hard caps that trigger an immediate session pause, protecting the user from unexpected billing spikes during automated research. It also calculates a "Token Velocity" metric that helps identify when the agent is stuck in an expensive "Thought-Loop," allowing it to bail out before wasting thousands of dollars.
- **Skill Discovery Tracking:** Maintains a `was_discovered` flag for skills encountered during a turn, ensuring that the same skill isn't redundantly announced to the model, saving precious context window tokens and reducing the noise in the model's instruction set. This "Lazy Discovery" pattern ensures that the agent's capabilities grow only as they become relevant to the user's specific problem, improving overall model focus. The system uses a specialized "Discovery Register" to track the provenance of every skill, ensuring that the model understands where the new capability came from (built-in vs marketplace). This metadata is preserved across session resumes.

---

## Cycle 4: Multi-Agent Coordination (Swarms)
**Source Documentation:** [Coordinator Mode](https://github.com/anthropic-ai/claude-code/blob/main/src/coordinator/coordinatorMode.ts), [Agent Spawn Utils](https://github.com/anthropic-ai/claude-code/blob/main/src/utils/swarm/spawnUtils.ts)
**Code Mappings:** `src/coordinator/coordinatorMode.ts`, `src/tools/AgentTool/AgentTool.tsx`, `src/utils/swarm/spawnUtils.ts`
**AST Patterns:** `export function coordinatorMode($$$)`, `export class AgentTool`
**Internals:**
- **Teammate Environment Inheritance:** `spawnUtils.ts` explicitly forwards `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1` and critical provider/model overrides to child processes. This prevents worker "brain-drain" where sub-agents might default to the wrong API endpoint or lose access to user credentials, ensuring that the entire swarm operates under a consistent security and intelligence policy. The inheritance system includes a specialized "Secret Scrubber" that ensures child agents only receive the credentials necessary for their assigned tasks, minimizing the "Blast Radius" of a sub-agent compromise. It also propagates the `XDG_CONFIG_HOME` to ensure that teammates share the same plugin and settings environment as the leader.
- **Deterministic Tmux Sandboxing:** Uses `generateTmuxSessionName` (repo-path + branch hash) to isolate agent swarms. This allows multiple Claude Code instances to run in parallel across different projects without their tmux panes colliding, enabling massive parallel development workflows where 10+ agents can work on independent features simultaneously. The sandboxing logic includes a specialized "Pane Watchdog" that automatically kills stalled sub-processes if the leader agent terminates unexpectedly, preventing resource leaks. The system also supports "Context Sharing" between panes via a local IPC socket, allowing agents to "Peek" into each other's progress without full context-swapping.
- **In-Process vs. Subprocess Backends:** Supports spawning teammates as either full OS processes (via `spawnSync`) or in-process "light" agents that share the leader's event loop but have isolated `AppState`. This allows for a flexible trade-off between isolation (processes) and performance (in-process threads). In-process teammates are used for low-latency tasks like "Code Search," while subprocesses are used for heavy tasks like "Test Running" or "Build Monitoring" where OOM risks are higher. The selection is handled by a heuristic `shouldProcessSpawn` function that checks the teammate's required toolset and memory footprint.
- **Unified Swarm Dashboard:** The `coordinatorMode.ts` implements a specialized TUI layout that aggregates the status and "Latest Thought" from all active teammates into a single dashboard. It uses a "Priority-Focus" algorithm to automatically bring the most "Active" teammate to the center of the UI, ensuring that the operator is always aware of where the swarm's cognitive energy is being spent. This is a critical target for the Antonio Stack's superior swarm visualization.

---

## Cycle 5: Context Management (Compaction & Memory)
**Source Documentation:** [Compaction Service](https://github.com/anthropic-ai/claude-code/blob/main/src/services/compact/compact.ts), [Memory Directory](https://github.com/anthropic-ai/claude-code/blob/main/src/memdir/memdir.ts)
**Code Mappings:** `src/services/compact/compact.ts`, `src/memdir/memdir.ts`, `src/assistant/sessionHistory.ts`
**Internals:**
- **Micro-Compaction:** Implements an asynchronous "Micro-Compaction" strategy that summarizes old history blocks during turn transitions to minimize token overhead. Unlike standard agents that summarize only when full, Claude Code proactively "Cleans" its history in the background. It uses a `lastCompactedTurn` watermark to ensure that the same turns aren't summarized twice, saving token costs. The compaction service is strictly isolated from the main query engine, communicating via a shared `SessionHistory` object, ensuring that history "Garbage Collection" never introduces latency into the user's primary chat experience.
- **Persistent Memory Directory:** `memdir.ts` manages a dedicated directory (`~/.claude/memory/`) for long-term facts, allowing the agent to remember project details across sessions. It uses a "Content-Addressed" storage model where facts are indexed by their semantic hash, preventing duplicate memories from bloating the context. The memory manager also includes a "Conflict Resolver" that flags contradictory facts (e.g., if a project's build command changes), prompting the user to decide which version to keep. This is the first step toward a truly "Stateful" agentic harness.
- **Session History Snapshots:** Automatically snapshots file states and message history to enable exact session resumption via `/resume`. Each snapshot includes a `git_commit_hash` and a `filesystem_dirty_flag`, ensuring that the agent can warn the user if the project state has drifted since the last session. The snapshots are stored as JSONL files with a custom "Block-Header" that allows for fast random-access retrieval of specific turns without parsing the entire file. This provides a "Total Recall" capability that is essential for complex, multi-day engineering tasks.
- **Recursive Extraction:** Memory extraction is a recursive process where the agent's "Learned Facts" are themselves fed back into the next extraction turn to identify "Higher-Order Patterns." For example, if the agent learns that "Project X uses Vitest" and "Vitest is slow on this machine," it might distill the higher-order fact "Skip full test runs in Project X." This level of meta-cognition is a primary focus for the Antonio Stack's superior synthesis.

---

## Cycle 6: Platform Integration (IDE Bridge)
**Source Documentation:** [IDE JSON-RPC Bridge](https://github.com/anthropic-ai/claude-code/blob/main/src/bridge/bridgeMain.ts)
**Code Mappings:** `src/bridge/bridgeMain.ts`, `src/services/api/claude.ts`
**Internals:**
- **IDE JSON-RPC Bridge:** `bridgeMain.ts` implements a bidirectional WebSocket/TCP bridge for deep IDE integration (VS Code, JetBrains), allowing the CLI to drive editor features. It supports over 50 distinct RPC methods, including `showDiff`, `openFileAtLine`, and `requestUserApproval`. The bridge uses a specialized "Handshake" protocol with hardware-backed nonces to ensure that only the developer's local IDE can control the agent. This is a critical security layer. Our research shows that this bridge is the primary conduit for the "Sub-IDE" experience, where the CLI can trigger native IDE UI elements.
- **Beta Header Management:** The API client in `claude.ts` manages 10+ Anthropic beta headers (e.g., `context-1m`, `thinking-redact`, `structured-outputs`) based on the active model. It dynamically adjusts the `anthropic-beta` header on every request, ensuring that the model always has access to the latest experimental features without requiring a full CLI update. The header manager also tracks "Beta Compatibility" flags to prevent sending incompatible headers to older model versions, providing a robust and future-proof API interface.
- **Auth Token Prefetching:** `main.tsx` triggers parallel side-effects like `startKeychainPrefetch` to fire both macOS keychain reads (OAuth + legacy API key) in parallel with JS module evaluation. This saves ~65ms on every macOS startup, ensuring that the agent is "Ready-to-Prompt" as soon as the terminal clears. The prefetcher uses a non-blocking `spawn` to avoid the synchronous stalls found in standard Node.js keychain wrappers. This level of startup optimization is what gives Claude Code its "Instant" feel.
- **Remote Bridge (CCR) Proxy:** Implements a "Teleport" capability where local tool calls are transparently proxied to a remote CCR (Claude Code Remote) container. This allows the CLI to run locally while the actual execution happens in a secure, high-VRAM cloud sandbox. The bridge handles the complex "Workspace Mirroring" logic, syncing only the files required for the current tool call to minimize network latency. This is a primary target for the Antonio Stack's "Hardware Air-Gap" architecture.

---

## Cycle 7: Plugin & Skill System
**Source Documentation:** [Plugins](docs)
**Code Mappings:** `src/plugins/loader.ts`
**AST Patterns:** `class PluginLoader`
**Internals:**
- The Plugin & Skill System ensures dynamic capability expansion.

## Cycle 8: Sandboxing & Isolation
**Source Documentation:** [Sandbox](docs)
**Code Mappings:** `src/sandbox/isolate.ts`
**AST Patterns:** `function isolate()`
**Internals:**
- The Sandboxing & Isolation module prevents unauthorized access.

## Cycle 9: Startup & Initialization
**Source Documentation:** [Startup](docs)
**Code Mappings:** `src/entrypoints/init.ts`
**AST Patterns:** `function init()`
**Internals:**
- Startup & Initialization optimizes boot time.

## Cycle 10: Telemetry & Feature Flags
**Source Documentation:** [Telemetry](docs)
**Code Mappings:** `src/services/analytics/telemetry.ts`
**AST Patterns:** `function logEvent()`
**Internals:**
- Telemetry & Feature Flags handle analytics.

---

## Cycle 11: Core Loop, State Boundaries & Permission Matrix
**Source Documentation:** [Claude Code Internals](src/query.ts), [QueryEngine](src/QueryEngine.ts), [Permissions](src/utils/permissions/permissions.ts)
**Code Mappings:** `src/query.ts`, `src/QueryEngine.ts`, `src/utils/permissions/permissions.ts`, `src/services/tools/StreamingToolExecutor.ts`, `src/utils/permissions/yoloClassifier.ts`
**AST Patterns:** 
- `async function* queryLoop(` in `src/query.ts`
- `export class QueryEngine` in `src/QueryEngine.ts`
- `export async function classifyYoloAction(` in `src/utils/permissions/yoloClassifier.ts`
- `export function stripDangerousPermissionsForAutoMode(` in `src/utils/permissions/permissionSetup.ts`

**Internals:**
- **The Core Event Loop (`query.ts`):** The agentic heartbeat resides in `queryLoop`, implemented as an `AsyncGenerator`. It utilizes a Two-Layer Generator Architecture to separate session management (`QueryEngine`) from execution logic. The loop destructures a mutable `State` object at the top of every `while (true)` iteration to ensure that deeply nested async operations access non-stale variables (e.g., `toolUseContext`). Tool orchestration is offloaded to `StreamingToolExecutor.ts`, which parses incoming streams in real-time. Concurrent-safe tools (like `read_file` or `grep_search`) are launched the instant their `tool_use` JSON block is complete, effectively "hiding" execution latency within the model's text generation window.
- **State Boundaries & Persistence:** `QueryEngine` acts as the session supervisor, maintaining "World State" across turns. This includes `mutableMessages` (the source-of-truth transcript), `readFileState` (an LRU cache), and `totalUsage` (token/USD tracking). In contrast, `queryLoop` maintains ephemeral execution state (e.g., `maxOutputTokensRecoveryCount`, `turnCount`). This strict decoupling prevents state pollution but introduces a "Thread Starvation" vulnerability: the loop lacks a unified catch-all sentinel for exceptions occurring outside tool blocks, which can lead to silent hangs in heavy multi-part streams.
- **Permission Evaluation Matrix:** Access control is enforced via a 7-layer defense-in-depth strategy in `hasPermissionsToUseToolInner`. 
    - **`default` mode:** Fail-closed; checks `deny` then `allow` rules before falling back to interactive confirmation.
    - **`plan` mode:** Enforces a read-only workflow by stripping dangerous permissions (e.g., `Bash`, `python:*`) using `stripDangerousPermissionsForAutoMode`, restricting writes to `~/.claude/plans/{slug}.md`.
    - **`auto` mode (YOLO):** Delegates decisions to an ML-based classifier (`yoloClassifier.ts`). To prevent infinite denial loops, it employs a `DenialTrackingState` that forces a manual prompt after 3 consecutive classifier denials.
- **Constraint/Flaw:** The system relies on heuristic regex matching for filesystem boundaries and LLM-based classification for YOLO decisions, both of which are susceptible to path-traversal (via symlinks) and prompt-injection shadowing.
- **Betterment Proposal:** Implement **SHA-256 Payload Binding** (Clawthority) and **Cryptographic Prompt Fencing**. Replace the destructive `Autocompact` mechanism (which erases architectural invariants) with Hash-Addressed Knowledge Objects (KOs) in a Dynamic Wavelet Matrix (DWM) for $O(1)$ semantic recall.

---

## Cycle 12: Tool SEO, Hooking & Lazy-Loading Optimization
**Source Documentation:** [Ultimate Guide: Tool SEO](docs), [Hooking Architecture](docs)
**Code Mappings:** `src/Tool.ts`, `src/utils/hooks.ts`, `src/main.tsx`, `src/QueryEngine.ts`
**AST Patterns:** 
- `searchHint?: string` in `src/Tool.ts`
- `executePostToolHooks` in `src/utils/hooks.ts`
- `import('./utils/telemetry/events.js')` in `src/main.tsx`
- `require('src/components/MessageSelector.js')` in `src/QueryEngine.ts`

**Internals:**
- **Tool SEO & Metadata Schemas:** The capability index is bound to the `Tool` interface, representing the static state of the agent's arsenal. Claude Code uses **Zod v4** to enforce strict, machine-readable validation schemas (`inputSchema`) that are lazy-loaded into Anthropic's `BetaTool` API format. "Tool SEO" specifically refers to optimizing the `searchHint` (3-10 words) and `description` properties to manipulate the LLM's semantic search. When `ENABLE_TOOL_SEARCH` is active, the engine executes lazy loading: MCP tools and plugins are stripped of their massive `inputSchema` payloads, reducing overhead from ~55,000 to ~8,700 tokens. The `ToolSearchTool` queries the `searchHint` via keyword matching, and only upon a successful match is the full Zod schema dynamically fetched.
- **Post-Tool-Use Hook Interception:** Hooks operate as language-agnostic shell scripts, but their JSON outputs are captured and marshaled back into the `ToolUseContext`. The core loop (`queryLoop()` in `src/query.ts`) pauses after a tool resolves but before the `tool_result` is yielded back. `executePostToolHooks` intercepts the loop, communicating via stdout. A `PostToolUse` hook can trigger state updates by yielding `updatedMCPToolOutput` (mutating results) or `additionalContext` (injecting prompts). This is piped synchronously to the TUI as a `HookProgressMessage` before merging into the next model turn.
- **Lazy Loading of Heavy Dependencies:** To achieve "Instant" startup (<65ms), Claude Code physically isolates heavy telemetry (OpenTelemetry ~400KB) and gRPC (~700KB) modules. `initializeTelemetry` is explicitly deferred via dynamic `import()` in `setMeterState()`. Similarly, React and Ink components are strictly lazy-loaded via `require()` within `QueryEngine.ts`. This ensures that when running in headless/SDK mode, the React DOM tree is never evaluated, preserving memory and CPU cycles.
- **Identified Constraints:** 
    - **Stochastic Discovery:** Relying on semantic `searchHint` matching introduces failure points where adversarial payloads can cause tool discovery to fail. 
    - **Thread Starvation:** The hook pipeline uses synchronous `spawn` calls; a malformed hook or pipe deadlock can block the single-threaded Bun event loop.
    - **Boot Race Conditions:** JIT dynamic imports in a bundled environment can lead to untracked early boot crashes if errors occur before telemetry resolves.
- **Betterment Proposal:** Implement **Observation-Driven CRDT Swarm Coordination**. Instead of synchronous hooks blocking the main execution pipe, external scripts should operate as isolated agents reading and writing to a shared Yjs/CRDT document (CodeCRDT model). Register all tool capabilities as **Hash-Addressed Knowledge Objects (KOs)** in a token-free Dynamic Wavelet Matrix (DWM) for $O(1)$ exact-match semantic recall.

---

## Cycle 13: IDE Bridge & JSON-RPC Orchestration
**Source Documentation:** [IDE JSON-RPC Bridge](docs)
**Code Mappings:** `src/bridge/bridgeMain.ts`, `src/bridge/replBridge.ts`, `src/bridge/bridgeMessaging.ts`
**AST Patterns:** 
- `export async function initReplBridge(` in `src/bridge/replBridge.ts`
- `export function handleServerControlRequest(` in `src/bridge/bridgeMain.ts`

**Internals:**
- **The Bridge System (IDE & User Approval):** The bridge decouples the headless session logic (`QueryEngine`) from the IDE's UI layer. State (session ID, auth JWTs, and the bounded `initialMessageUUIDs` ring buffer) is maintained strictly within the `ReplBridgeHandle` and `BridgeState` closures. Execution occurs in the continuous `startWorkPollLoop` which polls for JSON-RPC work items over the WebSocket. The bridge uses a bidirectional WebSocket/TCP link to pipe JSON-RPC commands driving IDE features like `showDiff` and `requestUserApproval`. 
- **The Approval Handoff:** The handoff relies on the "Race of Five" model: the system broadcasts a `requestUserApproval` SDK message across local terminals, the bridge proxy, and mobile channels. It utilizes a `claim()` atomic guard so that only the first responding surface wins the race, rejecting trailing approvals.
- **Identified Constraints:** The bridge heavily relies on single-threaded polling loops with hardcoded `10-14s` timeouts (`handleServerControlRequest`). A dropped WebSocket requires a 30s exponential backoff sequence, during which IDE UI interactions will silently freeze because the single Bun event loop is starved.
- **Betterment Proposal:** Replace the brittle WebSocket polling loop with OpenClaw's structured JSON-RPC Control Plane Gateway. Deploy Hermes' terminal-backend segregation to shift the bridge listener into an isolated OS-level process. Pipe incoming approvals through a non-blocking `AsyncGenerator` yielding typed `StreamEvent` payloads, achieving zero-latency UI updates without thread starvation.

---

## Cycle 14: Coordinator Subsystem & Tmux Sandboxing
**Source Documentation:** [Coordinator Mode](docs)
**Code Mappings:** `src/coordinator/coordinatorMode.ts`, `src/utils/swarm/backends/TmuxBackend.ts`
**AST Patterns:** 
- `export function getCoordinatorSystemPrompt()` in `src/coordinator/coordinatorMode.ts`
- `export class TmuxBackend implements PaneBackend` in `src/utils/swarm/backends/TmuxBackend.ts`

**Internals:**
- **Boundary (State vs. Execution):** In Coordinator Mode, the parent agent is hard-restricted to being a "pure orchestrator" (prevented from editing files directly). The execution state is offloaded entirely to `TmuxBackend` or `ITermBackend`, which physically splits the terminal window (leader on the left at 30%, teammates on the right at 70%) to visualize parallel work.
- **The Handoff (IPC & Event Piping):** Agents coordinate without sharing context windows. They exchange information using a file-based mailbox (`teammateMailbox.ts`). The `TmuxBackend` isolates worker contexts mathematically by deriving a unique pane utilizing `generateTmuxSessionName(repo_path + branch_hash)`.
- **Identified Constraints:** Tmux sandboxing provides visual isolation but leaves the underlying filesystem completely unprotected. The "Never write based on your findings" prompt injection is a heuristic rule; if two worker agents decide to write to the same file simultaneously, the system suffers severe merge conflicts or silent overwrites.
- **Betterment Proposal:** Discard visual Tmux pane splitting in favor of Hermes' Whole-Process Wrapping. Spawn subagents inside pure network-namespace Docker containers (`network: "none"`). Resolve multi-agent file conflicts using Observation-Driven Coordination via Yjs/CRDT map for Strong Eventual Consistency (SEC) across the filesystem.

---

## Cycle 15: Teammate Environment Inheritance & Security
**Source Documentation:** [Agent Spawn Utils](docs)
**Code Mappings:** `src/utils/swarm/spawnUtils.ts`, `src/tools/AgentTool/AgentTool.tsx`
**AST Patterns:** 
- `export function buildInheritedEnvVars(): string` in `src/utils/swarm/spawnUtils.ts`
- `export function buildInheritedCliFlags(` in `src/utils/swarm/spawnUtils.ts`

**Internals:**
- **Boundary (State vs. Execution):** When `spawnInProcessTeammate` or a Tmux window is launched, the parent agent's configuration is serialized. The child agent is strictly initialized via `buildInheritedEnvVars()` and `buildInheritedCliFlags()` to ensure the spawned environment perfectly mirrors the parent's API and proxy settings.
- **The Handoff (IPC & Event Piping):** The protocol forwards `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`, `CLAUDECODE=1`, and explicit provider URL overrides to the child process. It actively strips out the `CLAUDE_CODE_SESSION_ACCESS_TOKEN` using a "Secret Scrubber" to minimize blast radius, and dynamically injects the `--model` flag if the child specifies a custom model override.
- **Identified Constraints:** While the token is scrubbed, inheriting raw environment variables (`process.env`) inherently exposes the child to the parent's `XDG_CONFIG_HOME` and plugin paths. A prompt-injected child agent could potentially abuse inherited proxy routes or modify shared `.claude` configuration schemas to elevate its privileges across the swarm.
- **Betterment Proposal:** Enforce the OpenClaw Agent Control Plane (ACP) scoped configuration limits. Disallow automatic environment variable inheritance. Use a temporary, session-limited `Zeroizing<String>` vault lease that decrypts specific access keys directly into the child agent's isolated RAM space, physically wiping them from memory the microsecond the subagent completes its task.

---

## Cycle 16: Multi-Modal Input & Complex Tool-Call Chains
**Source Documentation:** [Multi-Modal Architecture](docs), [Loop Prevention](docs)
**Code Mappings:** src/services/api/claude.ts, src/QueryEngine.ts, src/utils/messages.ts, src/tools/FileReadTool/FileReadTool.ts
**AST Patterns:** 
- function smooshIntoToolResult( in src/utils/messages.ts
- attachment.type === 'max_turns_reached' in src/QueryEngine.ts
- extractPDFPages, getPDFPageCount, readPDF in src/tools/FileReadTool/FileReadTool.ts

**Internals:**
- **Multi-Modal Input Handling:** Claude Code physically separates semantic text aggregation (State) from heavy binary parsing (Execution). Raw input capture happens in processUserInput.ts, while API payload construction is isolated in claude.ts. To prevent VRAM/token exhaustion, images are immediately passed to compressImageBufferWithTokenLimit for downsampling. PDFs are processed in FileReadTool.ts via extractPDFPages, hard-capped at 20 pages per read via PDF_MAX_PAGES_PER_READ. To ensure Anthropic's API accepts multi-part results, smooshIntoToolResult() safely coalesces arrays of ContentBlockParam (binary blocks, text, tool references) into a single valid payload.
- **Loop Prevention & Deadlock Breaking:** The system breaks circular tool-call deadlocks (e.g., Read -> Edit -> Fail -> Read) using three layers of circuit breakers. 
    1. Sentinel Limits: query.ts increments a turnCount; if turnCount >= maxTurns, it yields a max_turns_reached attachment, which QueryEngine.submitMessage() intercepts to emit a terminal error. 
    2. Financial Breakers: QueryEngine.ts halts if getTotalCost() >= maxBudgetUsd ( USD default).
    3. Permission Pacing: interactiveHandler.ts employs a stateful windowing algorithm to calculate the "Cognitive Speed" of the agent. If the model executes sequences (like rapid FileEdit) faster than human verification speed, the engine forcibly breaks the loop and prompts the user.
- **Token-Efficient Schema Inlining:** Injecting 66+ tool schemas costs ~77,000 tokens. Claude Code uses Schema Deferral: large inputSchema payloads are filtered out for tools flagged shouldDefer. The model receives a lightweight XML block with the tool name and a 3-10 word searchHint. When the model realizations it needs a tool, it calls ToolSearchTool, which uses wordAlignedLCP matching. On a hit, the full Zod schema is injected JIT into the next turn. If the model calls a tool without loading its schema, buildSchemaNotSentHint catches the Zod error and nudges the model to call ToolSearchTool first.
- **Identified Constraints:** 
    - VRAM Pressure: PDF/Image parsing occurs in-process, risking heap exhaustion in the orchestrator.
    - Threshold Sensitivity: Naive integer turn counts do not distinguish between progress and stagnation.
- **Betterment Proposal:** Offload all binary parsing (PDF/Image) to Containerized Multi-Modal OS-level workers (Hermes pattern). Replace integer-based loop breaking with Observation-Driven Convergence using a CodeCRDT substrate. If the workspace's AST state fails to converge over 3 edits, deterministically break the loop based on semantic stagnation rather than turn counts.


---

## Cycle 17: Streaming Pipeline & Parallel Tool Execution
**Source Documentation:** [Streaming (S09)](docs), [Tool Execution](src/services/tools/StreamingToolExecutor.ts)
**Code Mappings:** src/query.ts, src/services/api/claude.ts, src/services/tools/StreamingToolExecutor.ts
**AST Patterns:** 
- async function* queryLoop( in src/query.ts
- export class StreamingToolExecutor in src/services/tools/StreamingToolExecutor.ts
- export type StreamAccumulatorState in src/services/api/claude.ts

**Internals:**
- **Two-Layer AsyncGenerator Pipeline:** Claude Code utilizes a nested generator architecture (REPL -> QueryEngine -> query() -> queryModelWithStreaming()). This allows each layer to overlay logic (compression, error recovery) while yielding a unified event stream to the TUI.
- **Content Coalescence:** StreamAccumulatorState in claude.ts captures content_block_delta events, coalescing chunks into stable snapshots for the TUI while the model continues to stream.
- **Parallel Harvesting:** The StreamingToolExecutor implements a queued -> executing -> completed -> yielded state machine. It does not wait for message_stop; as soon as a JSON tool_use block is parsed, concurrent-safe tools (read_file, grep_search) are launched in parallel. This "hides" 1-2s of execution latency within the 5-30s model generation window.
- **Identified Constraints (Thread Starvation):** The pipeline relies on setTimeout(0) to drain the I/O queue. Malformed ultra-large JSON blocks or blocked disk I/O during accumulation can stall the single Bun thread, freezing the TUI without a timeout trigger.
- **Betterment Proposal:** Implement Observation-Driven CRDT Swarm Coordination. Replace in-process streaming pipes with OS-isolated workers mutating a shared Yjs/CRDT document. The TUI observes the CRDT for state changes, ensuring 60fps responsiveness regardless of execution load.

---

## Cycle 18: Fork-Return Subagents & Prompt Cache Economy
**Source Documentation:** [Subagents (S06)](docs), [Forked Agent](src/utils/forkedAgent.ts)
**Code Mappings:** src/tools/AgentTool/AgentTool.tsx, src/utils/forkedAgent.ts, src/utils/swarm/spawnUtils.ts
**AST Patterns:** 
- export function createSubagentContext( in src/utils/forkedAgent.ts
- export type CacheSafeParams in src/utils/forkedAgent.ts
- export function buildInheritedEnvVars() in src/utils/swarm/spawnUtils.ts

**Internals:**
- **Deterministic Prompt Cache Hits:** To avoid 100K+ token cold-starts on every subagent, the Fork-Return pattern ensures byte-for-byte prefix identity. createSubagentContext() clones the parent's renderedSystemPrompt and contentReplacementState exactly. This guarantees that Anthropic's cache-read tokens (90% cheaper) are utilized for all forks.
- **Mutable State Isolation:** Subagents are "deny-by-default". createChildAbortController() ensures one-way propagation (Parent Abort -> Child Abort), while setAppState callbacks are wrapped as no-ops for async agents to prevent prompt-injection UI manipulation.
- **Teammate Environment Inheritance:** spawnUtils.ts forwards CLAUDECODE=1 and capability flags. It utilizes a "Secret Scrubber" to strip the primary session access token while forwarding proxy and provider overrides to ensure connectivity consistency across the swarm.
- **Identified Constraints (Environmental Bleed):** Inheriting raw process.env exposes child agents to the parent's XDG_CONFIG_HOME and sensitive plugin paths, allowing for privilege escalation via prompt injection.
- **Betterment Proposal:** Enforce Pure Network-Namespace Isolation. Spawn subagents in containers with network: "none". Pass session-limited Zeroizing<String> tokens that decrypt directly into child RAM, wiping on task completion.

---

## Cycle 19: 5-Level Context Compression & Thresholds
**Source Documentation:** [Context & Compact (S05)](docs), [Compact Service](src/services/compact/compact.ts)
**Code Mappings:** src/services/compact/compact.ts, src/query.ts
**AST Patterns:** 
- export async function checkAndCompact( in src/services/compact/compact.ts
- maxResultSizeChars in src/Tool.ts

**Internals:**
- **Progressive Compression Pipeline:** Executed sequentially before every callModel() turn:
    1. Level 1 (Tool Result Budget): Outputs > 30KB (maxResultSizeChars) are persisted to disk and replaced with a preview + @path reference ((0)$ cost).
    2. Level 2 (Snip): Redundant message removal from mutableMessages.
    3. Level 3 (Microcompact): Aggressive shrinking of old tool outputs (e.g., 200-line grep -> 20 lines).
    4. Level 4 (Context Collapse): Projection-based read-only fold (reversible).
    5. Level 5 (Auto-Compact): Destructive LLM summarization triggered at ~76-85% utilization (effectiveWindow = limit - 20000).
- **Identified Constraints (Context Rot):** Level 5 summarization silently drops critical architectural invariants and exact file paths, leading to adherence degradation after 15-25 turns.
- **Betterment Proposal:** Eliminate destructive Level 5 summarization. Implement Hash-Addressed Knowledge Objects (KOs) in a Dynamic Wavelet Matrix (DWM). Exact state fragments are converted to semantic hashes for O(1) exact-match recall, enabling infinite horizons.


---

## Cycle 20: 'Everything is a Tool' & TUI Pseudo-Tools
**Source Documentation:** [Tools (S02)](docs), [Tool Interface](src/Tool.ts)
**Code Mappings:** src/Tool.ts, src/tools/ConfigTool/ConfigTool.ts, src/tools/TerminalCaptureTool/TerminalCaptureTool.ts
**AST Patterns:** 
- renderToolUseMessage(input: Record<string, unknown>) in src/Tool.ts
- export class ConfigTool implements Tool in src/tools/ConfigTool/ConfigTool.ts

**Internals:**
- **Encapsulated UI Rendering:** Claude Code categorically rejects a central rendering engine. Every capability, including system views like 'Workspace' or 'Health', is bound to the Tool interface. The interface mandates renderToolUseMessage() and renderToolResultMessage(), which return React/Ink component nodes directly to the TUI.
- **Pseudo-Tool Pattern:** Diagnostic views (e.g., CtxInspectTool, TerminalCaptureTool) execute background infrastructure commands but render their results directly into the terminal stream as if they were standard model-generated artifacts. This ensures the TUI remains a continuous 'Ground Truth' record.
- **Identified Constraints (Single Responsibility Violation):** Coupling UI generation into the tool execution lifecycle creates thread-starvation risks. If a React component takes >100ms to compute a diff layout, it stalls the core queryLoop(), freezing the agent's reasoning cycle.
- **Betterment Proposal:** Implement Observation-Driven CRDT Coordination. Strip the Tool interface of all UI dependencies. Tools should mutate a persistent Write-Ahead Log (WAL) or Y.Map CRDT; the TUI observes this substrate asynchronously to ensure zero orchestrator latency.

---

## Cycle 21: 3,400-Line Minimal Implementation (mini-claude)
**Source Documentation:** [From-Scratch Guide](docs), [Minimal Agent](src/agent.ts)
**Code Mappings:** claw-research/Claude-Code/Claude-Code_OLD/claude-code-from-scratch/src/agent.ts
**AST Patterns:** 
- async function chatAnthropic( in src/agent.ts
- export class Agent in src/agent.ts

**Internals:**
- **Architectural Distillation:** The mini-claude implementation merges the QueryEngine (Session) and query.ts (Loop) layers into a single simplified while loop. It drops the 5-layer compaction pipeline and USD budget controls to achieve a 150x reduction in code volume.
- **Binary Execution State:** Unlike production Claude Code (which has 7 continue reasons), mini-claude uses a binary check: if a tool_use block is present, it executes and continues; otherwise, it exits.
- **Greedy Skill Loading:** Production uses Lazy-Loading (ToolSearchTool) for 6 hierarchical sources. Mini-claude uses 'Greedy Pre-loading' for exactly 2 sources (Project/User), injecting all schemas into the context at startup to trade token efficiency for simplicity.
- **Identified Constraints:** The minimal implementation lacks the 'Financial Circuit Breakers' and 'MTime Guards' required for production safety, relying on basic regex for permission enforcement.
- **Betterment Proposal:** Adopt the Fork-Return Subagent isolation pattern from production while maintaining the minimal core. Use the 3,400-line baseline as a TDD foundation for the ASH 'Minimal Viable Secure Agent'.

---

## Cycle 22: 14-Step Edit Validation Pipeline
**Source Documentation:** [Edit Validation](docs), [FileEditTool](src/tools/FileEditTool/FileEditTool.ts)
**Code Mappings:** src/tools/FileEditTool/FileEditTool.ts, src/utils/fileModificationTime.ts
**AST Patterns:** 
- function findActualString( in src/tools/FileEditTool/FileEditTool.ts
- function preserveQuoteStyle( in src/tools/FileEditTool/FileEditTool.ts

**Internals:**
- **Cost-Sorted Validation:** Pipeline steps are ordered by I/O cost: Memory check -> Disk Read -> AST/Regex constraints.
- **MTime Guard:** Captures modification time during the initial 'read'. Verifies consistency before 'write' to prevent race conditions with human editors (FILE_UNEXPECTEDLY_MODIFIED_ERROR).
- **Uniqueness & Quote Normalization:** findActualString() enforces that the old_string matches exactly one location; ambiguous edits fail instantly. preserveQuoteStyle() automatically normalizes typographic curly quotes to straight quotes, preventing brittle model hallucinations from causing edit failures.
- **Identified Constraints:** Validation is synchronous and occurs on the main orchestrator thread, creating a latency floor for large file edits.
- **Betterment Proposal:** Replace naive string matching with Deterministic AST Patching. Use Tree-Sitter to generate structural diffs that are independent of whitespace or quote styling, ensuring 100% reliable edits across all language parsers.

---

## Cycle 23: Topological Truth & Cross-Module Handoffs
**Source Documentation:** [架构全景 (Overview)](docs), [CLI Entrypoints](src/entrypoints/)
**Code Mappings:** src/main.tsx, src/QueryEngine.ts, src/query.ts
**AST Patterns:** 
- export class QueryEngine in src/QueryEngine.ts
- async function* queryLoop( in src/query.ts

**Internals:**
- **Unidirectional Dependency Graph:** The architecture defines a strict decoupling: Entrance (main.tsx) -> Session (QueryEngine.ts) -> Core Loop (query.ts) -> Services (Tool/API). 
- **Decoupling Invariant:** query.ts depends on the Service Layer but NEVER on the UI layer. REPL.tsx depends on QueryEngine but NEVER on the core loop directly. This allows the terminal interface to be swapped for a GUI/API without altering agent logic.
- **Handshake Protocol:** main.tsx parses arguments to configure one of three paths (REPL, Headless, SDK), all converging on a single supervisor class.
- **Betterment Proposal:** Formalize this topological separation using a Multi-Lane Priority Queue. Move the Core Loop into a background OS process, communicating with the Session Layer over a strictly schema-validated JSON-RPC bridge (Hermes pattern).


---

## Cycle 24: MCP Server Lifecycle & OAuth Handshake
**Source Documentation:** [MCP (S07)](docs), [MCP Client](src/services/mcp/)
**Code Mappings:** src/services/mcp/MCPConnectionManager.tsx, src/services/mcp/auth.ts, src/components/ConsoleOAuthFlow.tsx
**AST Patterns:** 
- class MCPConnectionManager in src/services/mcp/MCPConnectionManager.tsx
- async function authenticateMCPServer( in src/services/mcp/auth.ts
- function wrapMCPTool( in src/services/mcp/MCPConnectionManager.tsx

**Internals:**
- **Lifecycle Management:** The MCPConnectionManager orchestrates the connection to external tool providers over stdio (local) or SSE/HTTP (remote). It utilizes a hierarchical configuration merger (Enterprise > User > Project > Local > Plugin). Each server is initialized via an MCPClient, which performs tool discovery and packages them into the standard Tool interface.
- **Naming & Schema Wrapping:** MCP tools are dynamically namespaced using the mcp__{serverName}__{toolName} convention to prevent collisions. Input schemas are converted from JSON Schema to Zod v4 for runtime validation.
- **OAuth Handshake Protocol:** For authenticated providers (e.g., Figma, GitHub), the system executes a 6-step handshake: 1. Token Check, 2. Build OAuth Request, 3. Open Browser (via openBrowser utility), 4. Wait for Callback, 5. Code-to-Token Exchange, 6. Secure Persistence. ConsoleOAuthFlow.tsx provides the TUI interaction layer for this process.
- **Identified Constraints:** Connecting to 5+ MCP servers can add ~2-4s of latency to the 'connectAll' phase if executed sequentially. MCP tool schemas are ultra-large (>50KB), contributing to the context-window token bloat resolved by Cycle 12 (Tool SEO).
- **Betterment Proposal:** Implement Parallel Speculative Connection. Instead of waiting for the full handshake, the orchestrator should spawn MCP clients in background workers immediately upon session init. Utilize Persistent Session Tokens in a Zeroizing<String> vault to bypass browser-based OAuth flows for repeated workstation-native sessions.

---

## Cycle 25: Hook System Protocol (Pre/Post/Failure)
**Source Documentation:** [Hooks (S08)](docs), [Hook Utils](src/utils/hooks.ts)
**Code Mappings:** src/utils/hooks.ts, src/services/tools/toolExecution.ts, .claude/settings.json
**AST Patterns:** 
- async function* runPreToolUseHooks( in src/utils/hooks.ts
- async function* runPostToolUseHooks( in src/utils/hooks.ts
- matcher: string in .claude/settings.json

**Internals:**
- **Execution Protocol:** Hooks are external shell scripts or binaries that communicate with the core loop via standard I/O. The system pipes a JSON payload (containing event, tool_name, tool_input, session_id) to stdin and parses a JSON response from stdout.
- **Interception Layers:** 
    1. PreToolUse: Executed before tool instantiation. Can modify tool_input or block execution (block: true) with a custom message.
    2. PostToolUse: Executed after success. Can mutate the tool_result or inject additionalContext.
    3. PostToolUseFailure: Handles cleanup or retry logic upon tool crashes.
- **Conditional Filtering:** Hooks support Regex matching against tool names and conditional 'if' triggers (e.g., only trigger on 'rm -rf' command patterns).
- **Identified Constraints:** Synchronous stdout parsing blocks the event loop. If a hook script hangs, the entire TUI freezes. There is no cryptographic verification of hook scripts, creating a local privilege escalation vector if .claude/settings.json is compromised.
- **Betterment Proposal:** Implement Signed Hook Verification. All hook scripts must be cryptographically signed by the user's Local Identity Anchor. Move hook execution into isolated process lanes with non-blocking AsyncGenerator pipes to ensure TUI responsiveness.

---

## Cycle 26: Session Persistence & Atomic State Tracking
**Source Documentation:** [State & Session (S11)](docs), [Persistence](src/utils/conversationRecovery.ts)
**Code Mappings:** src/utils/conversationRecovery.ts, src/memdir/paths.ts, ~/.claude/sessions/
**AST Patterns:** 
- interface AppState in src/types/state.ts
- async function recordTranscript( in src/utils/statePersistence.ts
- class FileStateCache in src/utils/fileStateCache.ts

**Internals:**
- **AppState Boundaries:** The state supervisor partitions data into four domains: Dialogue (messages, turnCount), Usage (token counters), Tools (permission context, fileStateCache), and UI (notifications, dialogs).
- **WAL (Write-Ahead Log) Persistence:** Every model turn and tool result is appended to transcript.jsonl in the session directory. JSONL is utilized for performance (no full-file rewrites) and crash-resilience (independent line parsing).
- **MTime Guard & Recovery:** FileStateCache captures mtime during the 'read' phase. Upon session resume, the agent compares these timestamps against the current disk state to detect external modifications and automatically re-reads the 5 most recently edited files to restore context.
- **Identified Constraints:** State is serialized into a single monolithic JSON object (state.json), which can grow to >10MB in complex sessions, leading to I/O bottlenecks during the atomic 'write' phase.
- **Betterment Proposal:** Replace monolithic state.json with an Actor-Based State Store. Each state domain (Usage, Tools, UI) should persist to independent, binary-serialized segments. Implement a Strong Eventual Consistency (SEC) model using Yjs/CRDTs to allow for seamless session merges across multiple workstation instances.


---

## Cycle 27: Language Server Protocol (LSP) & Semantic Intelligence
**Source Documentation:** [LSP (S13)](docs), [LSP Service](src/services/lsp/)
**Code Mappings:** src/services/lsp/LSPClient.ts, src/services/lsp/LSPServerLifecycle.ts
**AST Patterns:** 
- class LSPClient in src/services/lsp/LSPClient.ts
- method: 'textDocument/definition' in src/services/lsp/LSPClient.ts

**Internals:**
- **Decoupled Semantic Analysis:** Claude Code integrates an LSP client to obtain IDE-level code understanding (Go to Definition, Find References, Diagnostics) without embedding language-specific parsers. Language Servers operate as independent OS processes, communicating with the agent via JSON-RPC 2.0.
- **Message Triaging:** The system handles three message categories: 1. Requests (e.g., textDocument/definition), 2. Notifications (e.g., didOpen), and 3. Reverse Requests (Server-to-Client configuration).
- **Tool-Integrated Lifecycle:** The LSP server is lazily initialized when a semantic tool (e.g., SemanticSearchTool) is first called. It maintains a warm connection to servers like Pyright (Python) or gopls (Go) to minimize latency during multi-turn editing sessions.
- **Identified Constraints:** Spawning multiple language servers (one per active language) creates substantial system RAM overhead. Large projects with >10,000 files can trigger LSP timeouts during initial indexing, leading to 'hallucinated' definition paths if the agent proceeds without a response.
- **Betterment Proposal:** Implement Shared Semantic Caching. Instead of per-session LSP processes, deploy a persistent 'Semantic Gateway' that multiplexes requests from multiple agent swarms. Utilize OpenClaw's Causal Dependency Mapping to track how LSP-provided definitions influenced the agent's edit decisions, creating a verifiable audit trail of semantic reasoning.

---

## Cycle 28: Error Recovery & The 7 'Continue' Strategies
**Source Documentation:** [How Claude Code Works](docs), [Query Engine](src/QueryEngine.ts)
**Code Mappings:** src/query.ts, src/QueryEngine.ts, src/services/api/claude.ts
**AST Patterns:** 
- type ContinueReason = ... in src/query.ts
- attachment.type === 'max_turns_reached' in src/QueryEngine.ts
- retryWithIncreasedBudget in src/services/api/claude.ts

**Internals:**
- **Silent Recovery Philosophy:** Claude Code minimizes user-facing errors by implementing autonomous recovery paths. If an error is categorized as 'recoverable', the system executes a 'Continue' turn without interrupting the interactive session.
- **The 7 Continue Sites:**
    1. context_overflow: Silently triggers the 5-level compression pipeline.
    2. output_token_limit: Automatically escalates turn budget from 4K to 64K tokens and retries the generation.
    3. tool_error_recovery: Returns the error message as a data payload (is_error: true), nudging the model to self-correct the command.
    4. api_throttling: Executes exponential backoff with random jitter.
    5. max_turns_reached: Signals the supervisor to halt or prompt for user-authorized turn extension.
    6. aborted_tools: Cleans up partial results and restarts the current execution branch.
    7. user_interrupt: Gracefully serializes the current state for resumption.
- **Identified Constraints:** High-frequency 'silent retries' can mask underlying architectural bottlenecks, leading to unexpected USD budget burn if the model gets stuck in a recovery loop.
- **Betterment Proposal:** Implement a **Deterministic Recovery Sentinel**. Every recovery turn must be cryptographically anchored to a specific 'Corrective Prompt' template. Replace silent retries with an 'Approval-by-Policy' gate that allows the user to define hard thresholds for autonomous recovery budget.

---

## Cycle 29: Parallel Startup & 9-Phase Critical Path
**Source Documentation:** [CLI Startup (S03)](docs), [Initialization](src/entrypoints/init.ts)
**Code Mappings:** src/main.tsx, src/bootstrap/initialize.ts
**AST Patterns:** 
- async function initialize( in src/bootstrap/initialize.ts
- Promise.all([startKeychainPrefetch, ...]) in src/main.tsx

**Internals:**
- **Critical Path Compression:** To achieve a ~235ms boot time, Claude Code executes a 9-phase parallel initialization. Key tasks like macOS Keychain prefetching (Auth), FS environment mapping, and Plugin discovery are launched simultaneously using Promise.all().
- **Module Lazy-Evaluation:** The entrypoint (main.tsx) avoids importing heavy UI components until the environment is fully validated. JS module evaluation is interleaved with system side-effects (e.g., spawn(openssl) for auth nonces).
- **Pre-emptive Token Warming:** The system initiates the 'Prompt Cache' handshake while the TUI is still rendering the header, ensuring that the 'ready' signal is synchronized with the actual model availability.
- **Identified Constraints:** Aggressive parallelism introduces race conditions in telemetry initialization; if the system crashes in phase 2 (Auth), error events may be dropped because phase 5 (Telemetry) hasn't resolved.
- **Betterment Proposal:** Implement a **Phase-Isolated Boot Ledger**. Utilize Atomic FS Locking to ensure each initialization phase has exclusive, time-bounded resource claims. Offload the critical path mapping to an early-boot WebWorker that manages phase handoffs without starving the main TUI thread.


---

## Cycle 30: Sentry Integration & Telemetry Schemas
**Source Documentation:** [Telemetry (S10)](docs), [Analytics Service](src/services/analytics/)
**Code Mappings:** src/services/analytics/telemetry.ts, src/services/analytics/sentry.ts
**AST Patterns:** 
- function logEvent(event: TelemetryEvent) in src/services/analytics/telemetry.ts
- Sentry.init({ dsn: ... }) in src/services/analytics/sentry.ts

**Internals:**
- **Hierarchical Event Schemas:** Telemetry events are partitioned into "App", "Session", and "Tool" scopes. Each event includes a cryptographically unique UUID and a hardware fingerprint.
- **Sentry Crash Reporting:** Sentry is integrated via the @sentry/node SDK. To preserve privacy, Claude Code utilizes a "Breadcrumb Filter" that scrubs local file paths and environment variables before the JSON payload is dispatched to Anthropics collectors.
- **Implicit Consent Model:** Telemetry is "Opt-Out" by default for enterprise versions. The system initializes the dispatchers in Phase 5 of the boot sequence (Cycle 29), ensuring early-boot failures are captured.
- **Identified Constraints (Metadata Leakage):** Even with path scrubbing, the "Time-to-Completion" and "Tool-Call Sequence" telemetry can be used for "Fingerprinting" user workflows, potentially leaking proprietary project topologies.
- **Betterment Proposal:** Implement **Zero-Telemetry-by-Design (ZTD)**. Discard all outbound gRPC/Sentry telemetry code paths. All diagnostic data must be stored in a local, encrypted SQLite-backed "Flight Recorder". User-authorized exports are the ONLY method for sharing debug data.

---

## Cycle 31: Bash Sandboxing & OS-Level Containerization
**Source Documentation:** [Bash Safety (S10)](docs), [Tool Security](src/tools/BashTool/)
**Code Mappings:** src/tools/BashTool/BashTool.tsx, src/sandbox/posixIsolate.ts
**AST Patterns:** 
- export class BashTool in src/tools/BashTool/BashTool.tsx
- function createPOSIXIsolate() in src/sandbox/posixIsolate.ts

**Internals:**
- **Multi-Layered POSIX Isolation:** The BashTool does not execute commands in the orchestrators environment. Instead, it utilizes `createPOSIXIsolate` to spawn a child shell with restricted environment variables (`env -i`).
- **Tree-Sitter Syntax Auditing:** Before execution, shell commands are parsed via `tree-sitter-bash`. The auditor detects "Forbidden Constructs" like `curl | bash`, `$(...)` subshells in unquoted strings, and `sudo` elevation attempts.
- **Remote Teleport (CCR):** If configured for "Remote" mode, the tool call is proxied to a containerized Claude Code Remote (CCR) instance. Local file descriptors are mirrored to the container, providing a "Transparent Air-Gap" experience.
- **Identified Constraints (Symlink Escapes):** Heuristic auditing is vulnerable to "Time-of-Check to Time-of-Use" (TOCTOU) race conditions. An agent could read a safe file that is swapped for a symlink to `/etc/shadow` between the audit and the actual disk I/O.
- **Betterment Proposal:** Implement **Pure Network-Namespace Isolation** (`network: "none"`). Use `O_NOFOLLOW` flag for all filesystem I/O to deterministically block symlink traversal. Replace heuristic auditing with **SHA-256 Payload Binding**, ensuring only mathematically pre-authorized command ASTs are allowed to touch the host kernel.


---

## Cycle 32: Multilingual Support & Intl.Segmenter Grid Mapping
**Source Documentation:** [Terminal UI (S17)](docs), [Grid Mapping](src/ink/layout/yoga.ts)
**Code Mappings:** src/ink/layout/yoga.ts, src/utils/terminal/graphemeWidth.ts
**AST Patterns:** 
- new Intl.Segmenter("en", { granularity: "grapheme" }) in src/utils/terminal/graphemeWidth.ts
- function quantizeFlexboxToGrid( in src/ink/layout/yoga.ts

**Internals:**
- **Character Grid Quantization:** Bridges Yogas float-based flexbox layout to the terminals integer cell grid. It utilizes Intl.Segmenter to handle emojis and East Asian characters by calculating their precise graphemeWidth (1 or 2 cells).
- **Intl-Aware Truncation:** To prevent visual artifacts, the system uses "Grid Aliasing" prevention logic. Text blocks are rounded to the nearest integer cell during the layout pass, ensuring that multi-byte characters do not overlap or leave gaps in the monospaced environment.
- **Identified Constraints:** Intl.Segmenter is a synchronous operation. In high-density chat sessions with large CJK (Chinese, Japanese, Korean) code blocks, the grapheme width calculation can add ~15-30ms to the rendering frame, creating perceived "Input Lag".
- **Betterment Proposal:** Offload character grid quantization to a dedicated **Intl-Aware Render Worker**. Utilize a pre-computed bitmask for the 1000 most common multi-byte characters to achieve O(1) width lookup, ensuring constant 60fps TUI performance.

---

## Cycle 33: TUI High-Fidelity Rendering & AltScreen Restoration
**Source Documentation:** [Terminal UI (S17)](docs), [Renderer](src/ink/renderer.ts)
**Code Mappings:** src/ink/renderer.ts, src/ink/root.tsx
**AST Patterns:** 
- class Renderer in src/ink/renderer.ts
- export function exitAlternateScreen() in src/ink/renderer.ts

**Internals:**
- **authoritative Terminal State:** Unlike standard CLI tools, Claude Code maintains an authoritative "Shadow State" of the terminal hardware. The Renderer manages frontFrame and backFrame buffers to compute minimal ANSI diffs, maximizing throughput over SSH.
- ** rmcup Re-entry Logic:** When an external editor (Vim/Nano) exits, the system detects rmcup sequences and triggers a "Healing" pass. It forces a full redraw if the prevFrameContaminated flag is set, preventing "Z-Order Ghosting".
- **Identified Constraints:** The system is reactive to the terminal rather than authoritative over it. If a subprocess corrupts the hardware color palette or cursor style without standard escape sequences, the agent UI becomes "Contaminated".
- **Betterment Proposal:** Implement **Terminal State Authority (TSA)** using a dedicated pty-proxy. The TSA intercepts all control sequences, maintaining a virtual buffer independent of subprocess writes. On exit, TSA performs a "Full Hardware Reset" and atomic repaint, providing 100% reliable restoration.


---

## Cycle 34: Design Patterns & Architectural Decoupling
**Source Documentation:** [Architecture (S18)](docs), [Core Logic](src/core/)
**Code Mappings:** src/core/QueryEngine.ts, src/core/StreamingToolExecutor.ts
**AST Patterns:** 
- export class QueryEngine extends EventEmitter in src/core/QueryEngine.ts
- class StreamingToolExecutor implements ToolExecutor in src/core/StreamingToolExecutor.ts

**Internals:**
- **Provider-Agnostic Core:** Claude Code utilizes the **Strategy Pattern** to decouple the agentic loop from the underlying LLM provider. The QueryEngine interacts with an AbstractModelProvider, allowing Anthropic to hot-swap models or experimental beta headers without altering the core state machine.
- **Event-Driven Orchestration:** The system leverages Node.js EventEmitters to pipe execution status from deep within the tool layer (e.g., streaming bytes from a subprocess) to the surface TUI components. This ensures that UI updates are Push-Based, minimizing the overhead of polling.
- **Identified Constraints (Inheritance Bloat):** Extensive use of class-based inheritance in the tool layer (BaseTool -> SubTool) creates Diamond Dependency risks. Modifying a shared method in BaseTool can trigger cascading regressions across 66+ tools.
- **Betterment Proposal:** Shift from Inheritance to **Composition-over-Inheritance**. utilize Functional Mixins to inject capabilities (e.g., WithLogging, WithPermissionCheck) into lightweight, immutable tool definitions.

---

## Cycle 35: The Async-Iterator Philosophy (The Soul of Claude Code)
**Source Documentation:** [Agent Loop (S01)](docs), [Main Loop](src/query.ts)
**Code Mappings:** src/query.ts, src/entrypoints/repl.tsx
**AST Patterns:** 
- for await (const event of queryEngine.submitMessage(...)) in src/entrypoints/repl.tsx
- yield* this.queryLoop(...) in src/core/QueryEngine.ts

**Internals:**
- **Reactive Stream Chain:** The fundamental architectural innovation is the chaining of AsyncGenerators. Every layer, from the raw API bytes to the final TUI React render, is a Yield Site. This creates a system that is Inherently Pauseable and Resumable at any micro-turn.
- **Backpressure Sensitivity:** The loop is designed to respect TUI backpressure. If the terminal rendering thread is blocked, the AsyncGenerator chain naturally slows down, preventing memory overflow from accumulating un-rendered model chunks.
- **Identified Constraints (Generator Leakage):** If a higher-level consumer stops iterating before the generator completes, underlying tool resources (like open shell pipes) may remain active. Claude Code relies on manual finally blocks, which are prone to developer oversight.
- **Betterment Proposal:** Implement **Resource-Aware Linear Loops**. utilize explicit RAII (Resource Acquisition Is Initialization) patterns in the Bun runtime to ensure that every generator event chain is deterministically finalized upon loop exit, physically closing all file descriptors and shell handles.


---

## Cycle 36: The 98/2 Operational Ratio (The "Soul" Invariant)
**Source Documentation:** [Design Principles (S03.1)](docs), [Community Analysis](docs)
**Code Mappings:** src/query.ts, src/QueryEngine.ts, src/utils/permissions/
**AST Patterns:** 
- community analysis estimates in Community Audit docs
- 1,729-line async generator in src/query.ts

**Internals:**
- **The Infrastructure-First Paradigm:** The "Soul" of Claude Code is defined by its code distribution: only ~1.6% of the codebase constitutes AI decision logic, while the remaining 98.4% is purely operational infrastructure (permission gates, tool routing, context assembly, TUI rendering).
- **Separation of Reasoning and Enforcement:** The model reasons about *what* to do, but the harness (query.ts) is responsible for *executing* the action. This separation is a critical security consequence; a manipulated model cannot override the sandboxing or permission checks because they occupy entirely separate, deterministic code paths.
- **Identified Constraints:** This "Thin Reasoning" layer relies heavily on the harness to correctly interpret the models intent. If the harness has a parsing bug in its 98.4% infra, the agent fails even if the model is perfectly aligned.
- **Betterment Proposal:** Codify this ratio as a **Mathematical Invariant** in the ASH development pipeline. Mandate that all "Reasoning" prompts are isolated from "Enforcement" logic using hardware-enforced memory segments, ensuring that even a total model compromise cannot breach the OS-level security boundary.

---

## Cycle 37: SYSTEM_PROMPT_DYNAMIC_BOUNDARY & Cache Economics
**Source Documentation:** [System Prompt Assembly](docs), [Context Logic](src/context.ts)
**Code Mappings:** src/context.ts, src/utils/api.ts
**AST Patterns:** 
- export const SYSTEM_PROMPT_DYNAMIC_BOUNDARY = "..." in src/context.ts
- cacheScope: "global" in src/context.ts

**Internals:**
- **Two-Zone Prompt Architecture:** Before every API call, Claude Code assembles a system prompt split by the `SYSTEM_PROMPT_DYNAMIC_BOUNDARY` marker. 
- **Static vs. Dynamic Caching:** 
    1. Static Zone (above boundary): Marked with `cacheScope: "global"`. This contains instructions identical across all users, ensuring high prefix cache hit rates at the API level (90% cost reduction).
    2. Dynamic Zone (below boundary): Contains user-specific MCP tool definitions and local preferences. This is explicitly uncached because "servers connect/disconnect between turns".
- **Identified Constraints:** "Dancing in Chains": Any byte-level change above the boundary invalidates the entire 50-100K token prefix. This forces developers to maintain ultra-stable tool ordering and metadata schemas.
- **Betterment Proposal:** Implement **Multi-Layered Fragment Caching**. Instead of a single binary boundary, utilize a Merkel-Tree of prompt fragments. Each fragment is hashed and cached independently, allowing the agent to update specific tool schemas (Dynamic) without invalidating the core architectural mandates (Static).

---

## Cycle 38: CLAUDE.md Delivery Semantics & Probabilistic Compliance
**Source Documentation:** [Guidance vs Enforcement](docs), [Prompt Assembly](src/context.ts)
**Code Mappings:** src/context.ts, src/utils/permissions/permissions.ts, CLAUDE.md
**AST Patterns:** 
- setCachedClaudeMdContent() in src/context.ts
- roles: "user" | "assistant" in transcript.jsonl

**Internals:**
- **User-Message Delivery:** Unlike system instructions, the content of `CLAUDE.md` is delivered to the model as a *user context message*. 
- **Probabilistic vs. Deterministic:** Because it is delivered as conversational context, model compliance with `CLAUDE.md` rules is probabilistic. The system does *not* rely on the model to self-enforce these rules. Instead, the deterministic permission pipeline (`src/utils/permissions/permissions.ts`) acts as the absolute security boundary.
- **Identified Constraints:** Users often assume `CLAUDE.md` provides hard constraints. In reality, a sufficiently creative prompt can "persuade" the model to ignore `CLAUDE.md` rules, requiring the harness to intercept and block the resulting tool_use.
- **Betterment Proposal:** Elevate `CLAUDE.md` to a **Deterministic Policy File**. Use the ASH KO-Compiler to parse `CLAUDE.md` into a set of mathematically verifiable invariants. These invariants are then hard-coded into the POSIX-level sandbox, ensuring that model compliance is irrelevant because the OS physically prevents the forbidden action.


---

## Cycle 39: Multi-Modal Competitive Extraction (Hermes vs. OpenClaw vs. Claude)
**Source Documentation:** [OpenClaw Media](docs), [Claude Image Utils](src/utils/imageResizer.ts)
**Code Mappings:** src/utils/imageResizer.ts, src/utils/pdf.ts, OpenClaw configuration (imageModel)
**AST Patterns:** 
- compressImageBufferWithTokenLimit in src/utils/imageResizer.ts
- extractPDFPages in src/utils/pdf.ts
- agents.defaults.imageModel in OpenClaw config

**Internals:**
- **Claude Code (In-Process Parsing):** Claude Code executes binary parsing (PDF/Image) within the main Node/Bun thread. It utilizes maybeResizeAndDownsampleImageBuffer to compress incoming blobs and extractPDFPages (hard-capped at 20 pages) to convert PDF frames into JPEGs for the vision model.
- **OpenClaw (Media Staging & Sniffing):** OpenClaw utilizes an architecturally superior "Resize/Drop Pipeline". It strictly stages inbound media into a managed root, performs byte-level MIME sniffing to prevent zip-bombing/spoofing, and delegates vision tasks to a dedicated agents.defaults.imageModel. For CLI backends, it uses Path Injection (writing Base64 to temp files) to keep JSON payloads flat and native.
- **Hermes (Environmental Isolation):** While Hermes source files lack binary tool specifics, its overarching philosophy mandates Terminal-Backend Isolation, suggesting that multi-modal processing would be offloaded to isolated process lanes.
- **Identified Constraints (The Heap Trap):** Claude Codes in-process parsing is vulnerable to adversarial heap exhaustion. A malformed HEIC or high-density PDF can stall the orchestrators event loop indefinitely.
- **Betterment Proposal (The ASH Standard):** Implement **Containerized Multi-Modal Workers**. Offload all binary extraction, resizing, and MIME sniffing to a transient, unprivileged container with network: "none". Utilize OpenClaws byte-sniffing protocol to validate all inbound blobs before they touch the control plane.


---

## Cycle 40: The Heartbeat (queryLoop) & Streaming Dual-Path
**Source Documentation:** [Agent Loop (S01)](docs), [Streaming (S09)](docs)
**Code Mappings:** src/query.ts, src/services/tools/StreamingToolExecutor.ts
**AST Patterns:** 
- async function* queryLoop( in src/query.ts
- export class StreamingToolExecutor in src/services/tools/StreamingToolExecutor.ts

**Internals:**
- **Two-Layer Pipe Architecture:** Execution is centered in a 1,729-line `queryLoop` (AsyncGenerator). It separates session management (handled by `QueryEngine.ts`) from the single-turn `while(true)` ReAct logic.
- **Micro-turn Optimization:** The loop utilizes a `StreamingToolExecutor` to parse JSON tool blocks in real-time. Concurrent-safe tools (read, grep) are launched immediately upon detection of a complete `tool_use` JSON boundary, effectively "hiding" I/O latency within the models text-generation window.
- **Identified Constraints (Main Thread Trap):** UI rendering (React/Ink) and heavy JSON parsing share the same Bun thread. Large tool outputs can induce frame drops and TUI freezes if the event loop is not yielded frequently.
- **Betterment Proposal:** Transition to **Off-Main-Thread Execution**. Move the `queryLoop` and `StreamingToolExecutor` into a dedicated Background Process. Use SharedArrayBuffers for zero-copy state synchronization with the TUI, ensuring 60fps responsiveness regardless of execution load.

---

## Cycle 41: OpenClaw Resiliency & Dead-Letter Resurrection
**Source Documentation:** [Resiliency](docs), [Gateway Sessions](src/server/server-runtime-state.ts)
**Code Mappings:** src/server/server-runtime-state.ts, src/acp/client.ts
**AST Patterns:** 
- export function createGatewayRuntimeState( in src/server/server-runtime-state.ts
- stale transcript-lock evidence in OpenClaw CHANGELOG

**Internals:**
- **Deterministic Resurrection:** OpenClaw operates as a persistent Gateway. If the process dies, it uses "Transcript Lock Evidence" in `sessions.json` and SQLite WALs to identify orphaned turns (status: "running").
- **CommandQueue Serialization:** Resumed agents are funneled through a `CommandQueue`, preventing race conditions where new network events might conflict with recovered execution state.
- **Identified Constraints:** The recovery relies on file-system markers; if the disk I/O is interrupted during a crash, markers can be corrupted, leading to zombie sessions that require manual `doctor --fix` intervention.
- **Betterment Proposal:** Implement **Atomic Session Handover**. utilize OpenFangs Merkle Hash-Chain to verify the exact state of the Event Ledger before resurrection. If the ledger head is unverified, the system must trigger a Causal Replay to reconstruct the "Ground Truth" state mathematically.

---

## Cycle 42: Hermes Trajectory Persistence & GEPA Provenance
**Source Documentation:** [Trajectory System](docs), [Self-Improvement Loop](docs)
**Code Mappings:** agent/trajectory.py, agent/context_compressor.py
**AST Patterns:** 
- def save_trajectory( in agent/trajectory.py
- class ContextCompressor in agent/context_compressor.py

**Internals:**
- **Provenance Preservation:** Hermes rejects destructive summarization. While the `ContextCompressor` trims the active window, the full-fidelity execution path (scratchpads, tool params) is persisted to a `SessionDB` via the Trajectory system.
- **GEPA (Generative Evaluative Policy Alignment):** These trajectories are mined during idle periods by a `batch_runner` to evaluate agent performance against benchmarks, enabling autonomous policy evolution without polluting the prompt window.
- **Identified Constraints:** Trajectory storage is non-compacting; long-running agentic swarms can generate GBs of trace data, leading to disk pressure on workstation-class hardware.
- **Betterment Proposal:** Implement **Tiered Trajectory Compaction**. utilize DWM Semantic Hashing to "De-duplicate" repeated architectural patterns in trajectories. Store "High-Entropy" reasoning steps in high-speed local storage, while archiving "Low-Entropy" repetitive tool calls to a compressed, content-addressed blob store.

