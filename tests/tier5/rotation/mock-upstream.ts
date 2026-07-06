export type Phase = {
  status: number;
  body: object | null;
  headers?: Record<string, string>;
  sticky?: boolean; // documentation-only at call sites: runtime stickiness is derived from queue length, this flag is never read
};

export type MockUpstream = {
  port: number;
  url: string;
  script(model: string, phases: Phase[]): Promise<void>;
  hits(): Promise<Record<string, number>>;
  reset(): Promise<void>;
  stop(): void;
};

function successCompletion(model: string) {
  return {
    id: `chatcmpl-mock-${Date.now()}`,
    object: "chat.completion",
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [
      {
        index: 0,
        message: { role: "assistant", content: "MOCK OK" },
        finish_reason: "stop",
      },
    ],
    usage: { prompt_tokens: 1, completion_tokens: 2, total_tokens: 3 },
  };
}

export async function startMockUpstream(): Promise<MockUpstream> {
  const scripts = new Map<string, Phase[]>();
  const hitCounts = new Map<string, number>();

  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);

      if (url.pathname === "/__script" && req.method === "POST") {
        const { model, phases } = (await req.json()) as { model: string; phases: Phase[] };
        scripts.set(model, [...phases]);
        return Response.json({ ok: true });
      }
      if (url.pathname === "/__script" && req.method === "GET") {
        return Response.json({ hits: Object.fromEntries(hitCounts) });
      }
      if (url.pathname === "/__reset" && req.method === "POST") {
        scripts.clear();
        hitCounts.clear();
        return Response.json({ ok: true });
      }
      if (url.pathname === "/v1/models") {
        return Response.json({
          object: "list",
          data: [...scripts.keys()].map((id) => ({ id, object: "model", owned_by: "mock" })),
        });
      }
      if (url.pathname === "/v1/chat/completions" && req.method === "POST") {
        const body = (await req.json()) as { model: string };
        const model = body.model;
        hitCounts.set(model, (hitCounts.get(model) ?? 0) + 1);
        const queue = scripts.get(model);
        if (!queue || queue.length === 0) {
          return Response.json(
            { error: { message: `no script for model ${model}`, code: 404 } },
            { status: 404 },
          );
        }
        // last remaining phase repeats forever regardless of .sticky — the flag only documents intent
        const phase = queue.length === 1 ? queue[0] : (queue.shift() as Phase);
        const payload = phase.body ?? successCompletion(model);
        return Response.json(payload, { status: phase.status, headers: phase.headers ?? {} });
      }
      return new Response("not found", { status: 404 });
    },
  });

  const port = server.port;
  const url = `http://127.0.0.1:${port}`;
  const post = (path: string, payload: object) =>
    fetch(`${url}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

  return {
    port,
    url,
    async script(model, phases) {
      await post("/__script", { model, phases });
    },
    async hits() {
      const r = await fetch(`${url}/__script`);
      const j = (await r.json()) as { hits: Record<string, number> };
      return j.hits;
    },
    async reset() {
      await post("/__reset", {});
    },
    stop() {
      server.stop(true);
    },
  };
}
