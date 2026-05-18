/**
 * sentinel.ts — Passive enforcement gate for the ASH fact ledger.
 *
 * Finds facts in .facts tagged `implemented` whose vault evidence file is
 * missing or fails parseVaultFile, and (optionally) reverts them to `spec`.
 *
 * Constraints:
 *   - Zero external dependencies — only node:* builtins + Bun stdlib.
 *   - scan() is read-only and idempotent; enforce() rewrites .facts for
 *     invalid implemented facts only, changing `implemented` → `spec` in
 *     that entry's tags line and leaving everything else byte-for-byte intact.
 */

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { parseVaultFile } from "./vault-parser";

// ---------------------------------------------------------------------------
// Public API types
// ---------------------------------------------------------------------------

export interface SentinelError {
  factId: string;
  reason: string;
}

export interface SentinelResult {
  /** Total entries in .facts that have an id field. */
  totalFacts: number;
  /** Entries whose tags include 'implemented'. */
  implementedFacts: number;
  /** Implemented facts whose vault file passes parseVaultFile. */
  validatedFacts: number;
  /** factIds that (would be / were) reverted implemented → spec. */
  revertedFacts: string[];
  /** Per-fact validation failures (vault missing / parse threw). */
  errors: SentinelError[];
}

// ---------------------------------------------------------------------------
// Internal parsed representation of a .facts entry
// ---------------------------------------------------------------------------

interface FactEntry {
  /** The fact id value (undefined for id-less entries). */
  id: string;
  /** The raw tags array parsed from the tags: [...] line. */
  tags: string[];
  /** 0-based index of the "  tags: [...]" line in the raw line array. */
  tagsLineIndex: number;
}

// ---------------------------------------------------------------------------
// .facts line-based parser
//
// The .facts file is a mix of:
//   - YAML-style entries:
//       - label: <text>
//         id: <id>
//         command: <cmd>
//         tags: [t1, t2]
//   - Free-form prose lines (## headings, inline @tag annotations, etc.)
//
// Only entries that carry an `id:` key participate in vault tracking.
// We parse by scanning lines: a `- label:` line opens a new candidate block;
// `  id:`, `  command:`, `  tags:` lines extend it. Any other line that does
// NOT continue the block (not starting with two spaces or a dash) closes it.
// ---------------------------------------------------------------------------

function parseFactsEntries(raw: string): { entries: FactEntry[]; lines: string[] } {
  // FIX 1: normalize CRLF → LF so Windows-authored .facts files are parsed
  // correctly. Note: enforce() joins with "\n" and writes back, so CRLF files
  // are silently normalized to LF on the first write that touches a revert.
  // This is intentional and documented here: .facts is treated as LF-canonical.
  raw = raw.replace(/\r\n/g, "\n");
  const lines = raw.split("\n");
  const entries: FactEntry[] = [];

  let inEntry = false;
  let currentId: string | undefined;
  let currentTags: string[] = [];
  let tagsLineIdx = -1;

  function commitEntry(): void {
    if (inEntry && currentId !== undefined && tagsLineIdx !== -1) {
      entries.push({
        id: currentId,
        tags: currentTags,
        tagsLineIndex: tagsLineIdx,
      });
    }
    inEntry = false;
    currentId = undefined;
    currentTags = [];
    tagsLineIdx = -1;
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // A `- label:` line starts a new YAML-entry block.
    if (/^- label:/.test(line)) {
      commitEntry();
      inEntry = true;
      currentId = undefined;
      currentTags = [];
      tagsLineIdx = -1;
      continue;
    }

    if (!inEntry) continue;

    // Inside an entry: lines we care about start with "  id:", "  tags:", etc.
    const idMatch = /^\s{2}id:\s*(.+)$/.exec(line);
    if (idMatch) {
      currentId = idMatch[1].trim();
      continue;
    }

    const tagsMatch = /^\s{2}tags:\s*\[(.*)]\s*$/.exec(line);
    if (tagsMatch) {
      const tagStr = tagsMatch[1];
      currentTags = tagStr
        .split(",")
        .map(t => t.trim())
        .filter(t => t.length > 0);
      tagsLineIdx = i;
      continue;
    }

    // If line starts with `  ` (indented) it's still part of this entry — continue.
    if (/^\s{2}/.test(line)) continue;

    // Blank lines don't close an entry
    if (line.trim() === "") continue;

    // Any other line (prose, heading, new `- ` entry) closes the current entry.
    commitEntry();

    // Re-check this line for a new `- label:` next iteration
    // (we already committed — but check if it's a `- id:` style entry or other)
    // We handle `- id:` entries (no leading label) too
    const directIdMatch = /^- id:\s*(.+)$/.exec(line);
    if (directIdMatch) {
      inEntry = true;
      currentId = directIdMatch[1].trim();
      continue;
    }
  }

  // Commit any trailing entry
  commitEntry();

  return { entries, lines };
}

