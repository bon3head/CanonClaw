import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { parseFacts, lifecycleOf, type Fact } from "./lib/parseFacts";

/**
 * Recompute Facts Baselines
 *
 * Logic:
 * 1. Parse .facts file via the shared scripts/lib/parseFacts.ts module.
 * 2. Calculate counts (implemented, spec, draft, untagged) per section.
 * 3. Update managed blocks in baseline files.
 *
 * The parser lives in scripts/lib/parseFacts.ts so this script and
 * scripts/facts_driven_tests.ts share a single definition of "what is an
 * @implemented fact" — see spec docs/superpowers/specs/2026-05-24-facts-driven-tests.md §5.1.
 */

const FACTS_PATH = resolve(".facts");
const TARGET_FILES = [
  resolve("docs/prompts-and-agent-specs/FACTS_STATE_BASELINE.md"),
  resolve("docs/prompts-and-agent-specs/PROJECT_ORGANIZATION_CHECKPOINT.md"),
];

const CHECK_MODE = process.argv.includes("--check");

interface Stats {
  implemented: number;
  spec: number;
  draft: number;
  untagged: number;
  total: number;
}

function uniqueSections(facts: Fact[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const f of facts) {
    if (!seen.has(f.section)) {
      seen.add(f.section);
      out.push(f.section);
    }
  }
  return out;
}

function calculateStats(facts: Fact[]): Stats {
  const stats: Stats = { implemented: 0, spec: 0, draft: 0, untagged: 0, total: facts.length };
  for (const f of facts) {
    const lc = lifecycleOf(f);
    if (lc === "implemented") stats.implemented++;
    else if (lc === "spec") stats.spec++;
    else if (lc === "draft") stats.draft++;
    else stats.untagged++;
  }
  return stats;
}

function generateDistributionTable(stats: Stats): string {
  return `| Lifecycle | Count |
| :--- | :--- |
| @implemented | ${stats.implemented} |
| @spec | ${stats.spec} |
| @draft | ${stats.draft} |
| untagged | ${stats.untagged} |
| **TOTAL** | **${stats.total}** |`;
}

function generateSubsystemTable(facts: Fact[], sections: string[]): string {
  const tableRows = sections.map((section) => {
    const sectionFacts = facts.filter((f) => f.section === section);
    const s = calculateStats(sectionFacts);
    const dist: string[] = [];
    if (s.implemented) dist.push(`${s.implemented} impl`);
    if (s.spec) dist.push(`${s.spec} spec`);
    if (s.draft) dist.push(`${s.draft} draft`);
    if (s.untagged) dist.push(`${s.untagged} untagged`);

    return `| ${section} | ${s.total} | ${dist.join(", ")} |`;
  });

  return `| Section | Count | Distribution |
| :--- | :--- | :--- |
${tableRows.join("\n")}`;
}

function updateFile(filePath: string, sections: Record<string, string>) {
  if (!existsSync(filePath)) {
    console.warn(`File not found: ${filePath}`);
    return false;
  }

  let content = readFileSync(filePath, "utf-8");
  let modified = false;

  for (const [id, newContent] of Object.entries(sections)) {
    const beginMarker = `<!-- FACTS-AUTO:BEGIN ${id} -->`;
    const endMarker = `<!-- FACTS-AUTO:END ${id} -->`;

    const startIndex = content.indexOf(beginMarker);
    const endIndex = content.indexOf(endMarker);

    if (startIndex === -1 || endIndex === -1) {
      if (startIndex !== endIndex) {
        console.error(`Malformed markers for ${id} in ${filePath}`);
        process.exit(1);
      }
      continue;
    }

    const before = content.substring(0, startIndex + beginMarker.length);
    const after = content.substring(endIndex);
    const currentBlock = content.substring(startIndex + beginMarker.length, endIndex).trim();

    if (currentBlock !== newContent.trim()) {
      if (CHECK_MODE) {
        console.log(`\x1b[31m[DRIFT]\x1b[0m Managed block '${id}' is out of sync in ${filePath}`);
        modified = true;
      } else {
        console.log(`\x1b[32m[UPDATE]\x1b[0m Syncing '${id}' in ${filePath}`);
        content = `${before}\n\n${newContent.trim()}\n\n${after}`;
        modified = true;
      }
    }
  }

  if (modified && !CHECK_MODE) {
    writeFileSync(filePath, content, "utf-8");
  } else if (modified && CHECK_MODE) {
    // Strictly read-only: no writeFileSync call here.
  }
  return modified;
}

function main() {
  if (!existsSync(FACTS_PATH)) {
    console.error(`\x1b[31mError:\x1b[0m Facts file not found at ${FACTS_PATH}`);
    process.exit(1);
  }

  if (CHECK_MODE) {
    console.log("🔍 Running in CHECK MODE (Read-only)...");
  }

  const content = readFileSync(FACTS_PATH, "utf-8");
  const facts = parseFacts(content, FACTS_PATH);
  const sections = uniqueSections(facts);
  const globalStats = calculateStats(facts);

  const distributionTable = generateDistributionTable(globalStats);
  const subsystemTable = generateSubsystemTable(facts, sections);
  const summaryBlock = `**Total Facts:** ${globalStats.total} (@impl: ${globalStats.implemented}, @spec: ${globalStats.spec}, untagged: ${globalStats.untagged})`;

  let totalDrift = false;

  for (const file of TARGET_FILES) {
    const drift = updateFile(file, {
      LIFECYCLE_DISTRIBUTION: distributionTable,
      SUBSYSTEM_SUMMARY: subsystemTable,
      SUMMARY: summaryBlock,
    });
    if (drift) totalDrift = true;
  }

  if (CHECK_MODE && totalDrift) {
    console.error("\n\x1b[31m❌ FAILURE:\x1b[0m Baseline docs are out of sync with .facts. No files were modified.");
    console.log("👉 Run '\x1b[36mbun run facts:sync\x1b[0m' to update your documentation.");
    process.exit(1);
  } else if (CHECK_MODE) {
    console.log("\n\x1b[32m✅ SUCCESS:\x1b[0m Baseline docs are perfectly in sync. No files were modified.");
  } else if (totalDrift) {
    console.log("\n\x1b[32m✅ DONE:\x1b[0m Baselines updated successfully.");
  } else {
    console.log("\n\x1b[32m✅ DONE:\x1b[0m No changes needed; baselines already in sync.");
  }
}

main();
