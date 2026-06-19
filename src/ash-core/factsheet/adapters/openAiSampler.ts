/** Real OpenAI-compatible Sampler adapter.
 * Injects `fetchFn` so tests use a fake — NO real network in unit tests.
 * Fail-closed: any non-200, JSON-parse error, or missing content field => that
 * sample is SKIPPED. Returns only successfully-parsed samples (may be < N, may be []).
 * NEVER fabricates agreement. NO api key literal in this file.
 */
import type { Sampler } from "../types";

export function makeOpenAiSampler(
  fetchFn: typeof fetch,
  baseUrl: string,
  apiKeyEnv: string,
): Sampler {
  return {
    async sample(task: string, n: number): Promise<string[]> {
      if (n <= 0) return [];

      const apiKey = process.env[apiKeyEnv] ?? "";
      const url = `${baseUrl}/chat/completions`;

      const results: string[] = [];

      for (let i = 0; i < n; i++) {
        try {
          const resp = await fetchFn(url, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              messages: [{ role: "user", content: task }],
            }),
          });

          if (!resp.ok) {
            // Non-200: skip this sample (fail-closed)
            continue;
          }

          let data: unknown;
          try {
            data = await resp.json();
          } catch {
            // JSON parse error: skip (fail-closed)
            continue;
          }

          // Extract content — fail-closed on missing fields
          const content =
            data !== null &&
            typeof data === "object" &&
            "choices" in data &&
            Array.isArray((data as { choices: unknown }).choices) &&
            (data as { choices: unknown[] }).choices.length > 0
              ? (
                  (data as { choices: { message?: { content?: unknown } }[] }).choices[0]
                    ?.message?.content
                )
              : undefined;

          if (typeof content === "string") {
            results.push(content);
          }
          // Missing or non-string content: skip (fail-closed)
        } catch {
          // fetch threw (network error, etc.): skip this sample (fail-closed)
          continue;
        }
      }

      return results;
    },
  };
}
