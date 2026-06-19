export type GenKind = 'generated' | 'auth' | 'ratelimited' | 'server' | 'toolarge' | 'timeout' | 'dead';

export interface GenBody {
  model: string;
  messages: { role: string; content: string }[];
  max_tokens: number;
}

export function buildGenBody(model: string, maxTokens = 1): GenBody {
  return {
    model,
    messages: [{ role: 'user', content: 'ping' }],
    max_tokens: maxTokens,
  };
}

export function classifyGen(status: number): GenKind {
  if (status === 200) return 'generated';
  if (status === 401 || status === 403) return 'auth';
  if (status === 429) return 'ratelimited';
  if (status === 413) return 'toolarge';
  if ([500, 502, 503, 504].includes(status)) return 'server';
  return 'dead';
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
  timeoutMs = 15000,
): Promise<GenProbe> {
  try {
    const res = await fetchFn(spec.chatUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(buildGenBody(model)),
      signal: AbortSignal.timeout(timeoutMs),
    });

    const status = res.status;

    return {
      ok: status === 200,
      kind: classifyGen(status),
      status,
      at: Date.now(),
    };
  } catch {
    // Tool-failure-closed: a thrown/aborted/garbled fetch degrades to not-live,
    // never propagates and never fabricates "generated" (design §3 law 1).
    return { ok: false, kind: 'timeout', status: 0, at: Date.now() };
  }
}

// New capacity probe functions

export function buildCapacityBody(model: string, approxTokens = 15000): GenBody {
  const fillerLength = Math.max(3 * approxTokens, 1);
  const filler = 'lorem '.repeat(Math.ceil(fillerLength / 'lorem '.length)).slice(0, fillerLength);
  return {
    model,
    messages: [{ role: 'user', content: filler }],
    max_tokens: 1,
  };
}

export async function probeCapacity(
  spec: { id: string; chatUrl: string },
  model: string,
  key: string,
  opts: { approxTokens?: number; timeoutMs?: number } = {},
  fetchFn: typeof fetch = fetch,
): Promise<GenProbe> {
  const controller = new AbortController();
  const { timeoutMs = 20000 } = opts;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const tryFetch = async () => {
    const res = await fetchFn(spec.chatUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(buildCapacityBody(model, opts.approxTokens ?? 15000)),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    const status = res.status;
    return {
      ok: status === 200,
      kind: classifyGen(status),
      status,
      at: Date.now(),
    };
  };

  try {
    return await tryFetch();
  } catch (err) {
    clearTimeout(timeoutId);
    return { ok: false, kind: 'timeout', status: 0, at: Date.now() };
  }
}