// ---------------------------------------------------------------------------
// Tag manipulation helpers
// ---------------------------------------------------------------------------

/** Returns true iff the tags array contains 'implemented'. */
function hasImplemented(tags: string[]): boolean {
  return tags.includes("implemented");
}

/**
 * Rewrites a tags line, replacing 'implemented' with 'spec'.
 * Preserves order of all other tags.
 */
function rewriteTagsLine(line: string): string {
  // FIX 3: use global flag so that a tags line with 'implemented' appearing
  // more than once (e.g. via a bug or duplicate tag) is fully cleared.
  return line.replace(/\bimplemented\b/g, "spec");
}

// ---------------------------------------------------------------------------
// Sentinel class
// ---------------------------------------------------------------------------

export class Sentinel {
  private readonly factsPath: string;
  private readonly vaultDir: string;

  constructor(factsPath: string, vaultDir: string) {
    this.factsPath = factsPath;
    this.vaultDir = vaultDir;
  }

  /**
   * Read-only pass: find implemented facts whose vault evidence is missing or
   * invalid.  Never writes to disk.
   */
  scan(): SentinelResult {
    return this._run(false);
  }

  /**
   * Scan + rewrite: reverts invalid implemented facts to spec in .facts.
   * Idempotent — a second enforce() on an already-clean ledger reverts nothing.
   */
  enforce(): SentinelResult {
    return this._run(true);
  }

  // -------------------------------------------------------------------------
  // Core logic shared by scan() and enforce()
  // -------------------------------------------------------------------------

  private _run(write: boolean): SentinelResult {
    const raw = readFileSync(this.factsPath, "utf-8");
    const { entries, lines } = parseFactsEntries(raw);

    const implementedEntries = entries.filter(e => hasImplemented(e.tags));

    const revertedFacts: string[] = [];
    const errors: SentinelError[] = [];
    let validatedFacts = 0;

    for (const entry of implementedEntries) {
      // FIX 2: guard against path traversal via a fact id that contains a
      // path separator or '..'. Fail-closed: an unsafe id is treated as
      // invalid and the fact is reverted to spec without reading any file.
      if (entry.id.includes("/") || entry.id.includes("\\") || entry.id.includes("..")) {
        revertedFacts.push(entry.id);
        errors.push({
          factId: entry.id,
          reason: `illegal factId: contains path separator or '..' — possible path traversal`,
        });
        continue;
      }

      const vaultFile = join(this.vaultDir, `${entry.id}.md`);
      let isValid = false;
      let errorReason = "";

      if (!existsSync(vaultFile)) {
        errorReason = `vault file missing: ${vaultFile}`;
      } else {
        try {
          const content = readFileSync(vaultFile, "utf-8");
          parseVaultFile(content);
          isValid = true;
          validatedFacts++;
        } catch (err: unknown) {
          errorReason = err instanceof Error ? err.message : String(err);
        }
      }

      if (!isValid) {
        revertedFacts.push(entry.id);
        errors.push({ factId: entry.id, reason: errorReason });
      }
    }

    if (write && revertedFacts.length > 0) {
      const updatedLines = [...lines];
      for (const entry of implementedEntries) {
        if (revertedFacts.includes(entry.id)) {
          updatedLines[entry.tagsLineIndex] = rewriteTagsLine(
            updatedLines[entry.tagsLineIndex],
          );
        }
      }
      writeFileSync(this.factsPath, updatedLines.join("\n"), "utf-8");
    }

    return {
      totalFacts: entries.length,
      implementedFacts: implementedEntries.length,
      validatedFacts,
      revertedFacts,
      errors,
    };
  }
}
