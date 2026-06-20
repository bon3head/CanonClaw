const FREE_SUFFIXES = [":free"];
// free-tier providers whose default catalog exposes no paid-by-default ids
const FREE_PROVIDERS_ALLOW = new Set(["groq", "cerebras", "sambanova"]);
const PAID_MARKERS = ["gpt-4", "gpt-5", "claude-opus", "claude-sonnet", "claude-haiku", "o1", "o3"];

export function isFreeModelId(modelId: string): boolean {
  const id = modelId.toLowerCase();
  if (PAID_MARKERS.some((m) => id.includes(m))) return false;
  if (FREE_SUFFIXES.some((s) => id.endsWith(s))) return true;
  const provider = id.split("/")[0];
  return FREE_PROVIDERS_ALLOW.has(provider);
}

export function assertFreeOnly(modelIds: string[]): void {
  const paid = modelIds.find((m) => !isFreeModelId(m));
  if (paid) throw new Error(`Paid/unknown model id rejected by free-only guard: ${paid}`);
}
