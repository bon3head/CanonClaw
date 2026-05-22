/**
 * TS↔Python bridge configuration.
 *
 * Reads three env vars on each call:
 *   ASH_SIDECAR_PORT       (default 4242)
 *   ASH_SIDECAR_TIMEOUT_MS (default 2000)  — used by the Python client
 *
 * The host is intentionally NOT configurable: this bridge is trust-on-loopback.
 * Binding any non-loopback interface would expose the approval gate to off-host
 * callers without authentication. HMAC request signing is a v2 concern.
 */
export const ASH_SIDECAR_HOST = "127.0.0.1" as const;
export const ASH_SIDECAR_PORT_DEFAULT = 4242 as const;
export const ASH_SIDECAR_TIMEOUT_MS_DEFAULT = 2000 as const;

export function getSidecarPort(): number {
  const raw = process.env.ASH_SIDECAR_PORT;
  if (raw === undefined || raw === "") return ASH_SIDECAR_PORT_DEFAULT;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 65535) return ASH_SIDECAR_PORT_DEFAULT;
  return n;
}

export function getSidecarTimeoutMs(): number {
  const raw = process.env.ASH_SIDECAR_TIMEOUT_MS;
  if (raw === undefined || raw === "") return ASH_SIDECAR_TIMEOUT_MS_DEFAULT;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return ASH_SIDECAR_TIMEOUT_MS_DEFAULT;
  return n;
}
