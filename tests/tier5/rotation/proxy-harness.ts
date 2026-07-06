import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const REPO_ROOT = resolve(import.meta.dir, "../../..");
const LITELLM_BIN = join(REPO_ROOT, ".venv/bin/litellm");

export type ProxyOpts = { mockUrl: string; withGuard?: boolean; policyPath?: string };
export type ProxyHandle = {
  port: number;
  url: string;
  logPath: string;
  pid: number;
  stop(): Promise<void>;
};

// Fast ladders: identical math to production policy, shrunk constants so the
// suite completes in seconds. daily floor 5s / cap 5s (audit F3), minute base 1 ceiling 2,
// server base 0.5 ceiling 1.
export const TEST_POLICY = {
  version: 1,
  fail_open: true,
  markers: {
    daily: [
      "perday",
      "per day",
      "per-day",
      "/day",
      "requests per day",
      "tokens per day",
      "daily",
      "rpd",
      "insufficient_quota",
      "insufficient quota",
      "free-models-per-day",
      "credits exhausted",
    ],
  },
  ladders: {
    daily: { floor_s: 5, cap_s: 5 }, // audit F3: cap bounds the guard's hardcoded 20*2^(n-1) daily escalation base — keeps the test daily window at exactly 5s
    minute: { base_s: 1, ceiling_s: 2 },
    server: { base_s: 0.5, ceiling_s: 1 },
  },
};

export function writeTestPolicy(overrides: object = {}): string {
  const dir = mkdtempSync(join(tmpdir(), "rotation-policy-"));
  const policy = { ...TEST_POLICY, ...overrides };
  const path = join(dir, "rotation-policy.yaml");
  writeFileSync(path, JSON.stringify(policy)); // YAML superset: JSON is valid YAML
  return path;
}

function testConfigYaml(mockUrl: string, withGuard: boolean): string {
  const dep = (name: string, id: string) => `
  - model_name: ${name}
    litellm_params: { model: openai/${id.replace("-id", "")}, api_key: mock, api_base: "${mockUrl}/v1" }
    model_info: { id: ${id} }`;
  const guardBlock = withGuard
    ? `
litellm_settings:
  callbacks: rotation_guard.guard_instance
`
    : "";
  return `model_list:${dep("solo-a", "mock-a-id")}${dep("solo-b", "mock-b-id")}${dep("duo", "mock-a-id")}${dep("duo", "mock-b-id")}
router_settings:
  num_retries: 0
  allowed_fails: 100
  cooldown_time: 1
${guardBlock}general_settings: {}
`;
}

async function freePort(): Promise<number> {
  const s = Bun.serve({ port: 0, fetch: () => new Response("") });
  const p = s.port;
  s.stop(true);
  return p;
}

export async function startProxy(opts: ProxyOpts): Promise<ProxyHandle> {
  const dir = mkdtempSync(join(tmpdir(), "rotation-proxy-"));
  const configPath = join(dir, "config.yaml");
  writeFileSync(configPath, testConfigYaml(opts.mockUrl, opts.withGuard ?? false));
  if (opts.withGuard) {
    // config-relative module resolution (get_instance_fn): copy guard next to config
    const guardSrc = join(REPO_ROOT, "infra/litellm/rotation_guard.py");
    if (existsSync(guardSrc)) {
      writeFileSync(join(dir, "rotation_guard.py"), readFileSync(guardSrc));
    }
  }
  const port = await freePort();
  const logPath = join(dir, "proxy.log");
  const logFile = Bun.file(logPath);
  const child = Bun.spawn([LITELLM_BIN, "--config", configPath, "--port", String(port)], {
    cwd: dir,
    env: {
      ...process.env,
      PYTHONPATH: "",
      LITELLM_LOG: "INFO", // audit F1: verbose_proxy_logger sits at WARNING by default — without this every log-grep assert silently fails
      ROTATION_POLICY_PATH: opts.policyPath ?? writeTestPolicy(),
    },
    stdout: logFile,
    stderr: logFile,
  });

  const url = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 45_000;
  for (;;) {
    try {
      const r = await fetch(`${url}/v1/models`, {
        headers: { Authorization: "Bearer sk-noauth" },
        signal: AbortSignal.timeout(2_000),
      });
      if (r.status === 200) break;
    } catch {
      // not up yet
    }
    if (Date.now() > deadline) {
      child.kill(9);
      throw new Error(`proxy did not become ready; log: ${logPath}`);
    }
    await Bun.sleep(1_000);
  }

  return {
    port,
    url,
    logPath,
    pid: child.pid,
    async stop() {
      child.kill(9); // direct child handle: no pkill self-match risk
      await child.exited;
    },
  };
}

export async function chat(
  proxyUrl: string,
  model: string,
  opts: { stream?: boolean } = {},
): Promise<Response> {
  return fetch(`${proxyUrl}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer sk-noauth" },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: "hi" }],
      max_tokens: 10,
      ...(opts.stream ? { stream: true } : {}),
    }),
    signal: AbortSignal.timeout(30_000),
  });
}

export async function readLog(handle: ProxyHandle): Promise<string> {
  return readFileSync(handle.logPath, "utf-8");
}
