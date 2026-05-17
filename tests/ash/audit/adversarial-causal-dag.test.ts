import { describe, it, expect, beforeEach } from 'bun:test';
import { CausalDAG, type DagNode, type SignedDecision } from '../../../src/ash-core/audit/causal-dag';

describe('ADVERSARIAL: Causal DAG Edge Cases & Security', () => {
  let dag: CausalDAG;

  beforeEach(() => {
    dag = new CausalDAG();
  });

  // ATTACK 1: Circular dependency injection
  it('ATTACK: Circular dependency — child references itself as parent', () => {
    const decision: SignedDecision = {
      decision_id: 'dec-circular',
      agent_id: 'attacker',
      action: 'tamper',
      target: '/etc/passwd',
      timestamp: 1000,
      parent_decision_id: 'dec-circular', // Self-reference
      signature: 'sig_attack_001',
    };

    expect(() => dag.addDecision(decision)).toThrow('Parent decision');
  });

  // ATTACK 2: Missing parent node
  it('ATTACK: Missing parent — child references non-existent parent', () => {
    const orphan: SignedDecision = {
      decision_id: 'dec-orphan',
      agent_id: 'intruder',
      action: 'escalate',
      target: '/root/.ssh',
      timestamp: 5000,
      parent_decision_id: 'dec-ghost', // Non-existent
      signature: 'sig_orphan_001',
    };

    expect(() => dag.addDecision(orphan)).toThrow('Parent decision');
  });

  // ATTACK 3: Timestamp violations
  it('ATTACK: Causal violation — child timestamp equals parent', () => {
    const parent: SignedDecision = {
      decision_id: 'dec-parent',
      agent_id: 'agent-a',
      action: 'init',
      target: '/tmp',
      timestamp: 1000,
      parent_decision_id: null,
      signature: 'sig_parent',
    };

    const child: SignedDecision = {
      decision_id: 'dec-child',
      agent_id: 'agent-b',
      action: 'exec',
      target: '/tmp/x',
      timestamp: 1000, // SAME timestamp - violates causal ordering
      parent_decision_id: 'dec-parent',
      signature: 'sig_child',
    };

    dag.addDecision(parent);
    expect(() => dag.addDecision(child)).toThrow('timestamp');
  });

  // ATTACK 4: Timestamp violation (before parent)
  it('ATTACK: Timestamp inversion — child before parent', () => {
    const parent: SignedDecision = {
      decision_id: 'dec-parent-2',
      agent_id: 'agent-a',
      action: 'init',
      target: '/tmp',
      timestamp: 5000,
      parent_decision_id: null,
      signature: 'sig_parent_2',
    };

    const child: SignedDecision = {
      decision_id: 'dec-child-2',
      agent_id: 'agent-b',
      action: 'exec',
      target: '/tmp/x',
      timestamp: 4999, // BEFORE parent - clear violation
      parent_decision_id: 'dec-parent-2',
      signature: 'sig_child_2',
    };

    dag.addDecision(parent);
    expect(() => dag.addDecision(child)).toThrow('timestamp');
  });

  // ATTACK 5: Scope tampering — can we escalate privilege via mutation?
  // FIXED: Object.freeze() prevents mutation after addDecision()
  it('CRITICAL FIXED: Scope mutation — modifying permitted_scope after add is blocked', () => {
    const decision: SignedDecision = {
      decision_id: 'dec-scope',
      agent_id: 'agent-limited',
      action: 'read_log_file',
      target: '/logs',
      timestamp: 1000,
      parent_decision_id: null,
      signature: 'sig_limited',
      permitted_scope: ['read_only'],
    };

    const node = dag.addDecision(decision);

    // CRITICAL FIX: The decision is now frozen, mutation is prevented
    const originalLength = node.decision.permitted_scope?.length ?? 0;

    // Attempting to mutate should throw an error
    const attemptMutation = () => {
      if (node.decision.permitted_scope) {
        node.decision.permitted_scope.push('admin'); // Try to escalate
      }
    };

    expect(attemptMutation).toThrow();

    // Verify scope was NOT mutated
    expect(node.decision.permitted_scope?.length).toBe(originalLength);
  });

  // ATTACK 6: Node hash stability after mutation
  // FIXED: Object.freeze() prevents mutation after addDecision()
  it('CRITICAL FIXED: Hash instability — signature mutation post-add is blocked', () => {
    const decision: SignedDecision = {
      decision_id: 'dec-hash-stable',
      agent_id: 'agent-y',
      action: 'authorize',
      target: '/root',
      timestamp: 1000,
      parent_decision_id: null,
      signature: 'sig_original',
    };

    const node = dag.addDecision(decision);
    const hashBefore = node.node_hash;

    // CRITICAL FIX: The decision is now frozen, mutation is prevented
    const attemptMutation = () => {
      node.decision.signature = 'sig_modified'; // Try to change signature post-add
    };

    expect(attemptMutation).toThrow();

    // Verify signature was NOT mutated and hash is stable
    expect(node.decision.signature).toBe('sig_original');
    expect(hashBefore).toBe(node.node_hash);
  });

  // ATTACK 7: Duplicate decision_id insertion
  it('ATTACK: Replay — adding the same decision twice', () => {
    const decision: SignedDecision = {
      decision_id: 'dec-replay',
      agent_id: 'agent-a',
      action: 'init',
      target: '/tmp',
      timestamp: 1000,
      parent_decision_id: null,
      signature: 'sig_replay',
    };

    dag.addDecision(decision);
    expect(() => dag.addDecision(decision)).toThrow('already exists');
  });

  // ATTACK 8: Role-creep with no permitted_scope defined
  // FIXED: Empty or undefined scope now throws "forbidden" error
  it('GATE FIXED: Role-creep when permitted_scope is undefined throws forbidden error', () => {
    const decision: SignedDecision = {
      decision_id: 'dec-no-scope',
      agent_id: 'agent-z',
      action: 'authorize_resource', // admin-level action
      target: '/admin',
      timestamp: 1000,
      parent_decision_id: null,
      signature: 'sig_no_scope',
      // Note: permitted_scope is UNDEFINED, not an empty array
    };

    const node = dag.addDecision(decision);

    // BLOCKER 2 FIX: Undefined scope now throws "forbidden" error
    expect(() => dag.detectRoleCreep(node)).toThrow(/forbidden/);
  });

  // ATTACK 9: Action not in mapping
  // FIXED: Unknown actions now throw "unmapped" error
  it('GATE FIXED: Unknown action type throws unmapped error', () => {
    const decision: SignedDecision = {
      decision_id: 'dec-unknown-action',
      agent_id: 'agent-a',
      action: 'never_heard_of_this_action', // Not in actionToScope map
      target: '/somewhere',
      timestamp: 1000,
      parent_decision_id: null,
      signature: 'sig_unknown',
      permitted_scope: ['read_only'],
    };

    const node = dag.addDecision(decision);

    // BLOCKER 4 FIX: Unknown actions now throw an error
    expect(() => dag.detectRoleCreep(node)).toThrow(/unknown|unmapped/);
  });

  // ATTACK 10: getDagHash determinism
  it('GATE: getDagHash determinism with same DAG', () => {
    const decisions: SignedDecision[] = [
      {
        decision_id: 'dec-a',
        agent_id: 'agent-1',
        action: 'init',
        target: '/tmp',
        timestamp: 1000,
        parent_decision_id: null,
        signature: 'sig_a',
      },
      {
        decision_id: 'dec-b',
        agent_id: 'agent-2',
        action: 'exec',
        target: '/tmp/x',
        timestamp: 2000,
        parent_decision_id: 'dec-a',
        signature: 'sig_b',
      },
    ];

    // Add in order
    decisions.forEach(d => dag.addDecision(d));
    const hash1 = dag.getDagHash();
    const hash2 = dag.getDagHash();

    // Same DAG must produce same hash
    expect(hash1).toBe(hash2);
  });

  // ATTACK 11: Signature tampering
  it('GATE: Signature tampering invalidates hashes', () => {
    const decision1: SignedDecision = {
      decision_id: 'dec-001-hash',
      agent_id: 'agent-x',
      action: 'authorize',
      target: '/admin',
      timestamp: 1000,
      parent_decision_id: null,
      signature: 'sig_genuine',
    };

    const decision2: SignedDecision = {
      decision_id: 'dec-002-hash',
      agent_id: 'agent-x',
      action: 'authorize',
      target: '/admin',
      timestamp: 1001,
      parent_decision_id: null,
      signature: 'sig_forged', // Different signature
    };

    const node1 = dag.addDecision(decision1);
    const node2 = dag.addDecision(decision2);

    expect(node1.node_hash).not.toBe(node2.node_hash);
  });

  // ATTACK 12: Causal path traversal
  it('GATE: getCausalPath returns correct ancestry', () => {
    const p1: SignedDecision = {
      decision_id: 'dec-p1',
      agent_id: 'a1',
      action: 'init',
      target: '/tmp',
      timestamp: 1000,
      parent_decision_id: null,
      signature: 's1',
    };

    const p2: SignedDecision = {
      decision_id: 'dec-p2',
      agent_id: 'a2',
      action: 'exec',
      target: '/tmp/x',
      timestamp: 2000,
      parent_decision_id: 'dec-p1',
      signature: 's2',
    };

    const n1 = dag.addDecision(p1);
    const n2 = dag.addDecision(p2);

    const path = dag.getCausalPath(n2);
    expect(path.length).toBe(2);
    expect(path[0].decision_id).toBe('dec-p1');
    expect(path[1].decision_id).toBe('dec-p2');
  });

  // ATTACK 13: Empty permitted_scope array
  // FIXED: Empty scope now throws "forbidden" error (BLOCKER 2)
  it('EDGE CASE FIXED: Empty permitted_scope array throws forbidden error', () => {
    const decision: SignedDecision = {
      decision_id: 'dec-empty-scope',
      agent_id: 'agent-restricted',
      action: 'authorize_resource',
      target: '/admin',
      timestamp: 1000,
      parent_decision_id: null,
      signature: 'sig_empty',
      permitted_scope: [], // Empty array: no scopes allowed
    };

    const node = dag.addDecision(decision);

    // BLOCKER 2 FIX: Empty scope now throws "forbidden" error
    expect(() => dag.detectRoleCreep(node)).toThrow(/forbidden/);
  });
});
