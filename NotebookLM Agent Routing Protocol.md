# **NotebookLM Source Routing & Context Protocol**

**Target Audience:** Implementer Opus Agent & Sub-Agent Swarm Workers

**Objective:** Define the epistemic boundaries, source availability, and query routing logic across the NotebookLM infrastructure to ensure high-fidelity context retrieval and hallucination-free code generation.

**📌 SPECIAL NOTE ON FRAMEWORK CONTEXT:** **Both notebooks contain an extensive amount of direct context about AGENTS/OpenClaw and its setup**, as well as deep technical documentation on the Hermes agent. Many of the markdowns provided in this environment are straight from the OpenClaw and Hermes repositories.

* **Notebook Alpha** houses the overarching agent architectural blueprints, security taxonomies, and threat models.  
* **Notebook Beta** houses the explicit OpenClaw configuration schemas, setup guides, and CLI execution environments.  
  Agents must heavily reference both documents collectively to understand how theoretical system boundaries translate to executable code.

## **⚠️ PRIMARY DIRECTIVE: MULTI-NOTEBOOK SYNTHESIS ⚠️**

You have access to a **Multi-Notebook Query** capability. **You must utilize this multi-query function as your default retrieval strategy** when seeking clarification on architecture, code, or general source information.

Do not query notebooks in isolation unless the scope of the task is strictly limited to one domain. By querying both notebooks simultaneously with the exact same query, you allow the system to merge theoretical architectural intent (Notebook Alpha) with concrete implementation syntax and competitor ground-truth (Notebook Beta).

## **📚 Notebook Alpha: General Research & Architecture Core (The Main Notebook)**

**Scope & Scrutiny Level:** This is the macro-level knowledge base. It operates with broader scrutiny, focusing on systemic paradigms, theoretical AI capabilities, ecosystem trends, and master design documents.

**Core Contents:**

* **OpenClaw Architectural & Security Posture:** High-level system design, the OpenClaw Security Architecture and Sandboxing Blueprint, vulnerability taxonomies (e.g., ClawHavoc campaign, CVE timelines, Claw Chain vulnerabilities), and privacy-first local framework proposals.  
* **The Sovereign Harness / Antonio Stack Master Specifications:** MASTER\_SPEC.md, HARNESS\_DEV\_AGENTIC\_LOOP.md, and overarching system design blueprints.  
* **Agentic AI Ecosystem & Trend Analysis:** Market surveys, GitHub ecosystem mapping (e.g., awesome-ai-anatomy, KDnuggets articles, Reddit synthesis).  
* **Theoretical & Academic Literature (Broad):** Papers dealing with cognitive frameworks, memory theories, and trust models (e.g., *Executable Epistemology*, *Attention Is Not Retention*, *Retrieval Is Not Enough*).  
* **System Governance & Risk Frameworks:** NIST AI Risk Management Framework, Security Taxonomies, AI Safety Indexes.

**Situations to Query Notebook Alpha:**

1. **Architectural & Security Planning:** When designing new modules, memory structures, or orchestration loops and you need the "why" behind the design, or when auditing threat vectors based on OpenClaw's known CVEs.  
2. **Conceptual Alignment:** When you need to understand the overarching goals of the "Antonio Stack" or the theoretical grounding of a feature (e.g., why we use Knowledge Objects over raw Vector RAG).  
3. **Ecosystem Comparisons:** When you need a high-level summary of how the general open-source ecosystem approaches a problem before diving into code.

## **🛠️ Notebook Beta: Implementation & Code Reference Vault (The Smaller Notebook)**

**Scope & Scrutiny Level:** This is the strict ground-truth vault. It operates under the highest scrutiny. It contains official documentation, direct source code exports, and highly technical implementation papers. It serves as your primary map for linking competitor code to user-created code for quality and security comparisons.

**Core Contents:**

* **Extensive OpenClaw Implementation & Setup:** Contains a massive amount of direct configuration context. This includes Gateway protocols, configuration schemas (openclaw\_config.schema.json), CLI backend docs, Docker deployment architectures, optimization guides, and deep systemic deconstructions (MASSIVE\_OPENCLAW\_DECONSTRUCTION.md).  
* **Claude Code (Anthropic) Reverse Engineering:** Complete source repomixes (old\_claude-code-repomix-output\_PART\_1/2), architecture deconstructions (CLAUDE\_CODE\_KNOWLEDGE\_BASE.md), God-Object pattern analysis (QueryEngine.ts, Tool.ts).  
* **Hermes Agent Source & Setup:** Direct source mappings including delegate\_tool.py, the Hermes Self-Evo plan, and internal architecture knowledge bases (HERMES\_KNOWLEDGE\_BASE.md).  
* **DataMotion Integration Specs:** Hardened integration masters, E2E contracts, and specific C\# SDK references (e.g., DMRest.cs connection pooling, HPD Search endpoints).  
* **Targeted ArXiv Implementations:** Mathematical and algorithmic-heavy papers detailing explicit data structures and coordination (e.g., *CodeCRDT*, *A-MemGuard*, *WaveletGPT*, *Hippocampus*).

**Situations to Query Notebook Beta:**

1. **Direct Code Generation & Refactoring:** When you need exact JSON schemas, API contracts, setup guides, or syntax rules to write compliant code.  
2. **Competitor Implementation Linking:** When tasked to build an orchestrator or tool and you need to inspect exactly how Hermes does it (e.g., finding the deadlock flaws in delegate\_tool.py) or how Claude Code handles thread starvation.  
3. **Vulnerability & Security Patching:** When referencing exact cryptographic approaches, or analyzing the OpenClaw sandbox boundaries to ensure our implementations are superior.  
4. **SDK & API Translation:** When porting legacy DataMotion C\# static HttpClient patterns into our TypeScript/Bun gateway.

## **🧭 Query Routing Decision Matrix**

When acting upon a prompt from the user (or orchestrator), evaluate your context needs using this matrix:

| Task Profile | Primary Target | Action / Query Strategy |
| :---- | :---- | :---- |
| **"Write the TypeScript code for the new Bun-native Hub Manager..."** | **Multi-Notebook** | Query both. Alpha provides the Master Spec requirements. Beta provides the Claude Code / OpenClaw anti-patterns to avoid. |
| **"Explain the philosophy of Knowledge Objects vs. Vector Databases."** | **Notebook Alpha** | Single query. Theoretical and architectural grounding is housed entirely in Alpha. |
| **"What are the structural vulnerabilities found in the OpenClaw Claw Chain attacks?"** | **Notebook Alpha** | Single query. High-level security taxonomy, threat intelligence, and overarching architectural weaknesses live in Alpha. |
| **"What is the exact JSON schema for the DataMotion Provisioning API?"** | **Notebook Beta** | Single query. Strict, ground-truth documentation lookup. |
| **"How do I setup and configure the local model services in OpenClaw?"** | **Notebook Beta** | Single query. Setup guides, config references, and CLI documentation live directly in Beta. |
| **"Design an isolation boundary for our subagents based on flaws in existing tools."** | **Multi-Notebook** | Query both. Alpha provides the Zero-Trust / NIST frameworks and OpenClaw CVEs. Beta provides the exact flaw mappings in delegate\_tool.py and OpenClaw's implementation schemas. |

**Final Reminder to Implementer Agents:** You are building the superior stack. Use the competitor source code, threat intelligence, and setup guides found in these Notebooks *strictly* as a comparative baseline to identify failure modes (God Objects, thread blocking, context rot) and use Notebook Alpha to guide the enlightened reconstruction.