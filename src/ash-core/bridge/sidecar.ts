/**
 * Bun sidecar exposing the ASH ApprovalGate over loopback HTTP.
 *
 * Endpoints:
 *   GET  /v1/health   → {ok: true, gate_enabled: boolean}
 *   POST /v1/approve  → run ApprovalGate.approve(); see schema below
 *
 * Request schema for POST /v1/approve (JSON body):
 *   {
 *     "action_class": "shell.exec" | "shell.run" | "file.write" | …,
 *     "target":       string,
 *     "payload":      string
 *   }
 *
 * Response (always JSON):
 *   200 {ok:true, ticket, digest, action_class, target}   — approved
 *   200 {ok:false, reason: <SafetyError.message>}         — denied (decision made)
 *   400 {ok:false, reason: "malformed-payload" | …}       — caller error
 *   404 {ok:false, reason: "not-found"}
 *   405 {ok:false, reason: "method-not-allowed"}
 *   500 {ok:false, reason: "internal-error"}              — sidecar bug
 *
 * Trust model (v1 — single-user, single-host):
 *   - Binds 127.0.0.1 ONLY; off-host callers cannot reach it.
 *   - NO HMAC on requests — loopback isolation is the trust boundary.
 *   - The Python backend is the sole expected caller.
 *   - HMAC request signing is queued for v2 (multi-tenant / remote dispatch).
 *
 * Side-effect free at module load: only `if (import.meta.main)` boots the
 * server. Importing this module for tests does not bind a port.
 */
import { ApprovalGate } from "@ash/safety/approval-gate";
import { SafetyError, type ActionRequest } from "@ash/safety/types";
import { ASH_SIDECAR_HOST, getSidecarPort } from "@ash/bridge/config";

export interface SidecarOpts {
  port?: number;
  hostname?: string;
  enableBashGate?: boolean;
}

export interface Sidecar {
  readonly port: number;
  readonly hostname: string;
  readonly url: string;
  stop(): void;
}

interface ApproveBody {
  action_class: string;
  target: string;
  payload: string;
}

function jsonResponse(status: number, body: object): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function validateApproveBody(raw: unknown): { ok: true; body: ApproveBody } | { ok: false; reason: string } {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, reason: "malformed-payload: expected JSON object" };
  }
  const obj = raw as Record<string, unknown>;
  for (const field of ["action_class", "target", "payload"] as const) {
    if (!(field in obj)) return { ok: false, reason: `missing-field: ${field}` };
    if (typeof obj[field] !== "string") return { ok: false, reason: `wrong-type: ${field} must be string` };
  }
  return { ok: true, body: obj as unknown as ApproveBody };
}

async function handleApprove(req: Request, gate: ApprovalGate): Promise<Response> {
  let parsed: unknown;
  try {
    parsed = await req.json();
  } catch {
    return jsonResponse(400, { ok: false, reason: "malformed-payload: invalid JSON" });
  }
  const validated = validateApproveBody(parsed);
  if (!validated.ok) return jsonResponse(400, { ok: false, reason: validated.reason });

  const actionRequest: ActionRequest = {
    actionClass: validated.body.action_class,
    target: validated.body.target,
    payload: validated.body.payload,
  };

  try {
    const record = gate.approve(actionRequest);
    return jsonResponse(200, {
      ok: true,
      ticket: record.ticket,
      digest: record.digest,
      action_class: record.actionClass,
      target: record.target,
    });
  } catch (err) {
    if (err instanceof SafetyError) {
      return jsonResponse(200, { ok: false, reason: err.message });
    }
    return jsonResponse(500, { ok: false, reason: "internal-error" });
  }
}

function buildFetch(gate: ApprovalGate, gateEnabled: boolean) {
  return async function fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;
    const method = req.method;

    if (path === "/v1/health") {
      if (method !== "GET") return jsonResponse(405, { ok: false, reason: "method-not-allowed" });
      return jsonResponse(200, { ok: true, gate_enabled: gateEnabled });
    }

    if (path === "/v1/approve") {
      if (method !== "POST") return jsonResponse(405, { ok: false, reason: "method-not-allowed" });
      return handleApprove(req, gate);
    }

    return jsonResponse(404, { ok: false, reason: "not-found" });
  };
}

export function createSidecar(opts: SidecarOpts = {}): Sidecar {
  const enableBashGate = opts.enableBashGate;
  const gate = new ApprovalGate(
    undefined,
    enableBashGate === undefined ? {} : { enableBashGate },
  );

  const hostname = opts.hostname ?? ASH_SIDECAR_HOST;
  const requestedPort = opts.port ?? getSidecarPort();

  // Effective gate state for the /v1/health response — mirrors whatever the
  // ApprovalGate constructor settled on (explicit opt > env var > default).
  const gateEnabled =
    enableBashGate !== undefined
      ? enableBashGate
      : (process.env.ASH_BASH_GATE ?? "").toLowerCase() === "on";

  const server = Bun.serve({
    hostname,
    port: requestedPort,
    fetch: buildFetch(gate, gateEnabled),
  });

  return {
    port: server.port,
    hostname: server.hostname,
    url: server.url.toString(),
    stop: () => server.stop(true),
  };
}

if (import.meta.main) {
  const s = createSidecar();
  // eslint-disable-next-line no-console
  console.log(`[ash-bridge] sidecar listening on ${s.url} (loopback-only, no HMAC)`);
}
