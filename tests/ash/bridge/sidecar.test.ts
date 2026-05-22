import { test, expect, beforeEach, afterEach } from "bun:test";
import { createSidecar, type Sidecar } from "@ash/bridge/sidecar";
import { ASH_SIDECAR_HOST } from "@ash/bridge/config";

let sidecar: Sidecar | null = null;

async function startSidecar(opts: Parameters<typeof createSidecar>[0] = {}): Promise<Sidecar> {
  const s = createSidecar({ port: 0, ...opts });
  sidecar = s;
  return s;
}

async function get(path: string): Promise<{ status: number; body: any }> {
  const res = await fetch(`http://${ASH_SIDECAR_HOST}:${sidecar!.port}${path}`);
  const text = await res.text();
  let body: any = text;
  try { body = JSON.parse(text); } catch { /* leave as text */ }
  return { status: res.status, body };
}

async function postJson(path: string, body: unknown): Promise<{ status: number; body: any }> {
  const res = await fetch(`http://${ASH_SIDECAR_HOST}:${sidecar!.port}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let parsed: any = text;
  try { parsed = JSON.parse(text); } catch { /* leave as text */ }
  return { status: res.status, body: parsed };
}

beforeEach(() => { sidecar = null; });
afterEach(async () => { if (sidecar) { sidecar.stop(); sidecar = null; } });

test("1. GET /v1/health returns 200 with ok + gate_enabled fields", async () => {
  await startSidecar({ enableBashGate: true });
  const { status, body } = await get("/v1/health");
  expect(status).toBe(200);
  expect(body.ok).toBe(true);
  expect(body.gate_enabled).toBe(true);
});

test("1b. GET /v1/health reports gate_enabled=false when bash gate is off", async () => {
  await startSidecar({ enableBashGate: false });
  const { body } = await get("/v1/health");
  expect(body.gate_enabled).toBe(false);
});

test("2. POST /v1/approve with safe echo returns 200 ok:true with non-empty ticket", async () => {
  await startSidecar({ enableBashGate: true });
  const { status, body } = await postJson("/v1/approve", {
    action_class: "shell.exec",
    target: "host",
    payload: "echo hi",
  });
  expect(status).toBe(200);
  expect(body.ok).toBe(true);
  expect(typeof body.ticket).toBe("string");
  expect(body.ticket.length).toBeGreaterThan(0);
  expect(typeof body.digest).toBe("string");
  expect(body.action_class).toBe("shell.exec");
});

test("3. POST /v1/approve with eval returns 200 ok:false with bash-gate reason", async () => {
  await startSidecar({ enableBashGate: true });
  const { status, body } = await postJson("/v1/approve", {
    action_class: "shell.exec",
    target: "host",
    payload: 'eval "rm -rf /"',
  });
  expect(status).toBe(200);
  expect(body.ok).toBe(false);
  expect(body.reason).toMatch(/bash-gate/);
});

test("4. POST /v1/approve with heredoc returns 200 ok:false with heredoc reason", async () => {
  await startSidecar({ enableBashGate: true });
  const { status, body } = await postJson("/v1/approve", {
    action_class: "shell.exec",
    target: "host",
    payload: "cat <<EOF\nx\nEOF",
  });
  expect(status).toBe(200);
  expect(body.ok).toBe(false);
  expect(body.reason).toMatch(/heredoc/i);
});

test("5. POST /v1/approve with non-JSON body returns 400 with malformed-payload reason", async () => {
  await startSidecar();
  const { status, body } = await postJson("/v1/approve", "not-json-not-{}");
  expect(status).toBe(400);
  expect(body.ok).toBe(false);
  expect(body.reason).toMatch(/malformed/i);
});

test("6. POST /v1/approve with JSON missing required fields returns 400 with field name", async () => {
  await startSidecar();
  const { status, body } = await postJson("/v1/approve", { action_class: "shell.exec" });
  expect(status).toBe(400);
  expect(body.ok).toBe(false);
  expect(body.reason).toMatch(/(payload|target)/);
});

test("7. Server binds 127.0.0.1 only", async () => {
  const s = await startSidecar();
  expect(s.hostname).toBe("127.0.0.1");
});

test("8. Server respects ASH_SIDECAR_PORT env var override", async () => {
  const prev = process.env.ASH_SIDECAR_PORT;
  process.env.ASH_SIDECAR_PORT = "4243";
  try {
    const s = createSidecar();
    sidecar = s;
    expect(s.port).toBe(4243);
  } finally {
    if (prev === undefined) delete process.env.ASH_SIDECAR_PORT;
    else process.env.ASH_SIDECAR_PORT = prev;
  }
});

test("9. GET /v1/approve returns 405 (method not allowed)", async () => {
  await startSidecar();
  const { status, body } = await get("/v1/approve");
  expect(status).toBe(405);
  expect(body.ok).toBe(false);
});

test("10. POST /v1/unknown returns 404", async () => {
  await startSidecar();
  const { status, body } = await postJson("/v1/unknown", {});
  expect(status).toBe(404);
  expect(body.ok).toBe(false);
});
