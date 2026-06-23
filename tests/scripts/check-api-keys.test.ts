import { test, expect, describe, beforeAll } from "bun:test";
import { spawnSync } from "node:child_process";

// Dynamic import with fallback so a not-yet-existing module yields a clean
// assertion RED instead of crashing the file (TDD scaffold).
async function load(): Promise<any> {
  try {
    return await import("../../scripts/check-api-keys.ts");
  } catch {
    return {};
  }
}

describe("check-api-keys pure core", () => {
  test("parseProviderKeys reads API_KEY_<SERVICE>, splits on comma, trims, dedupes, omits empty", async () => {
    const { parseProviderKeys } = await load();
    const fn = parseProviderKeys ?? (() => ({}));
    const out = fn({
      API_KEY_GROQ: "a, b ,a",
      API_KEY_OPENROUTER: "x",
      API_KEY_MISTRAL: "",
      UNRELATED: "z",
    });
    expect(out.groq).toEqual(["a", "b"]);
    expect(out.openrouter).toEqual(["x"]);
    expect(out.mistral).toBeUndefined();
  });

  test("maskSecrets redacts raw API keys (e.g. in a key-file label) but leaves ordinary text intact", async () => {
    const { maskSecrets } = await load();
    const fn = maskSecrets ?? ((s: string) => s);
    // a key-file annotation that contains a raw key must not survive into stdout/JSON
    expect(fn("gsk_ABCDEFGHIJKLMNOPQRSTUVWX1234567890 -- used on a0")).not.toMatch(/gsk_[A-Za-z0-9]{20,}/);
    expect(fn("sk-or-v1-0123456789abcdef0123456789abcdef")).not.toMatch(/[A-Za-z0-9]{32,}/);
    expect(fn("AIzaSyA1B2C3D4E5F6G7H8I9J0K1L2M3N4O5P6Q7")).not.toMatch(/AIza[A-Za-z0-9]{20,}/);
    // ordinary human labels are untouched
    expect(fn("Groq Key 1")).toBe("Groq Key 1");
    expect(fn("used on a0")).toBe("used on a0");
  });

  test("freeModelsOf flags OpenRouter :free + zero-priced; lists all ids for others", async () => {
    const { freeModelsOf } = await load();
    const fn = freeModelsOf ?? (() => []);
    const orModels = [
      { id: "deepseek/deepseek-r1:free" },
      { id: "x/y", pricing: { prompt: "0", completion: "0" } },
      { id: "a/b", pricing: { prompt: "0.0001", completion: "0" } },
    ];
    expect(fn("openrouter", orModels)).toEqual(["deepseek/deepseek-r1:free", "x/y"]);
    expect(fn("groq", [{ id: "llama-3.3-70b-versatile" }, { id: "gpt-oss-120b" }])).toEqual([
      "llama-3.3-70b-versatile",
      "gpt-oss-120b",
    ]);
  });

  test("recommendModel picks the highest-priority reasoning model among live providers", async () => {
    const { recommendModel } = await load();
    const fn = recommendModel ?? (() => null);
    const live = {
      groq: ["llama-3.1-8b-instant", "llama-3.3-70b-versatile"],
      openrouter: ["deepseek/deepseek-r1:free", "x/y"],
    };
    // deepseek-r1 outranks llama-3.3-70b in the priority list
    expect(fn(live)).toMatchObject({
      provider: "openrouter",
      model: "deepseek/deepseek-r1:free",
    });
    // no priority match -> fall back to the first available live model
    expect(fn({ groq: ["some-random-model"] })).toMatchObject({
      provider: "groq",
      model: "some-random-model",
    });
    // nothing live -> null
    expect(fn({})).toBeNull();
  });

  test("recommendModel prefers a FREE model over a higher-priority PAID one, and flags cost", async () => {
    const { recommendModel } = await load();
    const fn = recommendModel ?? (() => null);
    const live = {
      openrouter: ["deepseek/deepseek-r1", "meta-llama/llama-3.3-70b-instruct:free"],
    };
    const free = { openrouter: ["meta-llama/llama-3.3-70b-instruct:free"] };
    // deepseek-r1 outranks llama-3.3-70b, but here it's PAID while llama is FREE → pick free
    expect(fn(live, free)).toMatchObject({
      model: "meta-llama/llama-3.3-70b-instruct:free",
      free: true,
    });
    // nothing free → best paid is returned, explicitly flagged free:false
    expect(fn({ openrouter: ["deepseek/deepseek-r1"] }, { openrouter: [] })).toMatchObject({
      model: "deepseek/deepseek-r1",
      free: false,
    });
  });

  test("recommendModel --coding profile prefers coding models over reasoning ones (free-first)", async () => {
    const { recommendModel } = await load();
    const fn = recommendModel ?? (() => null);
    const live = { openrouter: ["deepseek/deepseek-r1:free", "qwen/qwen3-coder-480b:free"] };
    const free = { openrouter: ["deepseek/deepseek-r1:free", "qwen/qwen3-coder-480b:free"] };
    // coding profile ranks the coder above the reasoner...
    expect(fn(live, free, { profile: "coding" })).toMatchObject({
      model: "qwen/qwen3-coder-480b:free",
      free: true,
    });
    // ...while the default (reasoning) profile still picks deepseek-r1
    expect(fn(live, free)).toMatchObject({ model: "deepseek/deepseek-r1:free" });
  });

  test("isConfirmedDead is true only for repeated auth failures (401/403), never transient", async () => {
    const { isConfirmedDead } = await load();
    const fn = isConfirmedDead ?? (() => false);
    // two consecutive auth failures → genuinely dead key
    expect(fn([{ alive: false, status: 401 }, { alive: false, status: 403 }])).toBe(true);
    // ANY transient signal (429 rate-limit, 5xx, timeout=0) → NOT dead, never pruned
    expect(fn([{ alive: false, status: 401 }, { alive: false, status: 429 }])).toBe(false);
    expect(fn([{ alive: false, status: 500 }, { alive: false, status: 503 }])).toBe(false);
    expect(fn([{ alive: false, status: 0 }, { alive: false, status: 0 }])).toBe(false);
    // alive on either probe → keep
    expect(fn([{ alive: true, status: 200 }, { alive: false, status: 401 }])).toBe(false);
    // a single probe is never enough to confirm
    expect(fn([{ alive: false, status: 401 }])).toBe(false);
  });

  test("fingerprint reveals only a short prefix + last 4, never the secret body", async () => {
    const { fingerprint } = await load();
    const fn = fingerprint ?? (() => "");
    const fp = fn("sk-or-v1-abcdefghijklmnop1234");
    expect(fp).toContain("1234");
    expect(fp).not.toContain("abcdefghij");
    expect(fp.length).toBeLessThan(16);
    // short keys are fully masked
    expect(fn("short")).not.toContain("short");
  });

  test("parseKeysFile extracts provider/label/key + usedOnA0, ignoring emails & EXTRA/MISC", async () => {
    const { parseKeysFile } = await load();
    const fn = parseKeysFile ?? (() => []);
    const text = [
      "emails:",
      "Justin: a@b.com",
      "## GROQ ##",
      "Groq1: gsk_aaa -- used on: A0 (main API page)",
      "Groq2: gsk_bbb -- used on: HF",
      "## OPEN ROUTER ##",
      "Open1: sk-or-ccc",
      "## EXTRA/MISC ##",
      "NewPaltz: sk-fff",
    ].join("\n");
    const out = fn(text);
    expect(out).toContainEqual({ provider: "groq", label: "Groq1", key: "gsk_aaa", usedOnA0: true });
    expect(out).toContainEqual({ provider: "groq", label: "Groq2", key: "gsk_bbb", usedOnA0: false });
    expect(out).toContainEqual({ provider: "openrouter", label: "Open1", key: "sk-or-ccc", usedOnA0: false });
    // emails (pre-section) and EXTRA/MISC (OpenWebUI) are excluded
    expect(out.find((e: any) => e.key === "sk-fff")).toBeUndefined();
    expect(out.find((e: any) => e.label === "Justin")).toBeUndefined();
  });

  test("mergeKeysIntoEnv appends new keys to API_KEY_<SERVICE>, deduped, preserving other lines", async () => {
    const { mergeKeysIntoEnv } = await load();
    const fn = mergeKeysIntoEnv ?? ((e: string) => e);
    const existing = "ROOT_PASSWORD=x\nAPI_KEY_GROQ=g1,g2\n";
    const out = fn(existing, { groq: ["g2", "g3"], cerebras: ["c1"] });
    expect(out).toContain("ROOT_PASSWORD=x"); // untouched line preserved
    expect(out).toMatch(/API_KEY_GROQ=g1,g2,g3/); // g2 deduped, g3 appended
    expect(out).toMatch(/API_KEY_CEREBRAS=c1/); // new provider added
  });

  test("mergeKeysIntoEnv routes gemini keys to the A0 service slot API_KEY_GOOGLE", async () => {
    const { mergeKeysIntoEnv } = await load();
    const fn = mergeKeysIntoEnv ?? ((e: string) => e);
    const out = fn("API_KEY_GOOGLE=g1\n", { gemini: ["g1", "g2"] });
    expect(out).toMatch(/API_KEY_GOOGLE=g1,g2/); // merged into the slot KAME reads
    expect(out).not.toMatch(/API_KEY_GEMINI=/); // never the wrong slot
  });

  test("pruneKeysFromEnv removes only named keys from the A0 service slot, keeping the rest", async () => {
    const { pruneKeysFromEnv } = await load();
    const fn = pruneKeysFromEnv ?? ((e: string) => e);
    const env = "ROOT=x\nAPI_KEY_GOOGLE=g1,g2,g3\nAPI_KEY_GROQ=k1\n";
    const out = fn(env, { gemini: ["g2"] }); // provider id → API_KEY_GOOGLE slot
    expect(out).toContain("ROOT=x"); // untouched line preserved
    expect(out).toContain("API_KEY_GROQ=k1"); // untouched slot preserved
    expect(out).toMatch(/API_KEY_GOOGLE=g1,g3/); // only g2 removed
    expect(out).not.toMatch(/g2/);
  });

  test("remapContainerKeys turns A0 service names into provider ids (google→gemini)", async () => {
    const { remapContainerKeys } = await load();
    const fn = remapContainerKeys ?? ((x: Record<string, string[]>) => x);
    // keys read from the container under API_KEY_GOOGLE must probe as gemini
    expect(fn({ google: ["g1"], groq: ["k1"] })).toEqual({ gemini: ["g1"], groq: ["k1"] });
  });

  test("activeModels extracts chat/utility/embedding as provider:name from _model_config", async () => {
    const { activeModels } = await load();
    const fn = activeModels ?? (() => ({}));
    const cfg = {
      chat_model: { provider: "groq", name: "llama-3.3-70b-versatile" },
      utility_model: { provider: "groq", name: "llama-3.1-8b-instant" },
      embedding_model: { provider: "huggingface", name: "all-MiniLM-L6-v2" },
    };
    expect(fn(cfg)).toEqual({
      chat: "groq:llama-3.3-70b-versatile",
      utility: "groq:llama-3.1-8b-instant",
      embedding: "huggingface:all-MiniLM-L6-v2",
    });
  });

  test("DEFAULT_KEYS_FILE points to the operator key file path", async () => {
    const { DEFAULT_KEYS_FILE } = await load();
    expect(DEFAULT_KEYS_FILE).toBe("/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt");
  });

  test("providerIdToA0Service maps gemini→google for the env-var slot, others identity", async () => {
    const { providerIdToA0Service } = await load();
    const fn = providerIdToA0Service ?? ((s: string) => s);
    // gemini keys live under API_KEY_GOOGLE (A0 names the provider "google")
    expect(fn("gemini")).toBe("google");
    // every other provider id is its own A0 service name
    expect(fn("groq")).toBe("groq");
    expect(fn("openrouter")).toBe("openrouter");
  });

  test("a0ServiceToProviderId maps google→gemini for container reads, others identity", async () => {
    const { a0ServiceToProviderId } = await load();
    const fn = a0ServiceToProviderId ?? ((s: string) => s);
    // a container's API_KEY_GOOGLE pool must probe with the gemini spec
    expect(fn("google")).toBe("gemini");
    expect(fn("groq")).toBe("groq");
    expect(fn("sambanova")).toBe("sambanova");
  });
});

