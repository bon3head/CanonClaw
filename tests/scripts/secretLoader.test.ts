import { test, expect } from "bun:test";
import { maskApiKey, validateApiKey, resolveApiKey } from "../../scripts/lib/secretLoader";

test("maskApiKey shows first 8 + last 4, redacts the middle", () => {
  expect(maskApiKey("sk-or-v1-abcdef1234567890")).toBe("sk-or-v1...7890");
});

test("maskApiKey fully redacts a too-short key", () => {
  expect(maskApiKey("short")).toBe("****");
});

test("validateApiKey accepts well-formed multi-provider keys, rejects short/bad-charset", () => {
  expect(validateApiKey("sk-or-v1-abcdef1234567890abcd").valid).toBe(true); // openrouter
  expect(validateApiKey("gsk_abcdefghijklmnopqrstuvwx").valid).toBe(true); // groq
  expect(validateApiKey("short").valid).toBe(false);
  expect(validateApiKey("has spaces and !!! chars").valid).toBe(false);
});

test("resolveApiKey prefers env, falls back to the secret-file, else null", () => {
  const fromEnv = resolveApiKey("API_KEY_OPENROUTER", {
    env: { API_KEY_OPENROUTER: "sk-or-v1-realkey1234567890" },
    readSecret: () => null,
  });
  expect(fromEnv.key).toBe("sk-or-v1-realkey1234567890");
  expect(fromEnv.source).toBe("env");

  const fromFile = resolveApiKey("API_KEY_GROQ", {
    env: {},
    readSecret: (n) => (n === "API_KEY_GROQ" ? "gsk_fromsecretfile12345678" : null),
  });
  expect(fromFile.key).toBe("gsk_fromsecretfile12345678");
  expect(fromFile.source).toBe("secret-file");

  const none = resolveApiKey("API_KEY_MISSING", { env: {}, readSecret: () => null });
  expect(none.key).toBeNull();
  expect(none.source).toBeNull();
});
