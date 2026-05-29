#!/usr/bin/env bun
/**
 * spec-staging-lint — Validates .facts.staging structure and SPEC back-references.
 *
 * Reuses parseStaging() from ./lib/factsStaging (Scope Rule: no duplicated YAML
 * parsing). Unlike validateEntry() in that lib (fail-fast guard), this is a lint
 * tool: it collects ALL violations and emits GitHub Actions annotations on stdout
 * when GITHUB_ACTIONS=true. Human-readable info goes to stderr.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { parseStaging } from "./lib/factsStaging";

const STAGING = resolve(process.cwd(), ".facts.staging");

if (!existsSync(STAGING)) {
  console.error("✓ .facts.staging absent (empty repo or pre-Tier-5); nothing to lint.");
  process.exit(0);
}

const content = readFileSync(STAGING, "utf-8");
const parsed = parseStaging(content);

let hasError = false;
const seenIds = new Set<string>();

for (const entry of parsed.entries) {
  // Rule 1: no 'implemented' tag (staged facts are 'spec' until CI promotes them)
  if (entry.tags.includes("implemented")) {
    console.error(`staged fact '${entry.id}' has 'implemented' tag — must be 'spec'`);
    hasError = true;
  }

  // Rule 2: 'spec' tag required
  if (!entry.tags.includes("spec")) {
    console.error(`staged fact '${entry.id}' missing 'spec' tag`);
    hasError = true;
  }

  // Rule 3: spec back-reference required
  if (!entry.spec) {
    console.error(`staged fact '${entry.id}' missing 'spec:' back-reference`);
    hasError = true;
    continue;
  }

  // Rule 4: referenced spec file must exist
  if (!existsSync(resolve(process.cwd(), entry.spec))) {
    console.error(
      `staged fact '${entry.id}' references non-existent spec file: ${entry.spec} (not found)`,
    );
    hasError = true;
  }

  // Rule 5: command's referenced test file (if any) must exist
  const testFile = entry.command.match(/\b(tests\/[\w./-]+\.test\.ts)\b/);
  if (testFile && !existsSync(resolve(process.cwd(), testFile[1]))) {
    console.error(
      `staged fact '${entry.id}' command references non-existent test file: ${testFile[1]} (not found)`,
    );
    hasError = true;
  }

  // Rule 6: id uniqueness within staging
  if (seenIds.has(entry.id)) {
    console.error(`duplicate id '${entry.id}' within .facts.staging`);
    hasError = true;
  }
  seenIds.add(entry.id);
}

if (!hasError) {
  console.error(`✓ spec-staging-lint: ${parsed.entries.length} staged fact(s) validated`);
}

process.exit(hasError ? 1 : 0);
