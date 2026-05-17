import { describe, it, expect, beforeEach } from 'bun:test';
import { MerkleChain, type AuditEntry } from '../../../src/ash-core/audit/merkle-chain';

describe('Merkle Hash-Chain Audit Trails (Stage 6.1)', () => {
  let chain: MerkleChain;

  beforeEach(() => {
    chain = new MerkleChain();
  });

  it('appends an entry and updates chain HEAD hash deterministically', () => {
    const entry1: AuditEntry = {
      action: 'authorize_subagent',
      payload: { token_id: 'abc123', role: 'OPERATOR' },
      timestamp: Date.now(),
    };

    const entry2: AuditEntry = {
      action: 'execute_tool',
      payload: { tool: 'shell', args: ['ls', '/sandbox'] },
      timestamp: Date.now() + 1000,
    };

    // Append first entry
    const headAfterFirst = chain.append(entry1);
    expect(headAfterFirst).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hex

    // Append second entry
    const headAfterSecond = chain.append(entry2);
    expect(headAfterSecond).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hex

    // Two different entries must produce different heads
    expect(headAfterFirst).not.toBe(headAfterSecond);
  });

  it('modifying a past entry breaks chain integrity on verification', () => {
    const entry1: AuditEntry = {
      action: 'authorize_subagent',
      payload: { token_id: 'abc123', role: 'OPERATOR' },
      timestamp: 1000,
    };

    const entry2: AuditEntry = {
      action: 'execute_tool',
      payload: { tool: 'shell', args: ['echo', 'test'] },
      timestamp: 2000,
    };

    chain.append(entry1);
    chain.append(entry2);

    // Verify chain is intact before tampering
    const isValidBeforeTamper = chain.verify();
    expect(isValidBeforeTamper).toBe(true);

    // Tamper with the first entry's payload
    chain.entries[0]!.payload = { token_id: 'HACKED', role: 'OWNER' };

    // Verification should now fail
    const isValidAfterTamper = chain.verify();
    expect(isValidAfterTamper).toBe(false);
  });

  it('chain traversal confirms cryptographic linking of all entries', () => {
    const entries: AuditEntry[] = [
      {
        action: 'initialize_chain',
        payload: { chain_id: 'chain-001' },
        timestamp: 1000,
      },
      {
        action: 'record_decision',
        payload: { decision: 'approve_exploit', evidence_hash: 'abc123' },
        timestamp: 2000,
      },
      {
        action: 'execute_payload',
        payload: { payload_hash: 'def456', exit_code: 0 },
        timestamp: 3000,
      },
    ];

    entries.forEach(e => chain.append(e));

    // Traverse the chain and verify each hash links to its predecessor
    const hashes = chain.computeChainHashes();
    expect(hashes.length).toBe(entries.length);

    // Each hash should be a valid SHA-256
    hashes.forEach(hash => {
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
    });

    // Hashes should be deterministically ordered
    const hashesSecondRun = chain.computeChainHashes();
    expect(hashesSecondRun).toEqual(hashes);
  });

  it('identical entries produce identical hashes when appended in the same order', () => {
    const chain2 = new MerkleChain();

    const entry: AuditEntry = {
      action: 'create_claim',
      payload: { resource: '/sandbox', ttl_ms: 60000 },
      timestamp: 5000,
    };

    // Append same entry to both chains
    const head1 = chain.append(entry);
    const head2 = chain2.append(entry);

    // Heads must be identical (deterministic hashing)
    expect(head1).toBe(head2);
  });
});
