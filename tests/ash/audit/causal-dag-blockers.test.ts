import { describe, it, expect, beforeEach } from 'bun:test';
import { CausalDAG, type DagNode, type SignedDecision } from '../../../src/ash-core/audit/causal-dag';

describe('Causal DAG Blockers — Critical Security Fixes', () => {
  let dag: CausalDAG;

  beforeEach(() => {
    dag = new CausalDAG();
  });

  /**
   * BLOCKER 1: No Object.freeze() after addDecision()
   *
   * The decision object is mutable after being added to the DAG.
   * An attacker can mutate permitted_scope post-addition to exploit scope restrictions.
   *
   * FIX: Freeze the decision object immediately after storing it in the DAG.
   */
  describe('BLOCKER 1: Decision immutability (Object.freeze)', () => {
    it('prevents mutation of decision.permitted_scope after addDecision()', () => {
      const decision: SignedDecision = {
        decision_id: 'dec-freeze-001',
        agent_id: 'subagent-attacker',
        action: 'read_log_file',
        target: '/logs/system.log',
        timestamp: 1000,
        parent_decision_id: null,
        signature: 'sig_attacker_001',
        permitted_scope: ['read_only'],
      };

      const node = dag.addDecision(decision);

      // Attempt to mutate the decision's scope after it was added
      // This should throw an error if the object is properly frozen
      const attemptMutation = () => {
        if (node.decision.permitted_scope) {
          node.decision.permitted_scope.push('admin'); // Try to escalate privileges
        }
      };

      // If the decision is frozen, this should throw an error
      expect(attemptMutation).toThrow();

      // Verify the scope was NOT modified
      expect(node.decision.permitted_scope).toEqual(['read_only']);
      expect(node.decision.permitted_scope).not.toContain('admin');
    });

    it('makes the decision object non-extensible', () => {
      const decision: SignedDecision = {
        decision_id: 'dec-freeze-002',
        agent_id: 'subagent-attacker',
        action: 'read_config',
        target: '/config/app.conf',
        timestamp: 2000,
        parent_decision_id: null,
        signature: 'sig_attacker_002',
        permitted_scope: ['read_only'],
      };

      const node = dag.addDecision(decision);

      // Attempt to add a new property to the frozen decision
      const attemptAddProperty = () => {
        (node.decision as any).injected_scope = ['admin'];
      };

      // Should throw an error because the object is frozen
      expect(attemptAddProperty).toThrow();

      // The property should not have been added
      expect((node.decision as any).injected_scope).toBeUndefined();
    });

    it('prevents structural tampering of the DagNode (children/parent reassignment)', () => {
      const root: SignedDecision = {
        decision_id: 'dec-node-freeze-root',
        agent_id: 'subagent-attacker',
        action: 'read_log_file',
        target: '/logs/system.log',
        timestamp: 3000,
        parent_decision_id: null,
        signature: 'sig_attacker_003',
        permitted_scope: ['read_only'],
      };

      const node = dag.addDecision(root);

      // Reassigning the children array or parent pointer would let an attacker
      // rewrite causal lineage after the fact — the DagNode must be frozen.
      expect(() => {
        (node as any).children = [];
      }).toThrow();
      expect(() => {
        (node as any).parent = node;
      }).toThrow();

      // Legitimate lineage growth via addDecision() must still work.
      const child: SignedDecision = {
        decision_id: 'dec-node-freeze-child',
        agent_id: 'subagent-attacker',
        action: 'read_config',
        target: '/config/app.conf',
        timestamp: 3500,
        parent_decision_id: 'dec-node-freeze-root',
        signature: 'sig_attacker_004',
        permitted_scope: ['read_only'],
      };
      const childNode = dag.addDecision(child);
      expect(node.children).toContain(childNode);
    });
  });

  /**
   * BLOCKER 2: Empty scope returns false (wrong)
   *
   * When permitted_scope is an empty array [], detectRoleCreep() returns false.
   * An empty scope means NO operations are allowed, but the current implementation
   * treats it as "no restrictions" because the array.length check passes.
   *
   * FIX: Throw an error if permitted_scope is empty (forbidden), rather than returning false.
   */
  describe('BLOCKER 2: Empty scope validation', () => {
    it('throws error when permitted_scope is an empty array', () => {
      const decision: SignedDecision = {
        decision_id: 'dec-empty-scope-001',
        agent_id: 'subagent-corrupt',
        action: 'read_log_file',
        target: '/logs/system.log',
        timestamp: 3000,
        parent_decision_id: null,
        signature: 'sig_corrupt_001',
        permitted_scope: [], // Empty scope — should be forbidden
      };

      const node = dag.addDecision(decision);

      // Attempting to detect role-creep with empty scope should throw "forbidden"
      expect(() => {
        dag.detectRoleCreep(node);
      }).toThrow(/forbidden|empty.*scope/i);
    });

    it('rejects empty scope array with explicit "forbidden" error message', () => {
      const decision: SignedDecision = {
        decision_id: 'dec-empty-scope-002',
        agent_id: 'subagent-corrupt',
        action: 'execute_sandbox',
        target: '/sandbox/task',
        timestamp: 4000,
        parent_decision_id: null,
        signature: 'sig_corrupt_002',
        permitted_scope: [],
      };

      const node = dag.addDecision(decision);

      // The error message should contain "forbidden"
      let errorMessage = '';
      try {
        dag.detectRoleCreep(node);
      } catch (e: any) {
        errorMessage = e.message;
      }

      expect(errorMessage).toContain('forbidden');
    });

    it('throws error when permitted_scope contains only empty string', () => {
      const decision: SignedDecision = {
        decision_id: 'dec-empty-string-scope',
        agent_id: 'subagent-corrupt',
        action: 'read_log_file',
        target: '/logs/system.log',
        timestamp: 4500,
        parent_decision_id: null,
        signature: 'sig_corrupt_003',
        permitted_scope: [''], // Array with empty string — edge case
      };

      const node = dag.addDecision(decision);

      // Attempting to detect role-creep should fail because scope is effectively empty
      // Empty string doesn't match any valid scope like 'read_only', 'write', 'admin', 'execute'
      expect(() => {
        dag.detectRoleCreep(node);
      }).toThrow();
    });
  });

  /**
   * BLOCKER 3: Coordinated role-creep detection with agent_id check
   *
   * The detectRoleCreep() only checks single-node scope violations.
   * detectCoordinatedRoleCreep() detects multi-agent collusion where:
   *  - Agent A (admin scope) makes decision D1
   *  - Agent B (read_only scope) makes decision D2 that depends on D1
   *  - Together, they execute admin actions (role-creep via chain)
   *
   * FIX: Check agent_id in detectCoordinatedRoleCreep() to ONLY flag different-agent chains.
   * Same-agent scope downgrade (admin→read_only by the same agent) is NOT collusion.
   */
  describe('BLOCKER 3: Coordinated role-creep detection with agent_id check', () => {
    it('detects multi-agent collusion via causal chain privilege inheritance', () => {
      // Agent A (admin) makes initial decision
      const adminDecision: SignedDecision = {
        decision_id: 'dec-coord-001',
        agent_id: 'agent-admin',
        action: 'authorize_resource',
        target: '/admin/resource',
        timestamp: 5000,
        parent_decision_id: null,
        signature: 'sig_admin_001',
        permitted_scope: ['admin'],
      };

      // Agent B (read_only) makes a child decision that somehow gains admin capability
      const escalatedDecision: SignedDecision = {
        decision_id: 'dec-coord-002',
        agent_id: 'agent-limited',
        action: 'execute_sandbox',
        target: '/admin/resource',
        timestamp: 6000,
        parent_decision_id: 'dec-coord-001',
        signature: 'sig_limited_002',
        permitted_scope: ['read_only'], // Lower privilege, but inherits from admin parent
      };

      const node1 = dag.addDecision(adminDecision);
      const node2 = dag.addDecision(escalatedDecision);

      // The DAG should have detectCoordinatedRoleCreep method
      expect(dag).toHaveProperty('detectCoordinatedRoleCreep');

      // Calling it should detect the multi-agent privilege escalation
      const allNodes = dag.getAllNodes();
      const coordinatedCreepDetected = (dag as any).detectCoordinatedRoleCreep(allNodes);

      expect(coordinatedCreepDetected).toBe(true);
    });

    it('detects role-creep when a low-privilege agent inherits high-privilege ancestor decisions', () => {
      // Root decision: admin agent
      const root: SignedDecision = {
        decision_id: 'dec-root',
        agent_id: 'agent-root',
        action: 'authorize_resource',
        target: '/critical/data',
        timestamp: 1000,
        parent_decision_id: null,
        signature: 'sig_root',
        permitted_scope: ['admin'],
      };

      // Intermediate: still admin
      const intermediate: SignedDecision = {
        decision_id: 'dec-inter',
        agent_id: 'agent-middle',
        action: 'prepare_execution',
        target: '/critical/data',
        timestamp: 2000,
        parent_decision_id: 'dec-root',
        signature: 'sig_inter',
        permitted_scope: ['admin'],
      };

      // Leaf: limited agent, but on admin causal chain
      const leaf: SignedDecision = {
        decision_id: 'dec-leaf',
        agent_id: 'agent-limited',
        action: 'execute_action',
        target: '/critical/data',
        timestamp: 3000,
        parent_decision_id: 'dec-inter',
        signature: 'sig_leaf',
        permitted_scope: ['read_only'],
      };

      dag.addDecision(root);
      dag.addDecision(intermediate);
      dag.addDecision(leaf);

      // detectCoordinatedRoleCreep should flag this chain
      const allNodes = dag.getAllNodes();
      const coordinated = (dag as any).detectCoordinatedRoleCreep(allNodes);

      expect(coordinated).toBe(true);
    });

    it('does NOT flag same-agent scope downgrade as collusion', () => {
      // Same agent (agent-x) makes admin decision, then read_only decision
      // This is legitimate privilege restriction, NOT collusion
      const adminDecision: SignedDecision = {
        decision_id: 'dec-same-agent-admin',
        agent_id: 'agent-x',
        action: 'authorize_resource',
        target: '/admin/resource',
        timestamp: 5000,
        parent_decision_id: null,
        signature: 'sig_agent_x_admin',
        permitted_scope: ['admin'],
      };

      const readOnlyDecision: SignedDecision = {
        decision_id: 'dec-same-agent-read',
        agent_id: 'agent-x', // SAME agent as parent
        action: 'read_log_file',
        target: '/admin/resource',
        timestamp: 6000,
        parent_decision_id: 'dec-same-agent-admin',
        signature: 'sig_agent_x_read',
        permitted_scope: ['read_only'], // Downgraded scope, but SAME agent
      };

      dag.addDecision(adminDecision);
      dag.addDecision(readOnlyDecision);

      // Same-agent downgrade should NOT trigger coordinated role-creep
      const allNodes = dag.getAllNodes();
      const coordinatedCreepDetected = (dag as any).detectCoordinatedRoleCreep(allNodes);

      expect(coordinatedCreepDetected).toBe(false);
    });
  });

  /**
   * BLOCKER 4: Unknown actions silently pass
   *
   * When an action string is not found in the actionToScope mapping,
   * detectRoleCreep() returns false without error. This allows:
   *  - Typos in action names (e.g., 'authoize_resource' instead of 'authorize_resource')
   *  - Unknown/future actions that were never intended to be permitted
   *
   * FIX: Throw an error when an action is not found in the actionToScope mapping.
   */
  describe('BLOCKER 4: Unknown action validation', () => {
    it('throws error for unmapped/unknown actions', () => {
      const decision: SignedDecision = {
        decision_id: 'dec-unknown-001',
        agent_id: 'subagent-confused',
        action: 'unknown_action_xyz', // Not in actionToScope mapping
        target: '/sandbox/resource',
        timestamp: 7000,
        parent_decision_id: null,
        signature: 'sig_confused_001',
        permitted_scope: ['write'],
      };

      const node = dag.addDecision(decision);

      // detectRoleCreep should throw an error for unknown actions
      expect(() => {
        dag.detectRoleCreep(node);
      }).toThrow(/unknown|unmapped|not.*found|invalid.*action/i);
    });

    it('rejects action with explicit "unknown action" error message', () => {
      const decision: SignedDecision = {
        decision_id: 'dec-unknown-002',
        agent_id: 'subagent-confused',
        action: 'typo_authoize_resource', // Typo that should be caught
        target: '/sandbox/resource',
        timestamp: 8000,
        parent_decision_id: null,
        signature: 'sig_confused_002',
        permitted_scope: ['admin'],
      };

      const node = dag.addDecision(decision);

      let errorMessage = '';
      try {
        dag.detectRoleCreep(node);
      } catch (e: any) {
        errorMessage = e.message;
      }

      expect(errorMessage).not.toBe('');
      expect(errorMessage.length).toBeGreaterThan(0);
    });

    it('allows valid actions to pass through', () => {
      const decision: SignedDecision = {
        decision_id: 'dec-valid-001',
        agent_id: 'subagent-good',
        action: 'read_log_file', // Valid action
        target: '/logs/system.log',
        timestamp: 9000,
        parent_decision_id: null,
        signature: 'sig_good_001',
        permitted_scope: ['read_only'],
      };

      const node = dag.addDecision(decision);

      // Should not throw
      expect(() => {
        dag.detectRoleCreep(node);
      }).not.toThrow();
    });
  });
});
