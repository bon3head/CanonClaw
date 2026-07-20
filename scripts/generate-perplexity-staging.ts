import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, join } from "node:path";

const WORKSPACE = "/home/justin/projects/CanonClaw";
const STAGING_DIR = join(WORKSPACE, "perplexity-space-staging");

// Read file utility (returns markdown representation)
function getFileMarkdown(filePath: string, label: string, truncateLines?: number): string {
  const absPath = filePath.startsWith("/") ? filePath : join(WORKSPACE, filePath);
  if (!existsSync(absPath)) {
    return `### Source: ${label} (${filePath})\n\n*File ` + `not found.*\n\n`;
  }
  try {
    const content = readFileSync(absPath, "utf-8");
    let text = content;
    let truncatedInfo = "";

    // Check line truncation first
    let lines = text.split("\n");
    if (truncateLines && lines.length > truncateLines) {
      truncatedInfo = `\n\n*... [Truncated ${lines.length - truncateLines} lines of content to keep file size small for Perplexity] ...*`;
      lines = lines.slice(0, truncateLines);
      text = lines.join("\n");
    }

    // Check total character truncation (max 100,000 chars to avoid massive files)
    const MAX_CHARS = 100000;
    if (text.length > MAX_CHARS) {
      truncatedInfo += `\n\n*... [Truncated ${text.length - MAX_CHARS} characters of content to keep file size small for Perplexity] ...*`;
      text = text.substring(0, MAX_CHARS);
    }

    const ext = filePath.split(".").pop() || "txt";
    const codeBlockLang = ext === "mdx" || ext === "md" ? "markdown" : ext;
    return `### Source: ${label} (\`${filePath}\`)\n\n\`\`\`${codeBlockLang}\n${text}${truncatedInfo}\n\`\`\`\n\n`;
  } catch (err: any) {
    return (
      `### Source: ${label} (\`${filePath}\`)\n\n*Error ` + `reading file: ${err.message}*\n\n`
    );
  }
}

const manifestEntries: Array<{ name: string; size: number; sha256: string; tags: string[] }> = [];

function writeStagingFile(filename: string, content: string, tags: string[] = ["documentation"]) {
  const destPath = join(STAGING_DIR, filename);
  writeFileSync(destPath, content, "utf-8");

  const hash = createHash("sha256").update(content).digest("hex");
  const size = Buffer.byteLength(content, "utf-8");
  manifestEntries.push({ name: filename, size, sha256: hash, tags });

  console.log(`Generated: ${filename} (${size} bytes) [Tags: ${tags.join(", ")}]`);
}

function getHeader(num: string, title: string, description: string): string {
  return `# ${num} — ${title}\n\n> **Metadata:** Generated automatically on ${new Date().toISOString()}\n> **Description:** ${description}\n\n---\n\n`;
}

function cleanAndSetupStaging() {
  console.log("Purging old staging files...");
  if (existsSync(STAGING_DIR)) {
    rmSync(STAGING_DIR, { recursive: true, force: true });
  }
  mkdirSync(STAGING_DIR, { recursive: true });
}

function generateDynamicFiles() {
  console.log("Generating dynamic code packages via Repomix and Git...");

  const gitHistoryPath = join(STAGING_DIR, "07-GIT-FULL-HISTORY.md");
  const gitDiffPath = join(STAGING_DIR, "08-GIT-DIFF-AND-CHANGELOG.md");

  execSync(`git status > ${gitHistoryPath} && git log -n 100 >> ${gitHistoryPath}`, {
    stdio: "inherit",
  });
  execSync(`git diff HEAD > ${gitDiffPath}`, { stdio: "inherit" });

  for (const name of ["07-GIT-FULL-HISTORY.md", "08-GIT-DIFF-AND-CHANGELOG.md"]) {
    const fullPath = join(STAGING_DIR, name);
    const content = readFileSync(fullPath, "utf-8");
    const hash = createHash("sha256").update(content).digest("hex");
    const size = statSync(fullPath).size;
    manifestEntries.push({ name, size, sha256: hash, tags: ["metadata", "git", "history"] });
  }

  const targets = [
    { file: "19-CODE-FACTSHEET-LAYERS.md", include: "src/ash-core/factsheet/**/*" },
    {
      file: "20-CODE-INFERENCE-ORCHESTRATION.md",
      include:
        "src/ash-core/inference/**/*,src/ash-core/orchestration/**/*,src/ash-core/dwm/**/*,src/ash-core/elasticity/**/*",
    },
    {
      file: "21-CODE-SAFETY-SECURITY-CORE.md",
      include:
        "src/ash-core/safety/**/*,src/ash-core/security/**/*,src/ash-core/isolation/**/*,src/ash-core/sandbox/**/*,src/ash-core/vault/**/*,src/ash-core/auth/**/*",
    },
    { file: "22-CODE-SCRIPTS-AND-TOOLS.md", include: "scripts/**/*" },
    { file: "24-CODE-TESTS-OVERVIEW.md", include: "tests/**/*" },
    { file: "25-CODE-DASHBOARD-UI.md", include: "dashboard-ui/**/*" },
    { file: "26-CODE-MEMORY-STACK.md", include: "src/ash-core/memory/**/*,src/ash-core/ko/**/*" },
  ];

  const repomixBase = `npx --yes repomix --style markdown --output`;
  for (const target of targets) {
    const outputPath = join(STAGING_DIR, target.file);
    execSync(`${repomixBase} ${outputPath} --include "${target.include}"`, { stdio: "inherit" });

    const content = readFileSync(outputPath, "utf-8");
    const hash = createHash("sha256").update(content).digest("hex");
    const size = statSync(outputPath).size;
    manifestEntries.push({
      name: target.file,
      size,
      sha256: hash,
      tags: ["source-code", "repomix-package"],
    });
  }
}

