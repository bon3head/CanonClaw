import { existsSync } from "node:fs";
import { copyFile, mkdir, readdir, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { ingestMdxBook, type IngestedBook } from "./ingest-mdx";
import { ingestMarkerBookIfPresent, type SplitOptions } from "./split-book";

/**
 * The PDF books marker converts, keyed by the filename marker derives from the PDF.
 *
 * `split` tells the splitter how to recover the book's chapters. System Design Interview numbers
 * its own (`CHAPTER 1: ...`), so it needs nothing. DDIA prints chapter titles as plain headings
 * that are typographically identical to its section headings — nothing in the converted markdown
 * distinguishes "Replication" (chapter 5) from "Leaders and Followers" (a section inside it), so
 * the 12 printed chapter titles are declared here, in print order.
 */
const PDF_BOOKS: Array<{
  id: string;
  title: string;
  author: string;
  domain: string;
  markerName: string;
  split?: SplitOptions;
}> = [
  {
    id: "ddia",
    title: "Designing Data-Intensive Applications",
    author: "Martin Kleppmann",
    domain: "distributed-systems",
    markerName: "Designing Data Intensive Applications by Martin Kleppmann",
    split: {
      chapterTitles: [
        "Reliable, Scalable, and Maintainable Applications",
        "Data Models and Query Languages",
        "Storage and Retrieval",
        "Encoding and Evolution",
        "Replication",
        "Partitioning",
        "Transactions",
        "The Trouble with Distributed Systems",
        "Consistency and Consensus",
        "Batch Processing",
        "Stream Processing",
        "The Future of Data Systems",
      ],
      endAt: "Glossary",
    },
  },
  {
    id: "system-design-xu",
    title: "System Design Interview",
    author: "Alex Xu",
    domain: "system-design",
    markerName: "System Design Interview by Alex Xu",
  },
  {
    id: "paper-reflexion",
    title: "Reflexion: Language Agents with Verbal Reinforcement Learning",
    author: "Shinn et al.",
    domain: "agent-systems",
    markerName: "Reflexion--Shinn_et_al_2023_arXiv_2303_11366_NeurIPS_2023",
  },
  {
    id: "paper-memgpt",
    title: "MemGPT: Towards LLMs as Operating Systems",
    author: "Packer et al.",
    domain: "agent-systems",
    markerName: "MemGPT-Virtual_Context_Management--Packer_et_al_2023_arXiv_2310_08560",
  },
  {
    id: "paper-tot",
    title: "Tree of Thoughts: Deliberate Problem Solving with Large Language Models",
    author: "Yao et al.",
    domain: "agent-systems",
    markerName: "Tree_of_Thoughts_ToT--Yao_et_al_2023_arXiv_2305_10601",
  },
  {
    id: "paper-coala",
    title: "Cognitive Architectures for Language Agents (CoALA)",
    author: "Sumers et al.",
    domain: "agent-systems",
    markerName: "Cognitive_Architectures_for_Language_Agents_CoALA--Sumers_et_al_2023_arXiv_2309_02427",
  },
  {
    id: "paper-llm-survey",
    title: "A Survey on LLM-based Autonomous Agents",
    author: "Wang et al.",
    domain: "agent-systems",
    markerName: "A_Survey_on_LLM-based_Autonomous_Agents--Wang_et_al_2023_arXiv_2308_11432",
  },
  {
    id: "paper-autogen",
    title: "AutoGen: Enabling Next-Gen LLM Applications via Multi-Agent Conversation",
    author: "Wu et al.",
    domain: "agent-systems",
    markerName: "AutoGen_Multi-Agent_Conversation--Wu_et_al_2023_arXiv_2308_08155",
  },
  {
    id: "paper-swe-agent",
    title: "SWE-agent: Agent-Computer Interfaces Enable Automated Software Engineering",
    author: "Yang et al.",
    domain: "agent-systems",
    markerName: "SWE-agent_Agent-Computer_Interfaces--Yang_et_al_2024_NeurIPS_2024",
  },
  {
    id: "paper-react",
    title: "ReAct: Synergizing Reasoning and Acting in Language Models",
    author: "Yao et al.",
    domain: "agent-systems",
    markerName: "ReAct--Yao_et_al_2022_arXiv_2210_03629_ICLR_2023",
  },
  {
    id: "paper-awm",
    title: "Agent Workflow Memory",
    author: "Wang et al.",
    domain: "agent-systems",
    markerName: "Agent_Workflow_Memory_AWM--Wang_et_al_2024_arXiv_2409_07429",
  },
];

export interface BuildCorpusOptions {
  corpusDir: string;
  /** Gentleman Programming Book MDX source dir. */
  gentlemanSrc: string;
  /** SDE roadmap checkout root. */
  roadmapSrc: string;
  /** Dir marker_single wrote converted books into. */
  markerDir: string;
}

/** Copy every plain .md in the roadmap checkout into one corpus book, one chapter per file. */
async function ingestRoadmap(roadmapSrc: string, corpusDir: string): Promise<IngestedBook> {
  const book = {
    id: "sde-roadmap",
    title: "SDE Interview and Prep Roadmap",
    author: "aasthas2022",
    domain: "interview-prep",
  };

  const bookDir = join(corpusDir, book.id);
  await mkdir(bookDir, { recursive: true });

  const entries = await readdir(roadmapSrc, { recursive: true, withFileTypes: true });

  let chapterCount = 0;
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
    const chapter = basename(entry.name, ".md").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    await copyFile(join(entry.parentPath, entry.name), join(bookDir, `${chapter}.md`));
    chapterCount += 1;
  }

  return { ...book, chapterCount };
}

