# Agent's Guide to Specialized Tools

This document provides precise instructions for AI agents on how to utilize the specialized design and research-to-code tools installed in this workspace.

---

## 🎨 Open Design
**Location:** `/var/home/justin/PROJECTS/_TOOLS/open-design`  
**Purpose:** An open-source alternative to Claude Design. It automates high-fidelity design work across 72+ design systems using coding-agent CLIs.

### How to Utilize
1. **Environment:** Requires Node.js ~24.
2. **Accessing the UI:** The tool runs a local daemon and web server.
   - **Web UI:** http://127.0.0.1:32889/
   - **Daemon:** http://127.0.0.1:34775/
3. **Agent Integration:**
   - The daemon auto-detects agents on the `PATH` (including `gemini`, `claude`, etc.).
   - Agents can be used as "design engines" within the Open Design loop.
4. **Skills:** Utilize the 31+ composable skills located in the tool's `skills/` directory.

### Key Commands (from project root)
```bash
cd /var/home/justin/PROJECTS/_TOOLS/open-design
export PATH="/home/linuxbrew/.linuxbrew/opt/node@24/bin:$PATH"
pnpm tools-dev run web
```

**Full Reference:** [open-design README](/var/home/justin/PROJECTS/_TOOLS/open-design/README.md)

---

## 📄 Paper2Code (PaperCoder)
**Location:** `/var/home/justin/PROJECTS/_TOOLS/Paper2Code`  
**Purpose:** A multi-agent LLM system designed to transform scientific papers (PDF/LaTeX) into fully functional code repositories.

### How to Utilize
1. **Environment:** Requires Python 3.x and the dedicated virtual environment.
   ```bash
   cd /var/home/justin/PROJECTS/_TOOLS/Paper2Code
   source .venv/bin/activate
   ```
2. **Workflow Stages:**
   - **Planning:** High-level repo structure.
   - **Analysis:** Deep dive into paper logic/math.
   - **Generation:** Implementation of the code.
3. **Input Formats:** Supports PDF-based JSON (via `s2orc-doc2json`) or LaTeX source.

### Execution Instructions
- **Using OpenAI API:**
  ```bash
  export OPENAI_API_KEY="<KEY>"
  cd scripts
  bash run.sh # Uses examples/Transformer_cleaned.json by default
  ```
- **Using Open Source (vLLM):**
  ```bash
  cd scripts
  bash run_llm.sh
  ```

### PDF-to-JSON Conversion
If a PDF needs conversion, use the included converter:
```bash
cd /var/home/justin/PROJECTS/_TOOLS/Paper2Code/s2orc-doc2json
# Requires Java/Grobid setup as per its README
```

**Full Reference:** [Paper2Code README](/var/home/justin/PROJECTS/_TOOLS/Paper2Code/README.md)

---

## 🤖 Agent Best Practices
- **Isolation:** Always use the dedicated virtual environments or path exports provided for each tool to avoid dependency conflicts.
- **Context:** Before executing a tool, read the specific `SKILL.md` or `README.md` within its subdirectory for the most up-to-date prompts and constraints.
- **API Keys:** Ensure `OPENAI_API_KEY` or other relevant keys are exported in the shell session before running generation scripts.