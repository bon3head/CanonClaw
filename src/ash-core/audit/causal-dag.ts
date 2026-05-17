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

    // Store in map
    this.nodes.set(decision.decision_id, node);

    return node;
  }

  /**
   * Detect role-creep: when an agent performs actions outside its permitted scope
   */
  detectRoleCreep(node: DagNode): boolean {
    const decision = node.decision;

    // If no scope restrictions, no role-creep possible
    if (!decision.permitted_scope || decision.permitted_scope.length === 0) {
      return false;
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

    const requiredScope = actionToScope[decision.action];

    // If we have a required scope and it's not permitted, it's role-creep
    if (requiredScope && !decision.permitted_scope.includes(requiredScope)) {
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
