import { readFileSync } from "node:fs";
import { runFleet, type FleetJob } from "./a0-fleet";
import type { DispatchDeps } from "./a0-dispatch";
import { runHostGate } from "./lib/hostGate";

export function buildFleetJobs(
  messages: string[],
  presets: { projectName: string }[],
  makeDeps: (projectName: string) => DispatchDeps,
): FleetJob[] {
  if (messages.length === 0 || presets.length === 0) return [];
  return messages.map((message, i) => {
    const projectName = presets[i % presets.length].projectName;
    return { task: { message, projectName }, deps: makeDeps(projectName) };
  });
}

const A0_BASE = process.env.A0_BASE ?? "http://localhost:5080/api";
const HEALTH_URL = process.env.A0_HEALTH_URL ?? "http://localhost:8723";

function apiKey(): string {
  return (process.env.A0_API_KEY ?? readFileSync(`${process.env.HOME}/.a0_api_key`, "utf-8")).trim();
}

function makeRestDeps(projectName: string): DispatchDeps {
  return {
    postMessage: async (body) => {
      const r = await fetch(`${A0_BASE}/api_message`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-API-KEY": apiKey() },
        body: JSON.stringify(body),
      });
      return await r.text();
    },
    runGate: async () => runHostGate(projectName),
  };
}

async function main() {
  const messages = process.argv.slice(2);
  if (messages.length === 0) {
    console.error('usage: bun run scripts/a0-fleet-cli.ts "<task1>" "<task2>" ...');
    process.exit(2);
  }
  const r = await fetch(`${HEALTH_URL}/recommend?n=${messages.length}`);
  const recs: any = await r.json();
  const presets = Array.isArray(recs) ? recs : recs ? [recs] : [];
  if (presets.length === 0) {
    console.error("no live free presets from /recommend");
    process.exit(1);
  }
  const jobs = buildFleetJobs(messages, presets, makeRestDeps);
  const results = await runFleet(jobs, Math.min(3, jobs.length));
  console.log(JSON.stringify(results, null, 2));
  process.exit(results.every((x: any) => x.passed) ? 0 : 1);
}

if (import.meta.main) void main();
