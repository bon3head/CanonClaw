#!/usr/bin/env bun
// Runnable CLI for the A0 dispatch driver. Thin I/O glue around the tested runDispatch core.
import { readFileSync } from "node:fs";
import { runHostGate } from "./lib/hostGate";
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
  runGate: async () => runHostGate("canonclaw"),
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
