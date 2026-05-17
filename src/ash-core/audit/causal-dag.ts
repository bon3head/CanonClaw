/**
 * ASH Stage 6.3 — Causal Dependency Mapping
 *
 * Tracks signed decision provenance in orchestration DAGs to identify
 * coordinating 'role-creep' by linking decisions to originating agents.
 * Prevents silent privilege escalation in multi-agent swarms through
 * cryptographic linkage and causal ordering enforcement.
 */

import { createHash } from 'crypto';

/** A single decision in the causal DAG */
export interface SignedDecision {
  /** Unique identifier for this decision */
  decision_id: string;

  /** ID of the agent that made this decision */
  agent_id: string;

  /** Type of action (authorize, execute, etc.) */
  action: string;

  /** Target resource or path affected by this decision */
  target: string;

  /** Unix timestamp when decision was made (milliseconds) */
  timestamp: number;

  /** Parent decision that caused this one (null for root) */
  parent_decision_id: string | null;

  /** Cryptographic signature proving agent identity */
  signature: string;

  /** Optional scope restrictions for the agent (e.g., ['read_only']) */
  permitted_scope?: string[];
}

/** A node in the causal DAG */
export interface DagNode {
  /** The signed decision at this node */
  decision: SignedDecision;

  /** Unique hash of this node and its ancestors */
  node_hash: string;

  /** Parent node in the DAG (null for root decisions) */
  parent: DagNode | null;

  /** Child nodes in the DAG */
  children: DagNode[];
}

/**
 * Causal Dependency Analysis Graph (DAG)
 *
 * Maintains a directed acyclic graph of signed agent decisions to ensure
 * full traceability of who caused what changes in the system.
 */
export class CausalDAG {
  private nodes = new Map<string, DagNode>();
  private rootNodes: DagNode[] = [];

  /**
   * Add a signed decision to the DAG
   * Verifies parent linkage and maintains causal ordering.
   */
  addDecision(decision: SignedDecision): DagNode {
    // Verify the decision hasn't been added yet
    if (this.nodes.has(decision.decision_id)) {
      throw new Error(`Decision ${decision.decision_id} already exists in DAG`);
    }

    // Resolve parent node
    let parentNode: DagNode | null = null;
    if (decision.parent_decision_id) {
      const parent = this.nodes.get(decision.parent_decision_id);
      if (!parent) {
        throw new Error(`Parent decision ${decision.parent_decision_id} not found`);
      }

      // Enforce causal ordering: child timestamp must exceed parent timestamp
      if (decision.timestamp <= parent.decision.timestamp) {
        throw new Error(
          `Child decision ${decision.decision_id} timestamp ` +
          `(${decision.timestamp}) must exceed parent timestamp (${parent.decision.timestamp})`
        );
      }

      parentNode = parent;
    }

    // Freeze the decision object to prevent post-addition mutations (BLOCKER 1 FIX)
    Object.freeze(decision);
    if (decision.permitted_scope) {
      Object.freeze(decision.permitted_scope);
    }

    // Create the node and compute its hash
    const node: DagNode = {
      decision,
      node_hash: this.computeNodeHash(decision, parentNode),
      parent: parentNode,
      children: [],
    };

    // Link parent to this child
    if (parentNode) {
      parentNode.children.push(node);
    } else {
      this.rootNodes.push(node);
    }

    // Freeze the node so causal lineage (parent/children pointers, hash) cannot
    // be reassigned after the fact. Shallow freeze: the children array contents
    // still grow via addDecision(), but the array reference itself is locked.
    Object.freeze(node);

    // Store in map
    this.nodes.set(decision.decision_id, node);

    return node;
  }

