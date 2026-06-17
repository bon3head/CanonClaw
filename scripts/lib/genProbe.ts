export type GenKind = "generated" | "auth" | "ratelimited" | "server" | "dead";

export interface GenBody {
  model: string;
  messages: { role: string; content: string }[];
  max_tokens: number;
}

export function buildGenBody(model: string, maxTokens = 1): GenBody {
  return {
    model,
    messages: [{ role: "user", content: "ping" }],
    max_tokens: maxTokens,
  };
}

export function classifyGen(status: number): GenKind {
  if (status === 200) return "generated";
  if (status === 401 || status === 403) return "auth";
  if (status === 429) return "ratelimited";
  if ([500, 502, 503, 504].includes(status)) return "server";
  return "dead";
}

export interface GenProbe {
  ok: boolean;
  kind: GenKind;
  status: number;
  at: number;
}

export function isFresh(probe: GenProbe | undefined, now: number, ttlMs: number): boolean {
  return !!probe && now - probe.at < ttlMs;
}

export async function probeGen(
  spec: { id: string; chatUrl: string },
  model: string,
  key: string,
  fetchFn: typeof fetch = fetch,
): Promise<GenProbe> {
  const res = await fetchFn(spec.chatUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify(buildGenBody(model)),
  });

  const status = res.status;

  return {
    ok: status === 200,
    kind: classifyGen(status),
    status,
    at: Date.now(),
  };
}
