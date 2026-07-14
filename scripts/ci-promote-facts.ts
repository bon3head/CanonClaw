#!/usr/bin/env bun
import { execFileSync } from "node:child_process";
// scripts/ci-promote-facts.ts
//
// CI-side fact ratification (Tier 5 Phase 7). Runs ONLY in CI under the GitHub
// App bot identity (promote-facts.yml). For every entry in .facts.staging it
// re-runs the fact's command, and on exit 0 rewrites it into .facts with an
// evidence block (promoted_by: "facts-bot[bot]"). Failures stay staged.
//
// The pure core `promoteAll(parsed, deps)` keeps execSync/git/fs behind injectable
// seams so it is unit-testable; the I/O shell (import.meta.main) wires the real deps.
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Document, stringify as stringifyYaml } from "yaml";
import {
  computeBundleHash,
  type EvidenceLedger,
  nextPrevHash,
  parseEvidenceLedger,
  testPathsIn,
} from "./lib/evidenceBundle";
import { parseFactCommand, type TemplateInvocation } from "./lib/factCommandTemplates";
import {
  type ParsedStaging,
  parseStaging,
  type StagedFact,
  serializeStaging,
} from "./lib/factsStaging";

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf-8").digest("hex");
}

export interface PromoteDeps {
  /** Executes ONLY allowlist-parsed invocations (argv arrays, no shell) — closes O8. */
  runInvocation(inv: TemplateInvocation): { ok: boolean; output: string };
  specSha(specPath: string): string;
  headSha(): string;
  now(): string;
  testFileShas(command: string): string[];
  /** ids already present in canonical .facts — used to keep promotion idempotent. */
  existingFactIds(): string[];
  /** The `.facts.evidence` ledger BEFORE this run (B2/A2-2 — shares nextPrevHash with
   * facts-promote.ts). Optional/omittable: defaults to an empty ledger, so existing
   * PromoteDeps literals that predate this field keep working unchanged. */
  existingEvidenceLedger?(): EvidenceLedger;
}

export interface PromotedFact {
  label: string;
  id: string;
  command: string;
  tags: string[];
  evidence: {
    bundle_hash: string;
    promoted_at: string;
    promoted_by: "facts-bot[bot]";
    spec_sha: string;
    code_sha: string;
    test_file_shas: string[];
    red_evidence_sha: "ci-reverify";
    green_evidence_sha: string;
    prev_hash: string;
  };
}

export interface PromoteResult {
  promoted: PromotedFact[];
  failed: { id: string; output: string }[];
  /** Commands that did not parse against the repo-owned template allowlist — never executed. */
  needsReview: { id: string; reason: string }[];
  remainingStaging: ParsedStaging;
}