  /**
   * Detect coordinated role-creep via causal chain privilege inheritance (BLOCKER 3 FIX)
   *
   * Checks if a DIFFERENT-AGENT's lower-privileged decision depends on a higher-privileged ancestor's decision,
   * allowing privilege escalation through the causal chain. This detects multi-agent collusion where:
   *  - Agent A (admin) makes decision D1
   *  - Agent B (read_only) makes decision D2 that depends on D1
   *  - Together, they execute admin actions through the chain
   *
   * NOTE: Same-agent scope downgrade is NOT flagged (e.g., agent-x admin→read_only is legitimate).
   */
  detectCoordinatedRoleCreep(nodes: DagNode[]): boolean {
    // For each node, check if any of its ancestors (from a DIFFERENT agent) have higher privilege than itself
    for (const node of nodes) {
      if (!node.decision.permitted_scope || node.decision.permitted_scope.length === 0) {
        continue; // Skip nodes without scope restrictions
      }

      const currentScopes = new Set(node.decision.permitted_scope);
      const currentAgentId = node.decision.agent_id;
      let parent = node.parent;

      while (parent) {
        // BLOCKER 3 FIX: Only flag if agents differ
        if (parent.decision.agent_id !== currentAgentId) {
          const parentScopes = parent.decision.permitted_scope;
          if (!parentScopes) {
            parent = parent.parent;
            continue;
          }

          // Check if parent has admin scope and child doesn't
          // This indicates inherited privilege escalation
          const parentHasAdmin = parentScopes.includes('admin');
          const currentHasAdmin = currentScopes.has('admin');

          if (parentHasAdmin && !currentHasAdmin) {
            // Different agent: child is executing on an admin causal path but only has lower privileges
            // This is coordinated role-creep
            return true;
          }

          // Check if parent has write/execute scope and child only has read_only
          const parentHasWrite = parentScopes.includes('write') || parentScopes.includes('execute');
          const currentHasWrite = currentScopes.has('write') || currentScopes.has('execute');
          const currentIsReadOnly = currentScopes.has('read_only') && !currentHasWrite;

          if (parentHasWrite && currentIsReadOnly) {
            // Different agent: lower privilege agent dependent on higher privilege ancestor
            return true;
          }
        }

        parent = parent.parent;
      }
    }

    return false;
  }

  /**
   * Detect role-creep: when an agent performs actions outside its permitted scope
   */
  detectRoleCreep(node: DagNode): boolean {
    const decision = node.decision;

    // BLOCKER 2 FIX: Empty scope means forbidden — throw error.
    // A scope of only blank strings (e.g. ['']) is semantically empty: it
    // grants no privilege, so it must fail closed rather than fall through.
    if (
      !decision.permitted_scope ||
      decision.permitted_scope.length === 0 ||
      decision.permitted_scope.every((s) => s.trim() === '')
    ) {
      throw new Error(`Decision ${decision.decision_id}: permitted_scope is empty or undefined. Operations are forbidden.`);
    }

    // Check if the action violates the permitted scope
    // Map action type to required scope
    const actionToScope: Record<string, string> = {
      read_log_file: 'read_only',
      read_config: 'read_only',
      list_files: 'read_only',
      fetch_data: 'read_only',
      modify_config: 'write',
      delete_resource: 'write',
      create_resource: 'write',
      execute_sandbox: 'execute',
      authorize_resource: 'admin',
      revoke_authority: 'admin',
    };

    // BLOCKER 4 FIX: Unknown actions throw error
    const requiredScope = actionToScope[decision.action];
    if (!requiredScope) {
      throw new Error(`Decision ${decision.decision_id}: action '${decision.action}' is unknown or unmapped. Cannot verify scope compliance.`);
    }

    // If we have a required scope and it's not permitted, it's role-creep
    if (!decision.permitted_scope.includes(requiredScope)) {
      return true;
    }

    return false;
  }

  /**
   * Get the complete causal path from a decision back to its root
   */
  getCausalPath(node: DagNode): SignedDecision[] {
    const path: SignedDecision[] = [];
    let current: DagNode | null = node;

    while (current) {
      path.unshift(current.decision);
      current = current.parent;
    }

    return path;
  }

  /**
   * Compute SHA-256 hash of a node, incorporating parent hash for tamper-evidence
   */
  private computeNodeHash(decision: SignedDecision, parent: DagNode | null): string {
    const parentHash = parent ? parent.node_hash : '0'.repeat(64);

    // Canonical ordering: decision_id | agent_id | action | target | timestamp | parent_hash | signature
    const canonical = [
      decision.decision_id,
      decision.agent_id,
      decision.action,
      decision.target,
      String(decision.timestamp),
      parentHash,
      decision.signature,
    ].join('|');

    return createHash('sha256').update(canonical).digest('hex');
  }

  /**
   * Get a deterministic hash of the entire DAG structure
   * Incorporates all node hashes in topological order to detect tampering.
   */
  getDagHash(): string {
    const allHashes: string[] = [];

    // Collect all node hashes in a deterministic order (by decision_id)
    const sortedIds = Array.from(this.nodes.keys()).sort();
    for (const id of sortedIds) {
      const node = this.nodes.get(id)!;
      allHashes.push(node.node_hash);
    }

    // Compute a single hash over all node hashes
    const canonical = allHashes.join('|');
    return createHash('sha256').update(canonical).digest('hex');
  }

  /**
   * Get all nodes in the DAG (for testing/auditing)
   */
  getAllNodes(): DagNode[] {
    return Array.from(this.nodes.values());
  }

  /**
   * Get root decision nodes (decisions with no parent)
   */
  getRootNodes(): DagNode[] {
    return [...this.rootNodes];
  }
}
