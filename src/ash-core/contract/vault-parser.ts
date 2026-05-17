/**
 * Parser + validator for docs/facts-vault/<id>.md files.
 * Enforces the mandatory schema in docs/docs/AGENTIC_CONTRACT_MANUAL.md §5.
 */
import { VaultFile, VaultSchemaError, FactStatus } from './types';

const MIN_BYTES = 1024;

export function parseVaultFile(content: string): VaultFile {
  if (Buffer.byteLength(content, 'utf-8') < MIN_BYTES) {
    throw new VaultSchemaError(
      `SUBSTANTIALITY_INVARIANT_VIOLATION: vault file < ${MIN_BYTES} bytes`,
    );
  }

  const fm = extractFrontmatter(content);
  const id = requireField(fm, 'id');
  const status = requireField(fm, 'status');
  if (status !== 'spec' && status !== 'implemented') {
    throw new VaultSchemaError(`invalid status: ${status}`);
  }
  const last_verified = requireField(fm, 'last_verified');
  const verification_token = requireField(fm, 'verification_token');

  const body = content.slice(content.indexOf('\n---', 3) + 4);
  const label = requireHeading(body);
  const mandate = requireSection(body, 'Mandate');
  const adversarial_audit = requireSection(body, 'Pillar 2: Adversarial Audit');
  const verification_history = requireSection(body, 'Pillar 3: Verification History');

  let tdd_proof = requireSection(body, 'Pillar 1: TDD Proof');
  const fence = /^```text\n([\s\S]*?)\n```$/.exec(tdd_proof);
  if (fence) tdd_proof = fence[1];

  return {
    id,
    status: status as FactStatus,
    last_verified,
    verification_token,
    label,
    mandate,
    tdd_proof,
    adversarial_audit,
    verification_history,
  };
}

function extractFrontmatter(content: string): Map<string, string> {
  if (!content.startsWith('---')) {
    throw new VaultSchemaError("missing frontmatter: file must start with '---'");
  }
  const end = content.indexOf('\n---', 3);
  if (end === -1) {
    throw new VaultSchemaError("missing frontmatter: no closing '---'");
  }
  const fields = new Map<string, string>();
  for (const line of content.slice(3, end).split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const idx = trimmed.indexOf(':');
    if (idx === -1) continue;
    fields.set(trimmed.slice(0, idx).trim(), trimmed.slice(idx + 1).trim());
  }
  return fields;
}

function requireField(fm: Map<string, string>, key: string): string {
  const v = fm.get(key);
  if (v === undefined || v === '') {
    throw new VaultSchemaError(`missing or empty frontmatter field: ${key}`);
  }
  return v;
}

function requireHeading(body: string): string {
  const m = /^#\s+Fact\s+\S+:\s*(.+)$/m.exec(body);
  if (!m || !m[1] || m[1].trim() === '') {
    throw new VaultSchemaError('missing or malformed heading: # Fact <id>: <label>');
  }
  return m[1].trim();
}

function requireSection(body: string, title: string): string {
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const heading = new RegExp(`^##\\s+${escaped}\\s*$`, 'm');
  const m = heading.exec(body);
  if (!m) throw new VaultSchemaError(`missing section: ## ${title}`);
  const rest = body.slice(m.index + m[0].length);
  const next = rest.search(/^##\s+/m);
  const section = (next === -1 ? rest : rest.slice(0, next)).trim();
  if (section === '') throw new VaultSchemaError(`empty section: ## ${title}`);
  return section;
}
