/**
 * One-time sanctioned migration: move `evidence:` blocks out of `.facts` into
 * the `.facts.evidence` sidecar (D2, spec 2026-07-04; RATIFICATION-2026-07-04-ADR-0008.md).
 *
 * Two views of the ledger, deliberately: a YAML parse supplies the DATA (the
 * evidence fields for the sidecar payload), while the rewrite is TEXTUAL
 * excision of the evidence block lines only — section comments, formatting,
 * and every fact line survive byte-identically (a YAML round-trip would
 * delete comments).
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir as osTmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Document, parse as parseYaml, stringify as stringifyYaml } from "yaml";
import { computeBundleHash } from "./lib/evidenceBundle";

export interface MigratedEvidence {
  [factId: string]: Record<string, unknown> & { bundle_hash: string };
}

export interface MigrationResult {
  newFacts: string;
  evidence: MigratedEvidence;
  migrated: number;
}

export function migrateEvidence(content: string): MigrationResult {
  // Span-parse, not whole-document parse: hand-authored entries may carry
  // plain scalars the strict npm `yaml` parser rejects (e.g. `.facts:41`,
  // unquoted `'network: none'` — BLOCK_AS_IMPLICIT_KEY) even though the
  // upstream binary tolerates them. Only evidence-carrying spans are parsed;
  // those are machine-written by stringifyYaml and therefore strictly valid.
  const allLines = content.split("\n");
  const starts: number[] = [];
  for (let n = 0; n < allLines.length; n += 1) {
    if (/^- /.test(allLines[n])) starts.push(n);
  }

  const evidence: MigratedEvidence = {};
  let migrated = 0;
  const kept: string[] = allLines.slice(0, starts[0] ?? allLines.length);

  for (let s = 0; s < starts.length; s += 1) {
    const span = allLines.slice(starts[s], starts[s + 1] ?? allLines.length);
    if (!span.some((line) => /^ {2}evidence:\s*$/.test(line))) {
      kept.push(...span);
      continue;
    }
    // Entry lines are the `- ` start plus indented continuations; trailing
    // blank/comment lines between entries are preserved verbatim.
    let end = 1;
    while (end < span.length && /^ +\S/.test(span[end])) end += 1;
    const parsed = parseYaml(span.slice(0, end).join("\n")) as Array<Record<string, unknown>>;
    const entry = parsed[0];
    const block = entry.evidence as Record<string, unknown>;
    if (typeof entry.id !== "string" || entry.id.length === 0) {
      throw new Error(
        `fact with evidence block has no id (label: ${String(entry.label)}) — aborting, no files written`,
      );
    }
    const id = entry.id;
    const recomputed = computeBundleHash({
      label: String(entry.label),
      id,
      command: String(entry.command),
      tags: (entry.tags as string[]) ?? [],
      test_file_shas: (block.test_file_shas as string[]) ?? [],
      red_evidence_sha: String(block.red_evidence_sha),
      green_evidence_sha: String(block.green_evidence_sha),
    });
    if (recomputed !== block.bundle_hash) {
      throw new Error(
        `bundle_hash mismatch for fact '${id}': stored ${String(block.bundle_hash)}, recomputed ${recomputed} — aborting, no files written`,
      );
    }
    evidence[id] = block as MigratedEvidence[string];

    // Re-emit the machine-written entry (minus evidence) with folding disabled
    // (wrapped label continuations read as unknown keys upstream, .facts:985)
    // and tags in flow style (upstream drops block-style tag sequences).
    const { evidence: _omitted, ...rest } = entry;
    const doc = new Document([rest]);
    const tagsNode = doc.getIn([0, "tags"], true) as { flow?: boolean } | undefined;
    if (tagsNode) tagsNode.flow = true;
    const reEmitted = doc.toString({ lineWidth: 0 }).split("\n");
    if (reEmitted[reEmitted.length - 1] === "") reEmitted.pop();
    kept.push(...reEmitted, ...span.slice(end));
    migrated += 1;
  }

  return { newFacts: kept.join("\n"), evidence, migrated };
}

if (import.meta.main) {
  const factsPath = process.argv[process.argv.indexOf("--facts") + 1];
  const evidencePath = process.argv[process.argv.indexOf("--evidence") + 1];

  const content = readFileSync(factsPath, "utf-8");
  const result = migrateEvidence(content);

  if (result.migrated === 0) {
    console.log("[facts-migrate-evidence] nothing to migrate — ledger already clean");
    process.exit(0);
  }
  if (existsSync(evidencePath)) {
    console.error(
      `[facts-migrate-evidence] ${evidencePath} already exists but the ledger still carries evidence blocks — refusing to merge, no files written`,
    );
    process.exit(1);
  }

  // Parse-verify the rewritten ledger with the upstream binary BEFORE any rename.
  const scratch = mkdtempSync(join(osTmpdir(), "facts-verify-"));
  writeFileSync(join(scratch, ".facts"), result.newFacts);
  // The upstream binary refuses to run outside a git repository.
  spawnSync("git", ["init", "-q"], { cwd: scratch });
  const factsBin = resolve(import.meta.dir, "../node_modules/.bin/facts");
  const check = spawnSync(factsBin, ["list"], { cwd: scratch, encoding: "utf-8" });
  if (check.status !== 0) {
    console.error(
      `[facts-migrate-evidence] upstream binary rejected the rewritten ledger — aborting, no files written:\n${check.stderr}`,
    );
    process.exit(1);
  }
  console.log(`[facts-migrate-evidence] rewritten ledger parse-verified by ${factsBin}`);

  const sidecarDoc = `# Layer-H evidence sidecar (D2, spec 2026-07-04). Written ONLY by the\n# sanctioned facts scripts; protected by protect-facts hooks like .facts itself.\n${stringifyYaml(
    { "schema-version": 1, evidence: result.evidence },
  )}`;
  writeFileSync(`${factsPath}.tmp`, result.newFacts);
  writeFileSync(`${evidencePath}.tmp`, sidecarDoc);
  renameSync(`${factsPath}.tmp`, factsPath);
  renameSync(`${evidencePath}.tmp`, evidencePath);
  console.log(
    `[facts-migrate-evidence] migrated ${result.migrated} evidence block(s) to ${evidencePath}`,
  );
}