export function promoteAll(parsed: ParsedStaging, deps: PromoteDeps): PromoteResult {
  const promoted: PromotedFact[] = [];
  const failed: { id: string; output: string }[] = [];
  const needsReview: { id: string; reason: string }[] = [];
  const remaining: StagedFact[] = [];
  const alreadyPromoted = new Set(deps.existingFactIds());
  const promotedAt = deps.now();
  // B2/A2-2: a local, mutable copy — chains prev_hash across MULTIPLE facts promoted in
  // the SAME CI run (not just against the pre-existing on-disk ledger), via the same
  // order-preserving selection as facts-promote.ts (nextPrevHash/selectPredecessor).
  const ledger: EvidenceLedger = new Map(deps.existingEvidenceLedger?.() ?? []);
  for (const entry of parsed.entries) {
    // Idempotency: a fact already in canonical .facts is cleaned out of staging,
    // never re-promoted (no duplicate canonical entry on a re-run/crash-retry).
    if (alreadyPromoted.has(entry.id)) {
      continue;
    }
    const invocation = parseFactCommand(entry.command);
    if (invocation === null) {
      needsReview.push({
        id: entry.id,
        reason: `command does not match any repo-owned template — needs human review, not executed: ${entry.command}`,
      });
      remaining.push(entry);
      continue;
    }
    const run = deps.runInvocation(invocation);
    if (!run.ok) {
      failed.push({ id: entry.id, output: run.output });
      remaining.push(entry);
      continue;
    }
    const promotedTags = entry.tags.map((tag) => (tag === "spec" ? "implemented" : tag));
    const testFileShas = deps.testFileShas(entry.command);
    const greenEvidenceSha = sha256(run.output);
    const bundleHash = computeBundleHash({
      label: entry.label,
      id: entry.id,
      command: entry.command,
      tags: promotedTags,
      test_file_shas: testFileShas,
      red_evidence_sha: "ci-reverify",
      green_evidence_sha: greenEvidenceSha,
    });
    const evidence: PromotedFact["evidence"] = {
      bundle_hash: bundleHash,
      promoted_at: promotedAt,
      promoted_by: "facts-bot[bot]",
      spec_sha: deps.specSha(entry.spec),
      code_sha: deps.headSha(),
      test_file_shas: testFileShas,
      red_evidence_sha: "ci-reverify",
      green_evidence_sha: greenEvidenceSha,
      prev_hash: nextPrevHash(ledger, entry.id),
    };
    ledger.set(entry.id, evidence);
    promoted.push({
      label: entry.label,
      id: entry.id,
      command: entry.command,
      tags: promotedTags,
      evidence,
    });
  }
  return { promoted, failed, needsReview, remainingStaging: { ...parsed, entries: remaining } };
}

// Real-dependency I/O shell. Runs only when invoked directly (CI bot context).
function realDeps(cwd: string): PromoteDeps {
  return {
    runInvocation(inv) {
      // argv array only — the command string never reaches a shell (closes O8).
      try {
        const output = execFileSync(inv.argv[0], inv.argv.slice(1), {
          cwd: inv.cwd ? resolve(cwd, inv.cwd) : cwd,
          encoding: "utf-8",
          stdio: ["ignore", "pipe", "pipe"],
          maxBuffer: 32 * 1024 * 1024,
        });
        return { ok: true, output };
      } catch (error: any) {
        const output = `${error.stdout?.toString() ?? ""}${error.stderr?.toString() ?? ""}`;
        return { ok: false, output };
      }
    },
    specSha(specPath) {
      // argv array (no shell) — specPath is untrusted staging data; never build a shell string.
      try {
        return execFileSync("git", ["log", "-1", "--format=%H", "--", specPath], {
          cwd,
          encoding: "utf-8",
        }).trim();
      } catch {
        return "";
      }
    },
    headSha() {
      try {
        return execFileSync("git", ["rev-parse", "HEAD"], { cwd, encoding: "utf-8" }).trim();
      } catch {
        return "";
      }
    },
    now() {
      return new Date().toISOString();
    },
    testFileShas(command) {
      const shas: string[] = [];
      for (const path of testPathsIn(command)) {
        try {
          shas.push(sha256(readFileSync(resolve(cwd, path), "utf-8")));
        } catch {
          // unreadable test file -> omit its sha (spec-staging-lint catches missing files pre-merge)
        }
      }
      return shas;
    },
    existingFactIds() {
      const factsPath = resolve(cwd, ".facts");
      if (!existsSync(factsPath)) return [];
      // .facts is markdown-with-yaml-sections; a line-anchored id: scan is robust to the mix.
      const ids: string[] = [];
      const re = /^\s*id:\s*(\S+)\s*$/gm;
      const content = readFileSync(factsPath, "utf-8");
      let m: RegExpExecArray | null;
      while ((m = re.exec(content)) !== null) ids.push(m[1]);
      return ids;
    },
    existingEvidenceLedger() {
      const evidencePath = resolve(cwd, ".facts.evidence");
      if (!existsSync(evidencePath)) return new Map();
      return parseEvidenceLedger(readFileSync(evidencePath, "utf-8"));
    },
  };
}

