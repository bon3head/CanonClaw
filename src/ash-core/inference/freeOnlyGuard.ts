const FREE_SUFFIXES = [":free"];
// free-tier providers whose default catalog exposes no paid-by-default ids
// (nvidia_nim: integrate.api.nvidia.com dev tier is free by construction — solo arc L2/L4)
const FREE_PROVIDERS_ALLOW = new Set(["groq", "cerebras", "sambanova", "nvidia_nim"]);
// Whole-id matches for OpenRouter's zero-cost Free Models Router (the free-any
// fallback). Exact strings — not a prefix/suffix rule — to stay fail-closed.
// LiteLLM requires the double-prefix form (PROVIDER-MODELS-REFERENCE §B); the
// bare form is the direct-API spelling. The paid-capable Auto Router
// (openrouter/auto) is deliberately NOT listed.
const FREE_ROUTER_IDS = new Set(["openrouter/openrouter/free", "openrouter/free"]);
const PAID_MARKERS = ["gpt-4", "gpt-5", "claude-opus", "claude-sonnet", "claude-haiku", "o1", "o3"];

export function isFreeModelId(modelId: string): boolean {
  const id = modelId.toLowerCase();
  if (PAID_MARKERS.some((m) => id.includes(m))) return false;
  if (FREE_SUFFIXES.some((s) => id.endsWith(s))) return true;
  if (FREE_ROUTER_IDS.has(id)) return true;
  const provider = id.split("/")[0];
  return FREE_PROVIDERS_ALLOW.has(provider);
}

export function assertFreeOnly(modelIds: string[]): void {
  const paid = modelIds.find((m) => !isFreeModelId(m));
  if (paid) throw new Error(`Paid/unknown model id rejected by free-only guard: ${paid}`);
}
