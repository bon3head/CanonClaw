import { describe, it, expect, beforeEach } from 'bun:test';
import { CausalDAG, type DagNode, type SignedDecision } from '../../../src/ash-core/audit/causal-dag';

describe('Causal Dependency Mapping — Decision Provenance DAG (Stage 6.3)', () => {
  let dag: CausalDAG;

  beforeEach(() => {
    dag = new CausalDAG();
  });

  /**
   * Assertion 1: Decisions are linked to their originating agent via signed provenance
   * Every decision must carry the agent's identity and cannot be spoofed.
   */
  it('links decisions to originating agent via signed provenance', () => {
    // Create two decision nodes from different agents
    const decision1: SignedDecision = {
      decision_id: 'dec-001',
      agent_id: 'subagent-alpha',
      action: 'authorize_resource',
      target: '/sandbox/exploit.sh',
      timestamp: 1000,
      parent_decision_id: null,
      signature: 'sig_alpha_001',
    };

    const decision2: SignedDecision = {
      decision_id: 'dec-002',
      agent_id: 'subagent-beta',
      action: 'execute_sandbox',
      target: '/sandbox/exploit.sh',
      timestamp: 2000,
      parent_decision_id: 'dec-001',
      signature: 'sig_beta_002',
    };

    // Add both decisions to the DAG
    const node1 = dag.addDecision(decision1);
    const node2 = dag.addDecision(decision2);

    // Verify that the decision provenance is correctly linked
    expect(node1.decision.agent_id).toBe('subagent-alpha');
    expect(node2.decision.agent_id).toBe('subagent-beta');

    // Verify parent linkage
    expect(node2.decision.parent_decision_id).toBe('dec-001');

    // Verify that the signature uniquely identifies the agent's decision
    expect(node1.decision.signature).toBe('sig_alpha_001');
    expect(node2.decision.signature).toBe('sig_beta_002');
  });

  /**
   * Assertion 2: Role-creep detection identifies unauthorized privilege escalation
   * If a subagent's decision chain shows escalated authority beyond its token scope,
   * the system must detect and flag it as role-creep.
   */
  it('detects role-creep when a subagent exceeds its permitted scope', () => {
    // Subagent authorized only for 'read_only' operations
    const scopedDecision: SignedDecision = {
      decision_id: 'dec-010',
      agent_id: 'subagent-limited',
      action: 'read_log_file',
      target: '/logs/system.log',
      timestamp: 5000,
      parent_decision_id: null,
      signature: 'sig_limited_010',
      permitted_scope: ['read_only'],
    };

    // Unauthorized escalation: write operation
    const escalationDecision: SignedDecision = {
      decision_id: 'dec-011',
      agent_id: 'subagent-limited',
      action: 'modify_config',
      target: '/etc/system.conf',
      timestamp: 6000,
      parent_decision_id: 'dec-010',
      signature: 'sig_limited_011',
      permitted_scope: ['read_only'],
    };

    const node1 = dag.addDecision(scopedDecision);
    const node2 = dag.addDecision(escalationDecision);

    // Detect role-creep: escalation beyond 'read_only' scope
    const roleCreepDetected = dag.detectRoleCreep(node2);

    expect(roleCreepDetected).toBe(true);
    expect(roleCreepDetected).not.toBe(false);
  });

  /**
   * Assertion 3: DAG maintains strict causal ordering
   * Child decisions cannot exist before parent decisions in the causal chain.
   * Timestamps must be monotonically increasing along decision chains.
   */
  it('enforces strict causal ordering with monotonic timestamps', () => {
    const parent: SignedDecision = {
      decision_id: 'dec-020',
      agent_id: 'agent-x',
      action: 'authorize',
      target: '/sandbox/task',
      timestamp: 1000,
      parent_decision_id: null,
      signature: 'sig_x_020',
    };

    const child: SignedDecision = {
      decision_id: 'dec-021',
      agent_id: 'agent-y',
      action: 'execute',
      target: '/sandbox/task',
      timestamp: 2000,
      parent_decision_id: 'dec-020',
      signature: 'sig_y_021',
    };

    // Valid: child timestamp > parent timestamp
    const parentNode = dag.addDecision(parent);
    const childNode = dag.addDecision(child);

    // Verify causal ordering is enforced
    const causalPath = dag.getCausalPath(childNode);
    expect(causalPath.length).toBe(2);
    expect(causalPath[0].decision_id).toBe('dec-020');
    expect(causalPath[1].decision_id).toBe('dec-021');

    // Verify monotonic timestamps
    for (let i = 1; i < causalPath.length; i++) {
      expect(causalPath[i].timestamp).toBeGreaterThan(causalPath[i - 1].timestamp);
    }
  });

  /**
   * Assertion 4: DAG hash is deterministic and tamper-evident
   * The same DAG structure always produces the same hash.
   * Any modification to the DAG structure changes the hash.
   */
  it('generates a deterministic DAG hash that detects tampering', () => {
    const decisions: SignedDecision[] = [
      {
        decision_id: 'dec-100',
        agent_id: 'agent-genesis',
        action: 'initialize_session',
        target: '/session/001',
        timestamp: 1000,
        parent_decision_id: null,
        signature: 'sig_genesis_100',
      },
      {
        decision_id: 'dec-101',
        agent_id: 'agent-worker',
        action: 'allocate_resource',
        target: '/resource/gpu-0',
        timestamp: 2000,
        parent_decision_id: 'dec-100',
        signature: 'sig_worker_101',
      },
    ];

    // Build the DAG
    decisions.forEach(d => dag.addDecision(d));

    // Get the deterministic hash
    const hash1 = dag.getDagHash();
    const hash2 = dag.getDagHash();

    // Same DAG must produce same hash
    expect(hash1).toBe(hash2);
    expect(hash1).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hex

    // Verify hash changes if we modify the DAG
    const newDecision: SignedDecision = {
      decision_id: 'dec-102',
      agent_id: 'agent-intruder',
      action: 'tamper',
      target: '/system/critical',
      timestamp: 3000,
      parent_decision_id: 'dec-101',
      signature: 'sig_intruder_102',
    };

    dag.addDecision(newDecision);
    const hash3 = dag.getDagHash();

    // Modified DAG must produce different hash
    expect(hash3).not.toBe(hash1);
  });
});