// Live end-to-end: runs the real CLI against the real Agent Zero container keys and
// real provider APIs (network-dependent by design — "tests test real func").
describe("check-api-keys CLI (live)", () => {
  // ONE shared probe of the real container + provider APIs (deep + coding). Re-probing
  // per assertion tripped provider rate limits; cache the result and assert against it.
  let J: any;
  let RAW = "";
  beforeAll(() => {
    const r = spawnSync(
      "bun",
      ["run", "scripts/check-api-keys.ts", "--from-container", "--deep", "--coding", "--json"],
      { encoding: "utf-8", timeout: 120000 },
    );
    expect(r.status).toBe(0);
    RAW = r.stdout;
    J = JSON.parse(r.stdout);
  }, 120000); // deep+coding probe spans every provider; override bun's default hook timeout

  test("reports providers, marks Groq alive, recommends a free model, leaks no keys", () => {
    expect(J.summary.alive).toBeGreaterThan(0);
    expect(J.providers.groq.keys.some((k: any) => k.alive)).toBe(true);
    expect(J.recommendation.model.length).toBeGreaterThan(0);
    // no raw key bodies in the output
    expect(RAW).not.toMatch(/gsk_[A-Za-z0-9]{20,}/);
    expect(RAW).not.toMatch(/sk-or-v1-[A-Za-z0-9]{20,}/);
    // OpenRouter meta-routers surfaced (pareto-code for coding) but NOT bodybuilder
    const slugs = J.openrouter_routers.map((x: any) => x.slug);
    expect(slugs).toContain("openrouter/pareto-code");
    expect(slugs).toContain("openrouter/auto");
    expect(slugs).not.toContain("openrouter/bodybuilder");
    // free is prioritized → the recommendation must be a genuinely free model
    expect(J.recommendation.free).toBe(true);
    // HuggingFace routes to paid providers → it is NOT claimed as free
    expect(J.providers.huggingface.free_models.length).toBe(0);
  });

  test("reports the active model pool + per-key served models (--deep)", () => {
    // active-model awareness: chat surfaced as provider:name + pool depth (assert
    // structure, not a specific provider — the active model is operator-chosen)
    expect(J.active).toBeDefined();
    expect(J.active.chat.model).toMatch(/^[a-z0-9_]+:.+/);
    expect(J.active.chat.pool).toMatch(/\d+\/\d+/);
    // deep: groq keys (always present in the pool) each carry their served-models list
    expect(J.providers.groq.keys[0].models_list.length).toBeGreaterThan(0);
  });

  test("tags the recommendation with the coding profile (--coding)", () => {
    expect(J.profile).toBe("coding");
    expect(J.recommendation.model.length).toBeGreaterThan(0);
  });

  test("--from-container --deep (human) shows the active model and a per-key deep section", () => {
    const r = spawnSync(
      "bun",
      ["run", "scripts/check-api-keys.ts", "--from-container", "--deep"],
      { encoding: "utf-8", timeout: 120000 },
    );
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/ACTIVE MODEL/i); // KAME pool awareness, dev-facing
    expect(r.stdout).toMatch(/DEEP — per-key/i); // per-key served-model counts
    expect(r.stdout).not.toMatch(/gsk_[A-Za-z0-9]{20,}/);
  });

  test("--test-key groq --json emits valid per-key probe JSON honoring the exit-code contract", () => {
    const r = spawnSync(
      "bun",
      ["run", "scripts/check-api-keys.ts", "--test-key", "groq", "--json"],
      { encoding: "utf-8", timeout: 30000 },
    );
    const j = JSON.parse(r.stdout); // valid JSON regardless of live key health
    expect(j.provider).toBe("groq");
    expect(j.label).toBe("Groq");
    expect(j.keys.length).toBeGreaterThan(0);
    expect(j.keys[0]).toHaveProperty("label");
    expect(j.keys[0]).toHaveProperty("fp");
    expect(j.keys[0]).toHaveProperty("alive");
    expect(j.keys[0]).toHaveProperty("latency_ms");
    // CLI contract (check-api-keys.ts:531,557): exit 0 iff ≥1 key alive, else 1.
    // available_models are fetched only from an alive key (:511-512), so alive-count and
    // model-availability move together. Assert the INVARIANT, not a fixed "all alive" —
    // live key health is environment-dependent, so a dead key is not a code regression.
    expect(typeof j.alive).toBe("number");
    expect(r.status).toBe(j.alive > 0 ? 0 : 1);
    expect(j.available_models.length > 0).toBe(j.alive > 0);
    // no raw key bodies in output
    expect(r.stdout).not.toMatch(/gsk_[A-Za-z0-9]{20,}/);
  });

  test("--prune-dead --dry-run runs the prune path non-destructively (never writes)", () => {
    const r = spawnSync(
      "bun",
      ["run", "scripts/check-api-keys.ts", "--prune-dead", "--dry-run"],
      { encoding: "utf-8", timeout: 120000 },
    );
    expect(r.status).toBe(0);
    const out = r.stdout + r.stderr;
    expect(out).toMatch(/prune/i); // ran the prune path, not the health table
    // dry-run is the non-destructive invariant: it reports what it WOULD do (or that there
    // is nothing to remove) but never writes — robust to whether a pool key is currently
    // dead (a dead key is live state, not a code regression).
    expect(out).toMatch(/dry-run|would remove|nothing/i);
  });

  test("--kame-log tails KAME container log lines, not the health table", () => {
    const r = spawnSync(
      "bun",
      ["run", "scripts/check-api-keys.ts", "--kame-log", "40"],
      { encoding: "utf-8", timeout: 30000 },
    );
    expect(r.status).toBe(0);
    // a dedicated log-tail mode, NOT the default health check
    expect(r.stdout).not.toContain("API KEY HEALTH");
  });
});