function writeManifest() {
  const manifestPath = join(STAGING_DIR, "00-MANIFEST.json");
  manifestEntries.sort((a, b) => a.name.localeCompare(b.name));
  writeFileSync(manifestPath, JSON.stringify(manifestEntries, null, 2), "utf-8");
  console.log(
    `Verifiable manifest generated at 00-MANIFEST.json containing ${manifestEntries.length} elements.`,
  );
}

async function main() {
  cleanAndSetupStaging();
  console.log("Starting consolidation script...");

  // File 01 — Project Overview
  const p01 =
    getHeader(
      "01",
      "CANONCLAW-PROJECT-OVERVIEW",
      "Main entry point and landscape summary for the CanonClaw project, its subprojects, core stack, and architecture.",
    ) +
    `## CanonClaw: The Free-API-First Agentic Harness

CanonClaw is an advanced agentic coding harness designed to operate with a cryptographically-linked **Agentic Fact Sheet** (\`.facts\`) and strict procedural enforcement via **Tier 5 / TDD-Guard**. The main objective is achieving categorical superiority over existing agents (like OpenClaw) by defeating common security failure classes (header spoofing, TOCTOU symlink swaps, audit tampering, egress exfiltration, runaway loops, token forgery).

### Architecture at a Glance
- **Inference Gateway (KAME):** Directs and rotates free inference pools (Cerebras, Groq, NVIDIA NIM, OpenRouter) to maintain 24/7/365 zero-cost execution with automatic rate-limit fallbacks.
- **Agentic Fact Sheet (\`.facts\`):** A tamper-evident cryptographic ledger that records verified assertions of codebase state. Any code modification not backed by a recorded fact is considered unverifiable.
- **TDD-Guard:** A zero-trust execution sandbox that forces test-driven development (TDD) cycles, making it impossible to bypass test suites or check in failing code.

### Sub-Projects Map
1. **SP1 (Agentic Fact Sheet):** Baseline completed. Implements confidence scoring, mutation testing, execution grounding, and test-first validation gates.
2. **SP2 (KAME Inference Gateway):** Stable. Rotates free inference pools with health metrics and rate-limiting guards.
3. **SP3 (Free-Offload Orchestration):** Active development. Bridges local execution sweeps to OpenRouter MCP servers and OpenCode agents.
4. **SP4 (Custom TUI/UI Dashboard):** Future track. High-fidelity visual dashboard and real-time swarm orchestration interface.

### Active Workspace Paths
- **WSL Path:** \`/home/justin/projects/CanonClaw\`
- **Windows Host Path:** \`\\\\wsl.localhost\\Ubuntu-24.04\\home\\justin\\projects\\CanonClaw\`
- **Keys & Secrets:** Rotated via \`C:\\_DEVELOPMENT\\.secret\\accs_n_keys_AI.txt\` (path referenced only; never read by the AI).
`;
  writeStagingFile("01-CANONCLAW-PROJECT-OVERVIEW.md", p01, ["architecture", "core-rules"]);

  // File 02 — Master Timeline & DoD
  const p02 =
    getHeader(
      "02",
      "MASTER-TIMELINE-AND-DOD",
      "Authoritative checklist of completed and pending items across the CanonClaw lifecycle.",
    ) + getFileMarkdown("docs/CANONCLAW_MASTER_TIMELINE.md", "Master Timeline & DoD");
  writeStagingFile("02-MASTER-TIMELINE-AND-DOD.md", p02);

  // File 03 — Architecture & Layers
  const p03 =
    getHeader(
      "03",
      "ARCHITECTURE-AND-LAYERS",
      "Deconstruction of CanonClaw's layers, Hexagonal design, and Clean Architecture validation rules.",
    ) +
    getFileMarkdown("docs/ARCHITECTURE-LENS.md", "Architecture Lens Checklist") +
    getFileMarkdown("CLAUDE.md", "CLAUDE.md (Architecture sections 0-5)", 200);
  writeStagingFile("03-ARCHITECTURE-AND-LAYERS.md", p03);

  // File 04 — Facts System Guide
  const p04 =
    getHeader(
      "04",
      "FACTS-SYSTEM-GUIDE",
      "Detailed guide on authoring, mutating, promoting, and enforcing the Fact Sheet ledger.",
    ) +
    getFileMarkdown("AGENTS.md", "Agents workflow mapping") +
    getFileMarkdown("AGENTIC_CONTRACT.md", "Agentic Contract Spec") +
    getFileMarkdown("docs/agent-docs/FACTS_SYSTEM_CANONICAL_GUIDE.md", "Canonical Facts Guide") +
    getFileMarkdown("FACTS_USAGE.md", "Facts Usage Guide") +
    getFileMarkdown("docs/agent-docs/HOW-TO-USE-FACTS.md", "How to Use Facts");
  writeStagingFile("04-FACTS-SYSTEM-GUIDE.md", p04);

  // File 05 — User Directives and Constraints
  const p05 =
    getHeader(
      "05",
      "USER-DIRECTIVES-AND-CONSTRAINTS",
      "User-specified workflow limits, hookify constraints, tool settings, and the Sacred Principles of CanonClaw.",
    ) +
    `## Sacred Principles & Core Intentions

### 1. Categorical Superiority over OpenClaw
The ultimate goal of CanonClaw is to build a development harness that defeats the 6 major security failure classes of agentic platforms:
- Header Spoofing (CVE-2026-44118)
- TOCTOU symlink swaps
- Audit tampering
- Egress exfiltration
- Runaway execution loops
- Token forgery

### 2. Verification over LLM Trust
*"LLMs interpret and orchestrate; the Fact Sheet validates."*
Code that is not described by a fact is unverifiable and treated as incorrect. No task is completed until the \`.facts\` ledger is updated, TDD tests are green, and cryptographic gates approve.

### 3. Zero-Cost Inference via KAME
We rotate free model pools (Cerebras, Groq, NVIDIA NIM, OpenRouter) to run 24/7/365 at zero cost.

` +
    getFileMarkdown(".contextlintrc.yml", "Context Lint Rules") +
    getFileMarkdown("CLAUDE.md", "CLAUDE.md (Directives sections 6-14)", 300);
  writeStagingFile("05-USER-DIRECTIVES-AND-CONSTRAINTS.md", p05);

  // File 06 — Current State & Resume Context
  const p06 =
    getHeader(
      "06",
      "CURRENT-STATE-RESUME",
      "Details of active branches, unpushed logs, resume primers, and recent handoff notes.",
    ) +
    getFileMarkdown("SESSION_RESUME_PRIMER.md", "Session Resume Primer") +
    getFileMarkdown(
      "docs/agent-docs/2026-07-13-SP1-PHASE2B-VALIDATION-LEDGER.md",
      "Validation Ledger",
    ) +
    getFileMarkdown("docs/antigravity-inbox/B4B5-DIFF-RECON.md", "B4/B5 Diff Recon") +
    getFileMarkdown("docs/antigravity-inbox/SESSION-REPORT.md", "Inbox Session Report") +
    getFileMarkdown("docs/agent-docs/ANTIGRAVITY-ASSIST-QUEUE.md", "Assist Queue") +
    getFileMarkdown("docs/agent-docs/FABLE-PROVENANCE-JOURNAL.md", "Provenance Journal") +
    getFileMarkdown(
      "docs/agent-docs/2026-07-20-GITOPS-PHASE0-VERIFICATION-LOG.md",
      "GitOps Phase 0 Verification Log",
    );
  writeStagingFile("06-CURRENT-STATE-RESUME.md", p06);

  // File 09 — Facts Ledger Current
  const p09 =
    getHeader(
      "09",
      "FACTS-LEDGER-CURRENT",
      "The active and authoritative cryptographic fact sheet ledger for CanonClaw.",
    ) + getFileMarkdown(".facts", "Authoritative Facts Ledger");
  writeStagingFile("09-FACTS-LEDGER-CURRENT.md", p09, ["factsheet", "ledger", "security"]);

  // File 10 — Facts Staging and Pipeline
  const p10 =
    getHeader(
      "10",
      "FACTS-STAGING-AND-PIPELINE",
      "The staging fact sheet, transition schema, and CI validation workflow pipelines.",
    ) +
    getFileMarkdown(".facts.staging", "Staging Fact Ledger") +
    getFileMarkdown(
      "docs/prompts-and-agent-specs/FACTS_SCHEMA_BASELINE.md",
      "Facts Schema Baseline",
    ) +
    getFileMarkdown(
      "docs/prompts-and-agent-specs/FACT_WORKFLOW_PATTERN.md",
      "Facts Workflow Pattern",
    );
  writeStagingFile("10-FACTS-STAGING-AND-PIPELINE.md", p10);

  // File 11 — SP1 Agentic Fact Sheet Deep Dive
  const p11 =
    getHeader(
      "11",
      "SP1-AGENTIC-FACT-SHEET",
      "Deep-dive documentation and architecture guides for the SP1 Fact Sheet implementation.",
    ) +
    getFileMarkdown("docs/SP1-AGENTIC-FACT-SHEET-BASELINE-REPORT.md", "SP1 Baseline Report") +
    getFileMarkdown("docs/SP1-MASTER-REVIEW-AUDIT.md", "SP1 Review Audit") +
    getFileMarkdown(
      "docs/superpowers/plans/2026-06-18-agentic-fact-sheet-deterministic-gate.md",
      "Deterministic Gate Plan",
    ) +
    getFileMarkdown(
      "docs/superpowers/plans/2026-06-18-agentic-fact-sheet-phase2.md",
      "Fact Sheet Phase 2 Plan",
    );
  writeStagingFile("11-SP1-AGENTIC-FACT-SHEET.md", p11);

  // File 12 — SP2 Inference Gateway & KAME
  const p12 =
    getHeader(
      "12",
      "SP2-INFERENCE-GATEWAY-KAME",
      "Technical specifications, adapters, routers, and rotation configuration for the KAME gateway.",
    ) +
    getFileMarkdown("KAME_INTEGRATION_RESUME.md", "KAME Integration Resume") +
    getFileMarkdown("KAME_ORCHESTRATOR_RESUME.md", "KAME Orchestrator Resume") +
    getFileMarkdown("docs/KAME_ORCHESTRATION_STACK_GUIDE.md", "KAME Orchestration Stack Guide") +
    getFileMarkdown("docs/LITELLM_ARCHITECTURE.md", "LiteLLM Architecture Reference") +
    getFileMarkdown(
      "docs/superpowers/plans/2026-06-19-kame-rotor-verified-integration.md",
      "KAME Rotor Integration Plan",
    );
  writeStagingFile("12-SP2-INFERENCE-GATEWAY-KAME.md", p12);

  // File 13 — SP3 Free Offload Orchestration
  const p13 =
    getHeader(
      "13",
      "SP3-FREE-OFFLOAD-ORCHESTRATION",
      "Design and verification trackers for offloading inference sweeps to OpenRouter MCP servers.",
    ) +
    getFileMarkdown("docs/canonclaw-direction/SP3-RESUME-STATE.md", "SP3 Resume State") +
    getFileMarkdown(
      "docs/canonclaw-direction/SP3-SPEC-ARCHITECTURE-VALIDATION.md",
      "SP3 Spec Architecture Validation",
    ) +
    getFileMarkdown(
      "docs/canonclaw-direction/SP3-CODE-REVIEW-LEDGER.md",
      "SP3 Code Review Ledger",
    ) +
    getFileMarkdown(
      "docs/canonclaw-direction/OPENCODE-INTEGRATION-REFERENCE.md",
      "OpenCode Integration Reference",
    ) +
    getFileMarkdown(
      "docs/canonclaw-direction/OPENROUTER-MCP-INGEST-LEDGER.md",
      "OpenRouter MCP Ingest Ledger",
    );
  writeStagingFile("13-SP3-FREE-OFFLOAD-ORCHESTRATION.md", p13);

  // File 14 — SP4 Custom TUI Harness
  const p14 =
    getHeader(
      "14",
      "SP4-CUSTOM-TUI-HARNESS",
      "Design ideas, HTML prototypes, and layout drafts for the visual console UI dashboards.",
    ) +
    getFileMarkdown(
      "docs/prompts-and-agent-specs/EVENTUAL-future_ui_intentions.md",
      "Future UI Intentions",
    ) +
    getFileMarkdown("docs/specs/CanonClaw_Fact_Sheet_Ledger—MVP-UI Product.md", "UI Product Specs");
  writeStagingFile("14-SP4-CUSTOM-TUI-HARNESS.md", p14);

  // File 15 — Tier 5 Enforcement Framework
  const p15 =
    getHeader(
      "15",
      "TIER5-ENFORCEMENT-FRAMEWORK",
      "TDD-Guard execution details, validation wrappers, blockages, and testing flow policies.",
    ) +
    getFileMarkdown(
      "docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md",
      "Tier 5 Integration Design",
    ) +
    getFileMarkdown(
      "docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md",
      "Tier 5 Integration Plan",
      300,
    ) +
    getFileMarkdown("docs/agent-docs/TIER5_INTEGRATION_GUIDE.md", "Tier 5 Integration Guide") +
    getFileMarkdown("docs/specs/TIER5_EXECUTION_SPEC.md", "Tier 5 Execution Spec");
  writeStagingFile("15-TIER5-ENFORCEMENT-FRAMEWORK.md", p15);

  // File 16 — TDD-Guard Cleanroom Study
  const p16 =
    getHeader(
      "16",
      "TDD-GUARD-CLEANROOM",
      "Analysis of TDD-Guard zero-trust validation mechanisms and bypass preventions.",
    ) +
    getFileMarkdown(
      "docs/canonclaw-direction/2026-06-22-TDD-GUARD-CLEANROOM-STUDY.md",
      "TDD Guard Cleanroom Study",
      400,
    ) +
    getFileMarkdown(
      "docs/canonclaw-direction/2026-06-22-TDD-GUARD-ZEROTRUST-REVIEW-LEDGER.md",
      "TDD Guard Zero Trust Review Ledger",
    ) +
    getFileMarkdown(
      "docs/canonclaw-direction/2026-06-22-TDD-GUARD-REVIEW-PACKAGE.md",
      "TDD Guard Review Package",
    ) +
    getFileMarkdown(
      "docs/canonclaw-direction/2026-06-22-TDD-GUARD-REVIEW-FINDINGS-RAW.md",
      "TDD Guard Review Findings Raw",
    );
  writeStagingFile("16-TDD-GUARD-CLEANROOM.md", p16);

  // File 17 — OpenSpec Integration
  const p17 =
    getHeader(
      "17",
      "OPENSPEC-INTEGRATION",
      "Config mappings, specs, and facts extraction patterns using the OpenSpec library.",
    ) +
    getFileMarkdown("openspec/config.yaml", "OpenSpec config.yaml") +
    getFileMarkdown(
      "docs/prompts-and-agent-specs/OPENSPEC_FACTS_INTEGRATION.md",
      "OpenSpec Facts Integration",
    ) +
    getFileMarkdown(
      "docs/prompts-and-agent-specs/OPENSPEC_FACTS_WORKFLOW.md",
      "OpenSpec Facts Workflow",
    );
  writeStagingFile("17-OPENSPEC-INTEGRATION.md", p17);

  // File 18 — Agent Zero Integration
  const p18 =
    getHeader(
      "18",
      "AGENT-ZERO-INTEGRATION",
      "Runbooks, agent server definitions, API controller settings, and swarm orchestration parameters.",
    ) +
    getFileMarkdown("docs/prompts-and-agent-specs/Agent_Zero_Info.md", "Agent Zero Info") +
    getFileMarkdown(
      "docs/prompts-and-agent-specs/Agent_Zero_AGENT-SERVER_AND-API-CONTRACT.md",
      "Agent Server & API Config",
    ) +
    getFileMarkdown("docs/agent-docs/KAME_AGENT_ZERO_RUNBOOK.md", "KAME Agent Zero Swarm Runbook");
  writeStagingFile("18-AGENT-ZERO-INTEGRATION.md", p18);

  // File 23 — Code Hooks & CI
  let hooksContent =
    getHeader(
      "23",
      "CODE-HOOKS-AND-CI",
      "Verification hooks (.claude/hooks) and GitHub Actions configuration workflows.",
    ) + getFileMarkdown(".claude/settings.local.json", "Local settings config");

  const hooksDir = join(WORKSPACE, ".claude/hooks");
  if (existsSync(hooksDir)) {
    readdirSync(hooksDir).forEach((file) => {
      hooksContent += getFileMarkdown(join(".claude/hooks", file), `Hook: ${file}`);
    });
  }
  const wfDir = join(WORKSPACE, ".github/workflows");
  if (existsSync(wfDir)) {
    readdirSync(wfDir).forEach((file) => {
      hooksContent += getFileMarkdown(join(".github/workflows", file), `Workflow: ${file}`);
    });
  }
  writeStagingFile("23-CODE-HOOKS-AND-CI.md", hooksContent);

  // File 27 — Research Dossier & Novelty
  const p27 =
    getHeader(
      "27",
      "RESEARCH-DOSSIER-AND-NOVELTY",
      "Academic context, problem definitions, security claims, and novelty vs existing agents.",
    ) +
    getFileMarkdown(
      "docs/claw-research/2026-06-18-AGENTIC-HARNESS-RESEARCH-DOSSIER.md",
      "Research Dossier",
    ) +
    getFileMarkdown(
      "docs/claw-research/2026-06-18-FACT-SHEET-ALIGNMENT-AND-NOVELTY.md",
      "Fact Sheet Alignment and Novelty",
    );
  writeStagingFile("27-RESEARCH-DOSSIER-AND-NOVELTY.md", p27);

  // File 28 — Research Competitor DNA
  const p28 =
    getHeader(
      "28",
      "RESEARCH-COMPETITOR-DNA",
      "Index mapping and key architecture highlights extracted from four competitor codebases.",
    ) +
    getFileMarkdown(
      "docs/claw-research/master_harness_dna/COMPETITOR_DNA_MANIFEST.md",
      "DNA Manifest",
    ) +
    getFileMarkdown("docs/claw-research/master_harness_dna/DNA_KEY_MAP.md", "DNA Key Map") +
    getFileMarkdown(
      "docs/claw-research/master_harness_dna/REPOMIX_DNA_BATCH1_ORCHESTRATION.md",
      "DNA Batch 1 Orchestration",
      150,
    ) +
    getFileMarkdown(
      "docs/claw-research/master_harness_dna/REPOMIX_DNA_BATCH2_SECURITY.md",
      "DNA Batch 2 Security",
      150,
    ) +
    getFileMarkdown(
      "docs/claw-research/master_harness_dna/REPOMIX_DNA_BATCH3_CONTEXT_UI.md",
      "DNA Batch 3 Context UI",
      150,
    ) +
    getFileMarkdown(
      "docs/claw-research/master_harness_dna/REPOMIX_DNA_BATCH4_DX_HISTORY_UI.md",
      "DNA Batch 4 DX History UI",
      150,
    );
  writeStagingFile("28-RESEARCH-COMPETITOR-DNA.md", p28);

  // File 29 — Reference Claude Code Analysis
  const p29 =
    getHeader(
      "29",
      "REFERENCE-CLAUDE-CODE-ANALYSIS",
      "Analysis and structural decomposition of Anthropic's Claude Code internal tools and safety hooks.",
    ) + getFileMarkdown("docs/claw-research/CLAUDE_CODE_KNOWLEDGE_BASE.md", "Claude Code KB");
  writeStagingFile("29-REFERENCE-CLAUDE-CODE-ANALYSIS.md", p29);

  // File 30 — Reference Hermes Analysis
  const p30 =
    getHeader(
      "30",
      "REFERENCE-HERMES-ANALYSIS",
      "Excerpts and behavior flow graphs from the Hermes agent architecture database.",
    ) +
    getFileMarkdown("docs/claw-research/HERMES_KNOWLEDGE_BASE.md", "Hermes KB (Truncated)", 800) +
    getFileMarkdown(
      "docs/claw-research/master_harness_dna/hermes_conversation_loop_py-code.md",
      "Hermes conversation loop py-code",
    );
  writeStagingFile("30-REFERENCE-HERMES-ANALYSIS.md", p30);

  // File 31 — Reference OpenClaw Analysis
  const p31 =
    getHeader(
      "31",
      "REFERENCE-OPENCLAW-ANALYSIS",
      "Deep-dive analysis of OpenClaw loops, gateways, and CVE-2026-44118 security mitigations.",
    ) +
    getFileMarkdown(
      "docs/claw-research/OPENCLAW_KNOWLEDGE_BASE.md",
      "OpenClaw KB (Truncated)",
      800,
    ) +
    getFileMarkdown(
      "docs/claw-research/MASSIVE_OPENCLAW_DECONSTRUCTION.md",
      "Massive OpenClaw Deconstruction",
    ) +
    getFileMarkdown(
      "docs/claw-research/you_couldve_invented_openclaw.md",
      "You Could've Invented OpenClaw",
    );
  writeStagingFile("31-REFERENCE-OPENCLAW-ANALYSIS.md", p31);

  // File 32 — Reference OpenCode & OpenRouter
  const p32 =
    getHeader(
      "32",
      "REFERENCE-OPENCODE-OPENROUTER",
      "Analysis of OpenCode agent setups, package layouts, and OpenRouter MCP connection rules.",
    ) +
    getFileMarkdown(
      "docs/canonclaw-direction/OPENCODE-SERVER-ADAPTER-RESUME.md",
      "OpenCode Server Adapter Resume",
    ) +
    getFileMarkdown("docs/claw-research/oss-harness/opencode/README.md", "OpenCode README") +
    getFileMarkdown("docs/claw-research/openrouter-mcp/README.md", "OpenRouter MCP README");
  writeStagingFile("32-REFERENCE-OPENCODE-OPENROUTER.md", p32);

  // File 33 — Reference OSS Harness Landscape
  const p33 =
    getHeader(
      "33",
      "REFERENCE-OSS-HARNESS-LANDSCAPE",
      "Comparative analysis of Plandex, Goose, Agentless, OpenHands, and mini-swe-agent.",
    ) +
    getFileMarkdown("docs/claw-research/oss-harness/MANIFEST.md", "OSS Harness Manifest") +
    getFileMarkdown("docs/claw-research/oss-harness/OpenHands/README.md", "OpenHands README") +
    getFileMarkdown("docs/claw-research/oss-harness/goose/README.md", "Goose README") +
    getFileMarkdown("docs/claw-research/oss-harness/Agentless/README.md", "Agentless README") +
    getFileMarkdown("docs/claw-research/oss-harness/plandex/README.md", "Plandex README") +
    getFileMarkdown(
      "docs/claw-research/oss-harness/mini-swe-agent/README.md",
      "Mini-SWE-Agent README",
    );
  writeStagingFile("33-REFERENCE-OSS-HARNESS-LANDSCAPE.md", p33);

  // File 34 — Reference Agent Zero Docs
  const p34 =
    getHeader(
      "34",
      "REFERENCE-AGENT-ZERO-DOCS",
      "Original Agent Zero developer reference manuals, tools layout, and API parameters.",
    ) +
    getFileMarkdown("/home/justin/projects/Agent_Zero/agent-zero/README.md", "Agent Zero README") +
    getFileMarkdown(
      "/home/justin/projects/Agent_Zero/agent-zero/AGENTS.md",
      "Agent Zero AGENTS.md",
    );
  writeStagingFile("34-REFERENCE-AGENT-ZERO-DOCS.md", p34);

  // File 35 — Reference Gentleman Book
  const p35 =
    getHeader(
      "35",
      "REFERENCE-GENTLEMAN-BOOK",
      "Clean and Hexagonal Architecture highlights extracted from chapters 3, 7, 15, 18, and 19 of the Gentleman Programming Book.",
    ) +
    getFileMarkdown(
      "/mnt/c/_DEVELOPMENT/gentleman-programming-book/src/data/book/en/Chapter03_Hexagonal_Architecture.mdx",
      "Chapter 3: Hexagonal Architecture",
    ) +
    getFileMarkdown(
      "/mnt/c/_DEVELOPMENT/gentleman-programming-book/src/data/book/en/Chapter07_Clean_Architecture.mdx",
      "Chapter 7: Clean Architecture",
    ) +
    getFileMarkdown(
      "/mnt/c/_DEVELOPMENT/gentleman-programming-book/src/data/book/en/Chapter15_IA-Driven-Development.mdx",
      "Chapter 15: AI-Driven Development",
    ) +
    getFileMarkdown(
      "/mnt/c/_DEVELOPMENT/gentleman-programming-book/src/data/book/en/Chapter18_Software-Architecture.mdx",
      "Chapter 18: Software Architecture",
    ) +
    getFileMarkdown(
      "/mnt/c/_DEVELOPMENT/gentleman-programming-book/src/data/book/en/Chapter19_AI-Orchestration-Patterns.mdx",
      "Chapter 19: AI Orchestration Patterns",
    );
  writeStagingFile("35-REFERENCE-GENTLEMAN-BOOK.md", p35);

  // File 36 — Research DataMotion Repos
  const p36 =
    getHeader(
      "36",
      "RESEARCH-DATAMOTION-REPOS",
      "Integration notes and email API bindings extracted from DataMotion Secure Messaging developer libraries.",
    ) +
    getFileMarkdown(
      "docs/claw-research/DATAMOTION_REPOS_SECURITY_ARCH_MASTER.md",
      "DataMotion Security Arch",
    ) +
    getFileMarkdown(
      "docs/claw-research/DATAMOTION_HARDENED_INTEGRATION_MASTER.md",
      "DataMotion Hardened Integration",
    );
  writeStagingFile("36-RESEARCH-DATAMOTION-REPOS.md", p36);

  // File 37 — Agent Roles & Handoff
  const p37 =
    getHeader(
      "37",
      "AGENT-ROLES-AND-HANDOFF",
      "Swarm workflow instructions, role boundaries, tool permissions, and baton-passing handoff prompts.",
    ) +
    getFileMarkdown("docs/agent-docs/AGENT-ROLES.md", "Agent Roles") +
    getFileMarkdown(
      "docs/agent-docs/ASH-Implementer-Handoff-Workflow.md",
      "ASH Implementer Handoff Workflow",
    ) +
    getFileMarkdown("AGENTS_TOOLS_GUIDE.md", "Agents Tools Guide") +
    getFileMarkdown("handoff_prompt.md", "Handoff Prompt Template");
  writeStagingFile("37-AGENT-ROLES-AND-HANDOFF.md", p37);

  // File 38 — MCP Setup & Tools
  const p38 =
    getHeader(
      "38",
      "MCP-SETUP-AND-TOOLS",
      "Configuration specs, socket server bindings, and command schemas for OpenCode and OpenRouter MCPs.",
    ) +
    getFileMarkdown("docs/agent-docs/MCP-QUICK-START.md", "MCP Quick Start") +
    getFileMarkdown("docs/agent-docs/PERPLEXITY_MCP_SETUP.md", "Perplexity MCP Setup") +
    getFileMarkdown(
      "docs/agent-docs/ANTIGRAVITY_PERPLEXITY_USAGE.md",
      "Antigravity Perplexity Usage",
    );
  writeStagingFile("38-MCP-SETUP-AND-TOOLS.md", p38);

  // File 39 — Key Management & Providers
  const p39 =
    getHeader(
      "39",
      "KEY-MANAGEMENT-AND-PROVIDERS",
      "Inference model list, quota tracker configuration, and secret key path reference parameters.",
    ) +
    `> [!IMPORTANT]
> **API Key Rotation Ledger (Path Pointers Only)**
> Security policy forbids compiling plaintext API credentials into this documentation.
> Actual keys must be referenced local to the running daemon using the path:
> \`C:\\_DEVELOPMENT\\.secret\\accs_n_keys_AI.txt\`
> (Do not request contents of this file in remote AI contexts.)

` +
    getFileMarkdown("docs/AVAILABLE_MODELS.md", "Available Models Registry") +
    getFileMarkdown(
      "docs/canonclaw-direction/PROVIDER-MODELS-REFERENCE.md",
      "Provider Models Reference",
    ) +
    getFileMarkdown(
      "/mnt/c/_DEVELOPMENT/.secret/GEMINI_API_INFO.txt",
      "Gemini API Info & Setup Guide",
    );
  writeStagingFile("39-KEY-MANAGEMENT-AND-PROVIDERS.md", p39);

  // File 40 — WSL2 Environment & Paths
  const p40 =
    getHeader(
      "40",
      "WSL2-ENVIRONMENT-AND-PATHS",
      "Path translations between WSL and Windows Host, local network configs, and shell dashboard launchers.",
    ) +
    getFileMarkdown("docs/agent-docs/WSL2_PORT_CHECKLIST.md", "WSL2 Port Checklist") +
    getFileMarkdown("dash.sh", "Bash launcher script (dash.sh)") +
    getFileMarkdown("dash.bat", "Windows batch script (dash.bat)");
  writeStagingFile("40-WSL2-ENVIRONMENT-AND-PATHS.md", p40);

  // File 41 — OpenSpec Commands & Skills
  let oscContent =
    getHeader(
      "41",
      "OPENSPEC-COMMANDS-AND-SKILLS",
      "Internal command hooks and TypeScript skill schemas supporting the OpenSpec protocol.",
    ) + getFileMarkdown("scripts/spec-staging-lint.ts", "Spec Staging Lint Tool");
  const opsxDir = join(WORKSPACE, ".claude/commands/opsx");
  if (existsSync(opsxDir)) {
    readdirSync(opsxDir).forEach((subdir) => {
      const sp = join(opsxDir, subdir);
      if (statSync(sp).isDirectory()) {
        readdirSync(sp).forEach((file) => {
          oscContent += getFileMarkdown(
            join(".claude/commands/opsx", subdir, file),
            `Opsx command: ${subdir}/${file}`,
          );
        });
      }
    });
  }
  writeStagingFile("41-OPENSPEC-COMMANDS-AND-SKILLS.md", oscContent);

  // File 42 — CI Workflows & Promotion
  const p42 =
    getHeader(
      "42",
      "CI-WORKFLOWS-AND-PROMOTION",
      "Facts promotion bots, workflow triggers, and staging validations on GitHub.",
    ) +
    getFileMarkdown("docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md", "Facts CI Workflow Guide") +
    getFileMarkdown("scripts/ci-promote-facts.ts", "CI Promote Facts Script");
  writeStagingFile("42-CI-WORKFLOWS-AND-PROMOTION.md", p42);

  // File 43 — TDD-Guard Tool Docs
  let tgContent = getHeader(
    "43",
    "TDD-GUARD-TOOL-DOCS",
    "Architecture specs and hooks wrappers belonging to the cloned TDD-Guard helper package.",
  );
  const tgReadme = join(WORKSPACE, "tools/tdd-guard/README.md");
  if (existsSync(tgReadme)) {
    tgContent += getFileMarkdown("tools/tdd-guard/README.md", "TDD Guard Readme");
  } else {
    tgContent += "\n*TDD Guard clone readme not found at root tools/tdd-guard/README.md.*\n";
  }
  writeStagingFile("43-TDD-GUARD-TOOL-DOCS.md", tgContent);

  // File 44 — Perplexity Usage & Research
  const p44 =
    getHeader(
      "44",
      "PERPLEXITY-USAGE-AND-RESEARCH",
      "Guides and web search parameters targeting the Perplexity API inside development worktrees.",
    ) +
    getFileMarkdown("docs/agent-docs/HOW_TO_USE_PERPLEXITY.md", "How to Use Perplexity") +
    getFileMarkdown("docs/agent-docs/PerplexityWebTokens.md", "Perplexity Web Tokens Reference") +
    getFileMarkdown(
      "docs/agent-docs/ANTIGRAVITY_PERPLEXITY_USAGE.md",
      "Antigravity Perplexity Usage Instructions",
    );
  writeStagingFile("44-PERPLEXITY-USAGE-AND-RESEARCH.md", p44);

  // File 45 — Master Spec & Compendium
  const p45 =
    getHeader(
      "45",
      "MASTER-SPEC-AND-COMPENDIUM",
      "Primary product requirements document and research backing for the CanonClaw sovereign edition.",
    ) +
    getFileMarkdown("docs/MASTER_SPEC.md", "Master Spec") +
    getFileMarkdown("docs/MASTER_SPEC_RESEARCH.md", "Master Spec Research");
  writeStagingFile("45-MASTER-SPEC-AND-COMPENDIUM.md", p45);

  // File 46 — ASH Compendium Architecture
  const p46 =
    getHeader(
      "46",
      "ASH-COMPENDIUM-ARCHITECTURE",
      "The full, immutable version 3.0 Architecture Compendium for the ASH kernel.",
    ) + getFileMarkdown("docs/ASH_MASTER_COMPENDIUM_v3.0.md", "ASH Master Compendium v3.0");
  writeStagingFile("46-ASH-COMPENDIUM-ARCHITECTURE.md", p46);

  // File 47 — Findings & Audit Log
  const p47 =
    getHeader(
      "47",
      "FINDINGS-AND-AUDIT-LOG",
      "Forensic analysis logs, hotfix registers, adversarial checkups, and triage entries.",
    ) +
    getFileMarkdown("docs/canonclaw-direction/FINDINGS-LOG.md", "Findings Log", 400) +
    getFileMarkdown(
      "docs/canonclaw-direction/2026-06-22-CODEX-ADVERSARIAL-AUDIT-LEDGER.md",
      "Adversarial Audit Ledger",
    ) +
    getFileMarkdown("docs/canonclaw-direction/ADOPTION-LEDGER.md", "Adoption Ledger") +
    getFileMarkdown(
      "docs/canonclaw-direction/2026-06-22-RESUME-CODEX-FINDINGS-TRIAGE.md",
      "Resume Codex Findings Triage",
    ) +
    getFileMarkdown("HOTFIX_LOG.md", "Hotfix Log");
  writeStagingFile("47-FINDINGS-AND-AUDIT-LOG.md", p47);

  // File 48 — Session History & Transcripts
  const p48 =
    getHeader(
      "48",
      "SESSION-HISTORY-AND-TRANSCRIPTS",
      "Chronological records of developer discussions, stack upgrade prompts, and transition history.",
    ) +
    getFileMarkdown(
      "docs/archive/transcripts/Antonio 2024 Agent Stack.md",
      "Antonio 2024 Agent Stack",
    ) +
    getFileMarkdown(
      "docs/archive/transcripts/Antonio Stack - 2026 Reference & Upgrades.md",
      "Antonio Stack 2026 Reference",
    ) +
    getFileMarkdown("docs/archive/transcripts/Comment Log.md", "Comment Log") +
    getFileMarkdown("docs/archive/transcripts/KAMETranscript.md", "KAME Transcript") +
    getFileMarkdown(
      "docs/archive/transcripts/TRANSCRIPT OF JUSTIN ANTONIO.md",
      "Transcript of Justin Antonio",
    ) +
    getFileMarkdown(
      "docs/archive/transcripts/prompt_transcript_LOOMCLAW.txt",
      "Loomclaw Prompt Transcript (Truncated)",
      400,
    );
  writeStagingFile("48-SESSION-HISTORY-AND-TRANSCRIPTS.md", p48, [
    "archive",
    "ai-record",
    "transcript",
  ]);

  // File 49 — UI Intentions & Design
  const p49 =
    getHeader(
      "49",
      "UI-INTENTIONS-AND-DESIGN",
      "Layout specs, datascape elements, mockup guides, and design token configurations.",
    ) +
    getFileMarkdown(
      "docs/prompts-and-agent-specs/EVENTUAL-future_ui_intentions.md",
      "Future UI Intentions",
    ) +
    getFileMarkdown("docs/specs/CanonClaw_Fact_Sheet_Ledger—MVP-UI Product.md", "UI Product Spec") +
    getFileMarkdown("datascape-spa.html", "Datascape SPA HTML prototype", 400);
  writeStagingFile("49-UI-INTENTIONS-AND-DESIGN.md", p49);

  // File 50 — Papers & Academic Refs
  let papersContent = getHeader(
    "50",
    "PAPERS-AND-ACADEMIC-REFS",
    "Summaries and extraction maps of research papers on agent workflows and security.",
  );
  const papersDir = join(WORKSPACE, "papers/agentic-stack");
  if (existsSync(papersDir)) {
    readdirSync(papersDir).forEach((subdir) => {
      const sp = join(papersDir, subdir);
      if (statSync(sp).isDirectory()) {
        readdirSync(sp).forEach((file) => {
          if (file.endsWith(".md") || file.endsWith(".txt")) {
            papersContent += getFileMarkdown(
              join("papers/agentic-stack", subdir, file),
              `Paper Note: ${subdir}/${file}`,
            );
          }
        });
      }
    });
  } else {
    papersContent += "\n*Papers directory not found.*\n";
  }
  writeStagingFile("50-PAPERS-AND-ACADEMIC-REFS.md", papersContent, ["research", "academic"]);

  console.log("All manual consolidation files completed!");

  generateDynamicFiles();
  writeManifest();
}

main().catch((err) => {
  console.error("Main execution failed:", err);
  process.exit(1);
});
