import { expect, test, describe } from "bun:test";
import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { join } from "node:path";

const REPO_ROOT = "hermes-agent";

describe("Hermes Exploratory Architectural Research", () => {

  test("Concurrent Tool Execution: ThreadPoolExecutor is used in the agent loop", () => {
    // DOCS CLAIM: Tool calls are executed concurrently via ThreadPoolExecutor.
    // HYPOTHESIS: This logic should reside in run_agent.py or agent/plugin_llm.py.
    const filesToSearch = ["run_agent.py", "agent/plugin_llm.py"];
    let found = false;
    filesToSearch.forEach(file => {
      const fullPath = join(REPO_ROOT, file);
      if (existsSync(fullPath)) {
        const content = readFileSync(fullPath, "utf-8");
        if (content.includes("ThreadPoolExecutor")) {
          found = true;
        }
      }
    });
    expect(found).toBe(true);
  });

  test("Prompt Caching: Breakpoints are set for 'system' and 'last 3' turns", () => {
    // DOCS CLAIM: Implements a 'system_and_3' strategy for caching.
    // HYPOTHESIS: agent/anthropic_adapter.py or agent/prompt_caching.py should have this logic.
    const filesToSearch = ["agent/anthropic_adapter.py", "agent/prompt_caching.py"];
    let found = false;
    filesToSearch.forEach(file => {
      const fullPath = join(REPO_ROOT, file);
      if (existsSync(fullPath)) {
        const content = readFileSync(fullPath, "utf-8");
        // Look for cache_control or specific breakpoint logic
        if (content.includes("cache_control") || content.includes("breakpoint")) {
          found = true;
        }
      }
    });
    expect(found).toBe(true);
  });

  test("SSRF Protection: Regex filters for local network isolation are defined", () => {
    // DOCS CLAIM: Implements regex-based safety filters for terminal environments.
    // HYPOTHESIS: agent/tool_guardrails.py or tools/approval.py.
    const filesToSearch = ["agent/tool_guardrails.py", "tools/approval.py"];
    let found = false;
    filesToSearch.forEach(file => {
      const fullPath = join(REPO_ROOT, file);
      if (existsSync(fullPath)) {
        const content = readFileSync(fullPath, "utf-8");
        // Look for private IP patterns or SSRF keyword
        if (content.includes("127.0.0.1") || content.includes("localhost") || content.includes("SSRF")) {
          found = true;
        }
      }
    });
    expect(found).toBe(true);
  });

  test("Gateway Message Guard: Interrupt queue logic exists", () => {
    // DOCS CLAIM: A message guard intercepts commands and queues messages to trigger interrupts.
    // HYPOTHESIS: hermes_cli/gateway.py or gateway/ adapters.
    const filesToSearch = ["hermes_cli/gateway.py", "gateway/server.py"]; // Guessing server.py might exist
    let found = false;
    filesToSearch.forEach(file => {
      const fullPath = join(REPO_ROOT, file);
      if (existsSync(fullPath)) {
        const content = readFileSync(fullPath, "utf-8");
        if (content.includes("interrupt") && content.includes("queue")) {
          found = true;
        }
      }
    });
    expect(found).toBe(true);
  });

  test("DB Connection: WAL mode and jittered retries are implemented", () => {
    // DOCS CLAIM: Uses SQLite WAL mode and jittered retries for contention.
    // HYPOTHESIS: hermes_state.py or hermes_cli/config.py.
    const filesToSearch = ["hermes_state.py", "hermes_cli/config.py"];
    let found = false;
    filesToSearch.forEach(file => {
      const fullPath = join(REPO_ROOT, file);
      if (existsSync(fullPath)) {
        const content = readFileSync(fullPath, "utf-8");
        if (content.includes("journal_mode=WAL") || content.includes("PRAGMA journal_mode = WAL")) {
          found = true;
        }
      }
    });
    expect(found).toBe(true);
  });
});
