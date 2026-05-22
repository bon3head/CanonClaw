# 1. Implicit Trust Vectors  
- **BashParser ← Gateway (AttestedCapability)** (Module 26 2B diagram): the Gateway issues an `AttestedCapability(argv, transaction_id, cap_sig)`, and the Bash Parser verifies the Ed25519 `cap_sig` before execve.  *Trust mechanism:* signature on `argv+transaction_id` using `loom_sk` (verified by `loom_pk`). — **CRYPTOGRAPHICALLY VERIFIED** (Ed25519 verify).  
- **Gateway ← BashParser (Result Hash)** (Module 26 2B diagram): after execution, Bash Parser returns `(exit_code, hash)`. The Gateway verifies `result.hash == SHA-256(stdout)`.  *Trust mechanism:* SHA-256 digest. — **CRYPTOGRAPHICALLY VERIFIED**.  
- **Orchestrator ← Subagent (CRDT update)** (Module 19 discussion): subagents locally write to the shared Y.js CRDT event ledger, and the orchestrator passively merges updates. *Trust mechanism:* no signature or encryption is applied to CRDT messages (writes are merged by position/order). — **IMPLICITLY TRUSTED**.  
- **Coordinator ← WAL** (Module 16 TAOR loop): when a KO is compiled, the orchestrator does `await WAL.append(ko)` but does not obtain a signed or cryptographic receipt. *Trust mechanism:* implicit assumption that the local append succeeds. — **IMPLICITLY TRUSTED**.  

# 2. Logical Leaps  

- **Claim:** “A malicious workspace file cannot forge an A-JWT signed by `loom_sk`…” (Module 14, *“It cannot forge an `A-JWT` signed by loom_sk…”*).  
  **Weakest assumption:** that the private key `loom_sk` remains completely secure and never leaks (e.g. not exposed via a misconfigured `.env` or side channel). In other words, this assumes **loom_sk** is stored in a protected enclave and not reachable by malicious code. If that fails, an attacker *can* forge tokens.  
  **Risk:** HIGH (if the key is compromised, this guarantee breaks catastrophically).  

- **Claim:** “`argv[]` arrays: shell metacharacters … are literal strings, not executed.” (Module 23, *“shell metacharacters (`$(…)`, heredoc, `&&`) are literal strings, not executed”*).  
  **Weakest assumption:** that the invoked tool binary itself never invokes a shell interpreter (`/bin/sh -c`). This relies on **every tool** treating its arguments literally. If a tool (or its libraries) calls out to a shell or executes user-supplied strings, injected metacharacters could execute.  
  **Risk:** HIGH (many binaries might inadvertently invoke a shell for e.g. scripting; thus the assumption may not hold).  

- **Claim:** “Even if prompt injection achieves arbitrary code execution, the kernel denies the syscalls” (Module 17 paraphrased).  
  **Weakest assumption:** that the Landlock sandbox policy is absolutely restrictive on *all* malicious actions and file paths. If the policy inadvertently allows access to a sensitive path or syscall, an injected payload could still succeed. In other words, it assumes **complete correctness of the Landlock policy** for every possible attack vector.  
  **Risk:** HIGH (if the policy is too coarse or misconfigured, “denying all syscalls” is not guaranteed).  

- **Claim:** “CRDT guarantees convergence” (Module 8, *“All replicas converge to the same state, regardless of message delivery order, without coordination overhead.”*).  
  **Weakest assumption:** that convergence alone is sufficient, ignoring resource constraints. In practice this assumes tombstone growth is irrelevant and that global garbage collection isn’t needed. However, as Gemini noted, tombstones accumulate unboundedly, forcing eventual garbage-collection or consensus. This reintroduces coordination (violating the 98.4% deterministic “Harness Ratio” in Module 7B). Essentially it assumes **unlimited memory or perfect GC without overhead**.  
  **Risk:** HIGH (in a 72h continuous swarm, tombstone accumulation can exhaust 512 MB; needing GC would add consensus overhead and break the harness ratio invariant).  

# 3. TAOR Loop Execution Gaps (Module 16)  

Analyze the `tAORLoop` pseudocode:  

```typescript
  if (!Gateway.validate(jwt, action.tool_id)) {
    yield { type: 'AUTHORIZATION_DENIED', action };
    continue;
  }
  const cap = Gateway.issueCapability(jwt, action);
  const result = await BashParser.execute(cap);
  const ko = await KOCompiler.compile(...);
  await WAL.append(ko);
  context = await compact(context.withKO(ko));
  yield { type: 'ACTION_COMPLETE', ko_id: ko.ko_id };
```

- **Gateway.validate() → DENIED:** The loop yields an `AUTHORIZATION_DENIED` event and then `continue`s. In this branch, **no KO is compiled or appended to the WAL** (the code immediately skips to the next iteration).  

- **BashParser.execute() timeout/crash:** There is no `try/catch` around `BashParser.execute(cap)`. If `execute` times out or throws, the async function will reject and the loop will break out (no subsequent `KOCompiler.compile` or `WAL.append`). In practice, an execution failure means **no KO is written** unless higher-level code catches and handles it.  

- **compact() assertion error (token count > 16,384):** If `compact(context.withKO(ko))` throws (e.g. hits the assertion for token overflow), there is again no catch. The loop will exit with an exception, and future iterations cannot run. The orchestrator’s state cannot recover or proceed, and no new KOs will be appended thereafter.  

- **LLM yields a no-op/empty action:** If the LLM returns an action with no `tool_id` or an empty instruction, the code still calls `Gateway.validate(jwt, undefined)`. Likely `validate` will fail (treating it as unauthorized), so this falls into the first case above: the loop yields a denial and continues. In effect, **no KO is compiled or WAL’d** for a no-op action.  

In summary, several branches in Module 16 can terminate a cycle without writing a KO: specifically, validation denial, execution errors, and improper compacting. Each of these paths bypasses `WAL.append()`, so no new Knowledge Object is logged in those cases.  