// Upstream-compatible 4-key entry: flow-style tags (upstream drops block-style
// tag sequences) and folding disabled (wrapped label continuations read as
// unknown keys) — same emission discipline as facts-migrate-evidence.ts.
function stringifyFactEntry(p: PromotedFact): string {
  const doc = new Document([{ label: p.label, id: p.id, command: p.command, tags: p.tags }]);
  const tagsNode = doc.getIn([0, "tags"], true) as { flow?: boolean } | undefined;
  if (tagsNode) tagsNode.flow = true;
  return doc.toString({ lineWidth: 0 });
}

if (import.meta.main) {
  const cwd = process.cwd();
  const STAGING = resolve(cwd, ".facts.staging");
  const FACTS = resolve(cwd, ".facts");
  const EVIDENCE = resolve(cwd, ".facts.evidence");

  const parsed = parseStaging(readFileSync(STAGING, "utf-8"));
  const { promoted, failed, needsReview, remainingStaging } = promoteAll(parsed, realDeps(cwd));

  if (promoted.length > 0) {
    // Sidecar merge FIRST: a crash before .facts lands means the re-run re-promotes
    // (id not yet canonical) and overwrites the same sidecar key — evidence is never lost.
    const existing: EvidenceLedger = existsSync(EVIDENCE)
      ? parseEvidenceLedger(readFileSync(EVIDENCE, "utf-8"))
      : new Map();
    for (const p of promoted) existing.set(p.id, p.evidence);
    const sidecarDoc = `# Layer-H evidence sidecar (D2, spec 2026-07-04). Written ONLY by the\n# sanctioned facts scripts; protected by protect-facts hooks like .facts itself.\n${stringifyYaml(
      { "schema-version": 1, evidence: existing },
    )}`;
    writeFileSync(`${EVIDENCE}.tmp`, sidecarDoc);
    renameSync(`${EVIDENCE}.tmp`, EVIDENCE);

    // Atomic append of upstream-clean 4-key entries to .facts (temp-file + rename).
    const factsContent = existsSync(FACTS) ? readFileSync(FACTS, "utf-8") : "";
    const head = factsContent.trimEnd();
    const entries = promoted.map(stringifyFactEntry).join("");
    const newFacts = `${head}${head ? "\n\n" : ""}${entries}`;
    writeFileSync(`${FACTS}.tmp`, newFacts);
    renameSync(`${FACTS}.tmp`, FACTS);
  }

  // Atomic rewrite of staging — only when entries actually left staging (promoted or
  // deduped). Skipping the no-op write avoids re-triggering this push-on-.facts.staging
  // workflow with a commit that lacks [skip ci]. .facts is written first: with the
  // idempotency guard above, a crash between the two renames self-heals on the next run
  // (the re-promotion is deduped) rather than losing a promotion.
  if (remainingStaging.entries.length !== parsed.entries.length) {
    writeFileSync(`${STAGING}.tmp`, serializeStaging(remainingStaging));
    renameSync(`${STAGING}.tmp`, STAGING);
  }

  const failureDetails = [
    ...failed.map((f) => `### ${f.id}\n\n\`\`\`\n${f.output.slice(0, 2000)}\n\`\`\``),
    ...needsReview.map((n) => `### ${n.id} (needs human review)\n\n${n.reason}`),
  ].join("\n\n");

  const ghOutput = process.env.GITHUB_OUTPUT;
  if (ghOutput) {
    let block = `promoted=${promoted.length}\nfailed=${failed.length}\nneeds_review=${needsReview.length}\n`;
    if (failed.length > 0 || needsReview.length > 0) {
      block += `failure_details<<__FACTS_EOF__\n${failureDetails}\n__FACTS_EOF__\n`;
    }
    appendFileSync(ghOutput, block);
  }

  for (const f of failed) {
    console.error(`FAILED re-verification: ${f.id}`);
    console.error(f.output);
  }
  for (const n of needsReview) {
    console.error(`NEEDS REVIEW (not executed): ${n.id} — ${n.reason}`);
  }
  console.log(
    `Promoted ${promoted.length} fact(s), ${failed.length} failed re-verification, ${needsReview.length} need review.`,
  );
}
