/**
 * Parser + validator for docs/facts-vault/<id>.md files.
 * Enforces the mandatory schema in docs/docs/AGENTIC_CONTRACT_MANUAL.md §5.
 */
import { VaultFile, VaultSchemaError, FactStatus } from './types';

const MIN_BYTES = 1024;

export function parseVaultFile(content: string): VaultFile {
  // FIX2: normalize CRLF → LF so Windows-authored files pass fence and
  // section checks that rely on '\n' as the line separator.
  content = content.replace(/\r\n/g, '\n');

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

  const tdd_proof_raw = requireSection(body, 'Pillar 1: TDD Proof');
  // I3: mandatory ```text fence — the fence is structurally required; bare content is rejected.
  assertMandatoryFence('Pillar 1: TDD Proof', tdd_proof_raw);
  // Strip the opening ```text\n and trailing \n``` lines; return only the inner content.
  // assertMandatoryFence guarantees the trimmed form starts with "```text\n" and ends with "\n```".
  const trimmedRaw = tdd_proof_raw.trim();
  const tdd_proof = trimmedRaw.slice('```text\n'.length, trimmedRaw.length - '\n```'.length);
  // FIX1: an empty fence body has no TDD evidence — fail closed rather than
  // returning empty or corrupted content.
  if (tdd_proof.trim() === '') {
    throw new VaultSchemaError(
      'section "Pillar 1: TDD Proof" fence body is empty — no TDD output recorded',
    );
  }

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

/**
 * C1 fix — fence-aware section extractor.
 * A `## ` line only counts as a section boundary when it appears OUTSIDE a
 * fenced code block. Interior `## ` lines (e.g. headings echoed inside a
 * `\`\`\`text` TDD proof fence) are treated as plain content, not boundaries.
 */
function requireSection(body: string, title: string): string {
  const lines = body.split('\n');
  let inFence = false;
  let inSection = false;
  const collected: string[] = [];
  const headingRe = new RegExp(`^##\\s+${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`);

  for (const line of lines) {
    // Toggle fence state BEFORE checking section boundaries.
    if (line.trimStart().startsWith('```')) {
      inFence = !inFence;
    }
    // Check for the target section heading (only outside a fence).
    if (!inFence && headingRe.test(line)) {
      inSection = true;
      continue;
    }
    // A `## ` line outside a fence signals the start of the NEXT section.
    if (!inFence && inSection && /^##\s+/.test(line)) {
      break;
    }
    if (inSection) collected.push(line);
  }

  if (!inSection) throw new VaultSchemaError(`missing section: ## ${title}`);
  const section = collected.join('\n').trim();
  if (section === '') throw new VaultSchemaError(`empty section: ## ${title}`);
  return section;
}

/**
 * I3 fix (round 2) — mandatory `\`\`\`text` fence guard with strict boundary rules.
 * Pillar 1 (TDD Proof) must be structurally wrapped in a `\`\`\`text … \`\`\`` fence
 * where:
 *   - the opening line is exactly `\`\`\`text` followed immediately by a newline
 *     (no content on the same line as the language tag), and
 *   - the closing `\`\`\`` appears on its own line (not inline at the end of a content line).
 * Bare, differently-fenced, or malformed-fence content is rejected (fail-closed).
 */
function assertMandatoryFence(sectionName: string, content: string): void {
  const t = content.trim();
  if (!t.startsWith('```text\n') || !/\n```$/.test(t)) {
    throw new VaultSchemaError(
      `section "${sectionName}" must be wrapped in a \`\`\`text ... \`\`\` fence ` +
      `with the closing fence on its own line; got malformed/unfenced content`,
    );
  }
}
