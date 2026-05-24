import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Recompute Facts Baselines
 * 
 * Logic:
 * 1. Parse .facts file.
 * 2. Calculate counts (implemented, spec, draft, untagged) per section.
 * 3. Update managed blocks in baseline files.
 */

const FACTS_PATH = resolve(".facts");
const TARGET_FILES = [
  resolve("docs/prompts-and-agent-specs/FACTS_STATE_BASELINE.md"),
  resolve("docs/prompts-and-agent-specs/PROJECT_ORGANIZATION_CHECKPOINT.md"),
];

const CHECK_MODE = process.argv.includes("--check");

interface Fact {
  id: string;
  label: string;
  tags: string[];
  section: string;
}

interface Stats {
  implemented: number;
  spec: number;
  draft: number;
  untagged: number;
  total: number;
}

function parseFacts(content: string): { facts: Fact[]; sections: string[] } {
  const facts: Fact[] = [];
  const sections: string[] = [];
  let currentSection = "Root";

  const lines = content.split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();

    // Section header
    if (line.startsWith("#")) {
      currentSection = line.replace(/^#+\s*/, "").trim();
      if (!sections.includes(currentSection)) {
        sections.push(currentSection);
      }
      i++;
      continue;
    }

    // List item (Fact)
    if (line.startsWith("- ")) {
      let label = "";
      let id = "";
      let tags: string[] = [];
      
      // Basic heuristic for Shape B (prose facts with @tags)
      if (!line.includes("  label:") && !line.includes("  id:")) {
        label = line.replace(/^- /, "").trim();
        // Extract @tags
        const tagMatches = label.match(/@(\w+)/g);
        if (tagMatches) {
          tags = tagMatches.map(t => t.substring(1));
          label = label.replace(/@\w+/g, "").trim();
        }
      } else {
        // Shape A (YAML-ish)
        let j = i;
        label = line.replace(/^- label:\s*/, "").trim();
        if (line.startsWith("- ")) {
           // check if it's the first line of a yaml block
           const firstLine = line.replace(/^- /, "");
           if (firstLine.startsWith("label:")) {
              label = firstLine.replace(/^label:\s*/, "").trim();
           } else {
              label = firstLine.trim();
           }
        }
        
        j++;
        while (j < lines.length && lines[j].startsWith("  ")) {
          const subLine = lines[j].trim();
          if (subLine.startsWith("id:")) id = subLine.replace(/^id:\s*/, "").trim();
          if (subLine.startsWith("tags:")) {
            const tagContent = subLine.replace(/^tags:\s*\[?/, "").replace(/\]?$/, "").trim();
            tags = tagContent.split(",").map(t => t.trim()).filter(t => t);
          }
          if (subLine.startsWith("label:")) label = subLine.replace(/^label:\s*/, "").trim();
          j++;
        }
        i = j - 1;
      }

      // Final mapping of tags to canonical lifecycle
      const finalTags: string[] = [];
      if (tags.includes("implemented")) finalTags.push("implemented");
      else if (tags.includes("spec")) finalTags.push("spec");
      else if (tags.includes("draft")) finalTags.push("draft");

      facts.push({
        id: id || `auto-${facts.length}`,
        label,
        tags: finalTags,
        section: currentSection
      });
    }
    i++;
  }

  return { facts, sections };
}

function calculateStats(facts: Fact[]): Stats {
  const stats: Stats = { implemented: 0, spec: 0, draft: 0, untagged: 0, total: facts.length };
  for (const f of facts) {
    if (f.tags.includes("implemented")) stats.implemented++;
    else if (f.tags.includes("spec")) stats.spec++;
    else if (f.tags.includes("draft")) stats.draft++;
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
  const tableRows = sections.map(section => {
    const sectionFacts = facts.filter(f => f.section === section);
    const s = calculateStats(sectionFacts);
    const dist = [];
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
        console.log(`[DRIFT] ${id} in ${filePath}`);
        modified = true;
      } else {
        console.log(`[UPDATE] ${id} in ${filePath}`);
        content = `${before}\n\n${newContent.trim()}\n\n${after}`;
        modified = true;
      }
    }
  }

  if (modified && !CHECK_MODE) {
    writeFileSync(filePath, content, "utf-8");
  }
  return modified;
}

function main() {
  if (!existsSync(FACTS_PATH)) {
    console.error(`Facts file not found at ${FACTS_PATH}`);
    process.exit(1);
  }

  const content = readFileSync(FACTS_PATH, "utf-8");
  const { facts, sections } = parseFacts(content);
  const globalStats = calculateStats(facts);

  const distributionTable = generateDistributionTable(globalStats);
  const subsystemTable = generateSubsystemTable(facts, sections);
  const summaryBlock = `**Total Facts:** ${globalStats.total} (@impl: ${globalStats.implemented}, @spec: ${globalStats.spec}, untagged: ${globalStats.untagged})`;

  let totalDrift = false;

  for (const file of TARGET_FILES) {
    const drift = updateFile(file, {
      LIFECYCLE_DISTRIBUTION: distributionTable,
      SUBSYSTEM_SUMMARY: subsystemTable,
      SUMMARY: summaryBlock
    });
    if (drift) totalDrift = true;
  }

  if (CHECK_MODE && totalDrift) {
    console.error("\n❌ Baseline docs are out of sync with .facts. Run 'bun run scripts/recompute_facts_baselines.ts' to update.");
    process.exit(1);
  } else if (CHECK_MODE) {
    console.log("✅ Baseline docs are in sync.");
  } else if (totalDrift) {
    console.log("✅ Baselines updated successfully.");
  } else {
    console.log("✅ No changes needed.");
  }
}

main();