export async function resolveMarkerOutputDir(
  rawsDir: string,
  markerName: string
): Promise<string> {
  const { exists } = await import("node:fs/promises");
  const candidates = [
    join(rawsDir, markerName),
    join(rawsDir, markerName.toLowerCase().replace(/--/g, "_")),
    join(rawsDir, markerName.replace(/[^a-zA-Z0-9_-]/g, "_").replace(/_+/g, "_")),
  ];
  for (const candidate of candidates) {
    if (await exists(candidate)) return candidate;
  }

  if (await exists(rawsDir)) {
    const { readdir } = await import("node:fs/promises");
    const entries = await readdir(rawsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const candidateMd = join(rawsDir, entry.name, `${markerName}.md`);
        if (await exists(candidateMd)) {
          return join(rawsDir, entry.name);
        }
      }
    }
  }

  throw new Error(
    `Marker output dir not found for "${markerName}". Tried:\n` +
    candidates.map(c => `  ${c}`).join("\n")
  );
}

export async function buildCorpus(options: BuildCorpusOptions): Promise<IngestedBook[]> {
  const { corpusDir, gentlemanSrc, markerDir } = options;
  await mkdir(corpusDir, { recursive: true });

  const books: IngestedBook[] = [];

  if (existsSync(gentlemanSrc)) {
    books.push(
      await ingestMdxBook(gentlemanSrc, corpusDir, {
        id: "gentleman",
        title: "Gentleman Programming Book",
        author: "Alan Buscaglia",
        domain: "software-architecture",
      }),
    );
  }

  if (existsSync(options.roadmapSrc)) {
    const roadmap = await ingestRoadmap(options.roadmapSrc, corpusDir);
    if (roadmap.chapterCount > 0) books.push(roadmap);
  }

  for (const { markerName, split, ...book } of PDF_BOOKS) {
    let ingested: IngestedBook | null = null;
    try {
      const resolvedDir = await resolveMarkerOutputDir(markerDir, markerName);
      ingested = await ingestMarkerBookIfPresent(
        join(resolvedDir, `${markerName}.md`),
        corpusDir,
        book,
        split,
      );
    } catch {
      // resolveMarkerOutputDir threw — markerName not present in this MARKER_DIR run
    }

    if (ingested) {
      books.push(ingested);
    } else {
      // Preserve existing corpus entry if the book was already ingested in a prior run
      const existingDir = join(corpusDir, book.id);
      if (existsSync(existingDir)) {
        const entries = await readdir(existingDir, { withFileTypes: true });
        const chapterCount = entries.filter(
          (e) => e.isFile() && e.name.endsWith(".md")
        ).length;
        books.push({ ...book, chapterCount });
      }
    }
  }

  await writeFile(join(corpusDir, "manifest.json"), `${JSON.stringify({ books }, null, 2)}\n`);

  return books;
}
