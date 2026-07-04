#!/usr/bin/env bun
/**
 * D3 (spec 2026-07-04, closes O10): remove exactly one staged entry from
 * `.facts.staging`, atomically, staging-file-only. Behavior is driven
 * red-first by tests/tier5/phase7-hardening.test.ts.
 */

import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { stringify as stringifyYaml } from "yaml";
import { parseStaging, serializeStaging } from "./lib/factsStaging";

const STAGING = resolve(process.cwd(), ".facts.staging");
const FACTS = resolve(process.cwd(), ".facts");

function fail(message: string): never {
  console.error(`ERROR: ${message}`);
  process.exit(1);
}

const id = process.argv[2];
if (!id) fail("usage: bun run facts:unstage <id>");

const factsContent = existsSync(FACTS) ? readFileSync(FACTS, "utf-8") : "";
if (factsContent.includes(`id: ${id}`)) {
  fail(
    `fact '${id}' exists in .facts — removing promoted facts is facts:demote's job, not unstage's`,
  );
}

const parsed = parseStaging(readFileSync(STAGING, "utf-8"));
const index = parsed.entries.findIndex((entry) => entry.id === id);
if (index === -1) fail(`no staged fact with id '${id}' in .facts.staging — nothing written`);
const [removed] = parsed.entries.splice(index, 1);

const tmp = `${STAGING}.tmp`;
writeFileSync(tmp, serializeStaging(parsed));
renameSync(tmp, STAGING);

console.log(
  `Unstaged fact '${id}' from .facts.staging — removed entry (audit echo):\n${stringifyYaml([removed])}`,
);
