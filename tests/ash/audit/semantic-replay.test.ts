import { describe, it, expect, beforeEach } from 'bun:test';
import { ExecutionProof, type ExecutionRecord } from '../../../src/ash-core/audit/execution-proof';

describe('Provable Execution — Signed Semantic Replay (Stage 6.2)', () => {
  let proof: ExecutionProof;

  beforeEach(() => {
    proof = new ExecutionProof();
  });

  /**
   * Assertion 1: Execution record is deterministically signed
   * Same execution steps produce the same signature every time.
   */
  it('signs execution records deterministically', () => {
    const record: ExecutionRecord = {
      execution_id: 'exec-001',
      steps: [
        { step_id: 0, action: 'fetch_models', args: { model: 'qwen2.5-coder:7b' }, timestamp: 1000 },
        { step_id: 1, action: 'authorize_subagent', args: { role: 'OPERATOR' }, timestamp: 2000 },
        { step_id: 2, action: 'generate_payload', args: { prompt: 'exploit generator' }, timestamp: 3000 },
      ],
      timestamp: 1000,
      final_state: { status: 'completed', output: 'payload_hash_abc123' },
    };

    // Sign the same record twice
    const sig1 = proof.sign(record);
    const sig2 = proof.sign(record);

    // Signatures must be identical (deterministic HMAC)
    expect(sig1).toBe(sig2);
    expect(sig1).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hex
  });

  /**
   * Assertion 2: Signature verifies with matching record
   * A signed record passes verification when record is unchanged.
   */
  it('signature verifies correctly when record matches', () => {
    const record: ExecutionRecord = {
      execution_id: 'exec-002',
      steps: [
        { step_id: 0, action: 'initialize', args: {}, timestamp: 5000 },
        { step_id: 1, action: 'compute', args: { mode: 'inference' }, timestamp: 6000 },
      ],
      timestamp: 5000,
      final_state: { status: 'success', gpu_utilization: 0.72 },
    };

    const signature = proof.sign(record);
    const isValid = proof.verify(record, signature);

    expect(isValid).toBe(true);
  });

  /**
   * Assertion 3: Signature fails if record is tampered
   * Modifying any field invalidates the signature immediately.
   */
  it('signature fails when record is tampered', () => {
    const record: ExecutionRecord = {
      execution_id: 'exec-003',
      steps: [
        { step_id: 0, action: 'secure_operation', args: { sensitive: true }, timestamp: 8000 },
      ],
      timestamp: 8000,
      final_state: { status: 'approved', approval_hash: 'sig_xyz789' },
    };

    const signature = proof.sign(record);

    // Tamper: modify the final_state
    record.final_state = { status: 'rejected', reason: 'HACKED' };

    // Verification must fail
    const isValid = proof.verify(record, signature);
    expect(isValid).toBe(false);
  });

  /**
   * Assertion 4: Replay from checkpoint deterministically reproduces state
   * A serialized execution record can be replayed to reconstruct the exact state.
   */
  it('replay from checkpoint deterministically reproduces state', () => {
    const record: ExecutionRecord = {
      execution_id: 'exec-004',
      steps: [
        { step_id: 0, action: 'load_context', args: { context_id: 'ctx-a' }, timestamp: 10000 },
        { step_id: 1, action: 'execute_tool', args: { tool: 'shell', cmd: 'ls /sandbox' }, timestamp: 11000 },
        { step_id: 2, action: 'record_result', args: { exit_code: 0 }, timestamp: 12000 },
      ],
      timestamp: 10000,
      final_state: { status: 'done', result: 'execution_successful', crashes: 0 },
    };

    // Replay the record to reconstruct state
    const replayedState1 = proof.replay(record);
    const replayedState2 = proof.replay(record);

    // Both replays must produce identical final state
    expect(replayedState1).toEqual(replayedState2);
    expect(replayedState1).toEqual(record.final_state);
  });
});
