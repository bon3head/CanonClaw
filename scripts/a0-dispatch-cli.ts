#!/usr/bin/env bun
// Runnable CLI for the A0 dispatch driver. Thin I/O glue around the tested runDispatch core.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { runDispatch, type DispatchDeps } from "./a0-dispatch";
import type { DispatchTask } from "./lib/a0Dispatch";

const A0_BASE = process.env.A0_BASE ?? "http://localhost:5080/api";

function apiKey(): string {
  if (process.env.A0_API_KEY) return process.env.A0_API_KEY.trim();
  return readFileSync(`${process.env.HOME}/.a0_api_key`, "utf-8").trim();
}

const realDeps: DispatchDeps = {
  postMessage: async (body) => {
    const r = await fetch(`${A0_BASE}/api_message`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-KEY": apiKey() },
      body: JSON.stringify(body),
    });
    return await r.text();
  },
  runGate: async () => {
    // A0 writes files as root in the container; chown to the host uid so bun test can read them.
    spawnSync("docker", ["exec", "agent-zero", "sh", "-c",
      "chown -R 1000:1000 /a0/usr/projects/canonclaw/scripts /a0/usr/projects/canonclaw/tests 2>/dev/null || true"],
      { encoding: "utf-8" });
    const target = process.env.A0_GATE_TEST ?? "tests/scripts/";
    const r = spawnSync("bun", ["test", target], { encoding: "utf-8" });
    return { ok: r.status === 0, output: (r.stdout ?? "") + (r.stderr ?? "") };
  },
  maxRepairs: Number(process.env.A0_MAX_REPAIRS ?? "3"),
};

async function main() {
  const message = process.argv[2];
  if (!message) {
    console.error("usage: bun run scripts/a0-dispatch-cli.ts \"<task message>\"");
    process.exit(2);
  }
  const task: DispatchTask = { message, projectName: "canonclaw" };
  const res = await runDispatch(task, realDeps);
  console.log(JSON.stringify(res));
  process.exit(res.passed ? 0 : 1);
}

if (import.meta.main) void main();
