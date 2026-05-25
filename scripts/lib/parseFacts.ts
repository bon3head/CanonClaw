/**
 * Shared .facts parser. Used by:
 *   - scripts/recompute_facts_baselines.ts  (regenerate baseline docs)
 *   - scripts/facts_driven_tests.ts         (per-fact CI enforcement)
 *
 * Contract: see docs/superpowers/specs/2026-05-24-facts-driven-tests.md §5.1.
 *
 * Shape A: YAML-like mapping starting `- label: ...` with `id:`, `command:`,
 *          and `tags:` on subsequent indented lines.
 * Shape B: prose line starting `- ` ending in one of `@draft|@spec|@implemented`.
 */

export interface Fact {
  /** Section header path (e.g., "ash stage 2.4 — sha-256 payload binding"). */
  section: string;
  /** Verbatim label string, before any tag stripping. */
  label: string;
  /** Explicit `id:` field if present, else undefined. */
  id?: string;
  /** Verbatim `command:` string, may include `cd ... && ...` chains. Undefined if missing. */
  command?: string;
  /** Tag list, lowercased and deduplicated. Includes lifecycle + project tags. */
  tags: string[];
  /** "A" for YAML mapping, "B" for prose. */
  shape: "A" | "B";
  /** 1-based line number of the `- ` line (the fact's leading line). */
  line: number;
  /** Absolute path to the .facts file being parsed. */
  file: string;
}

const LIFECYCLE_TAGS = new Set(["draft", "spec", "implemented"]);

/**
 * Parse a `.facts` file's content into a typed Fact[].
 *
 * @param content  Full text of the .facts file (CRLF or LF).
 * @param filePath Absolute path; stored on each Fact for downstream reporting.
 */
export function parseFacts(content: string, filePath: string): Fact[] {
  const lines = content.split(/\r?\n/);
  const facts: Fact[] = [];
  let currentSection = "Root";
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i] ?? "";
    const line = raw.trim();

    // Section header — captures `# Header`, `## Header`, `### Header`, etc.
    const headerMatch = /^#{1,6}\s+(.+?)\s*$/.exec(line);
    if (headerMatch) {
      currentSection = headerMatch[1]!;
      i++;
      continue;
    }

    // Skip empty lines.
    if (line === "") {
      i++;
      continue;
    }

    // Fact start — must begin with `- `
    if (!line.startsWith("- ")) {
      i++;
      continue;
    }

    const factLine = i + 1; // 1-based

    // Shape A detection: the leading line is `- label: <...>`
    const shapeAMatch = /^- label:\s*(.*)$/.exec(line);
    if (shapeAMatch) {
      const label = shapeAMatch[1] ?? "";
      let id: string | undefined;
      let command: string | undefined;
      let tags: string[] = [];

      // Consume subsequent indented lines until the next fact / section / dedent.
      let j = i + 1;
      while (j < lines.length) {
        const next = lines[j] ?? "";
        const nextTrim = next.trim();
        // Stop at the next fact (`- ` at column 0).
        if (/^- /.test(next)) break;
        // Stop at a section header line.
        if (/^#{1,6}\s/.test(nextTrim)) break;
        // Stop at a non-indented, non-blank line (de-indent → fact ended).
        if (nextTrim !== "" && !/^\s+/.test(next)) break;
        // Blank line: continue scanning; YAML continuation may resume after blanks.
        if (nextTrim === "") {
          j++;
          continue;
        }
        const idMatch = /^id:\s*(.+)$/.exec(nextTrim);
        const cmdMatch = /^command:\s*(.+)$/.exec(nextTrim);
        const tagsMatch = /^tags:\s*\[(.*)\]\s*$/.exec(nextTrim);
        if (idMatch) id = idMatch[1]!.trim();
        else if (cmdMatch) command = stripQuotes(cmdMatch[1]!.trim());
        else if (tagsMatch) tags = parseTagList(tagsMatch[1]!);
        j++;
      }

      facts.push({
        section: currentSection,
        label,
        id,
        command,
        tags: normalizeTags(tags),
        shape: "A",
        line: factLine,
        file: filePath,
      });
      i = j;
      continue;
    }

    // Shape B detection: prose `- <text>` with optional `@<lifecycle>` suffix.
    // The lifecycle suffix is required by FACT_AUTHORING_GUIDE §2 going forward,
    // but legacy entries in sections like `## domain` and `## existing stack
    // ground truth` are untagged definitional prose — count them with no
    // lifecycle tag rather than silently dropping them.
    const shapeBWithLifecycle = /^- (.+?)\s+@(draft|spec|implemented)\s*$/.exec(line);
    if (shapeBWithLifecycle) {
      facts.push({
        section: currentSection,
        label: shapeBWithLifecycle[1]!,
        id: undefined,
        command: undefined,
        tags: normalizeTags([shapeBWithLifecycle[2]!]),
        shape: "B",
        line: factLine,
        file: filePath,
      });
      i++;
      continue;
    }

    // Untagged Shape B prose — `- <text>` with no `@lifecycle` suffix and not
    // matching `- label:` (Shape A). Treated as a Shape B fact with empty tags;
    // shows up as `untagged` in the lifecycle distribution.
    const shapeBPlain = /^- (.+)$/.exec(line);
    if (shapeBPlain) {
      facts.push({
        section: currentSection,
        label: shapeBPlain[1]!.trim(),
        id: undefined,
        command: undefined,
        tags: [],
        shape: "B",
        line: factLine,
        file: filePath,
      });
      i++;
      continue;
    }

    // Unrecognized `- ` line (defensive — should not be reachable). Skip.
    i++;
  }

  return facts;
}

function parseTagList(inner: string): string[] {
  return inner
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
}

function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tags) {
    const lower = t.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      out.push(lower);
    }
  }
  return out;
}

function stripQuotes(value: string): string {
  // Handle `command: '...'` and `command: "..."` by stripping a single outer pair.
  if (value.length >= 2) {
    const first = value[0];
    const last = value[value.length - 1];
    if ((first === "'" && last === "'") || (first === '"' && last === '"')) {
      return value.slice(1, -1);
    }
  }
  return value;
}

/** Convenience helper for the lifecycle-tag check used by callers. */
export function lifecycleOf(fact: Fact): "draft" | "spec" | "implemented" | undefined {
  for (const t of fact.tags) {
    if (LIFECYCLE_TAGS.has(t)) return t as "draft" | "spec" | "implemented";
  }
  return undefined;
}
