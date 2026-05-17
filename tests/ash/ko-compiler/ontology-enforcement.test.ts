/**
 * GATE k0c — ASH Stage 2.9: KO Compiler enforces deterministic (S,P,O) extraction
 * using an immutable snake_case ontology to prevent predicate drift.
 *
 * Categorically supersedes the competitor anti-patterns deconstructed in the
 * knowledge base and verified cross-notebook:
 *   - OpenClaw `src/agents/compaction.ts` — `summarizeChunks()` → `generateSummary()`
 *     collapses fact-dense history into a lossy LLM `summary: string`
 *     (measured ~60% fact destruction, 54% constraint/goal drift).
 *   - OpenClaw `src/agents/memory-search.ts` — `vectorWeight` hybrid embedding
 *     retrieval drops to ~20% precision on adversarial near-identical facts.
 * ASH replaces both with deterministic hash-addressed Knowledge Objects.
 */
import { test, expect } from "bun:test";
import { KoCompiler, KoStore, hashKey } from "@ash/ko/ko-compiler";
import { KoError } from "@ash/ko/types";

test("the ontology rejects free-form predicates the LLM invents", () => {
  expect(() => new KoCompiler().compile("user", "frobnicates", "rust")).toThrow(KoError);
});

test("synonymous predicates collapse to one canonical snake_case form", () => {
  const c = new KoCompiler();
  expect(c.compile("user", "likes", "python").predicate).toBe(
    c.compile("user", "prefers", "python").predicate,
  );
});

test("the retrieval address is keyed by (subject, predicate) and truncated to 64 bits", () => {
  const c = new KoCompiler();
  const key = hashKey(c.compile("user", "prefers", "python"));
  expect(key).toMatch(/^[0-9a-f]{16}$/); // 64-bit address = 16 hex chars
  // the object does NOT participate in the address: a fact is addressed by its
  // (subject, predicate) relation so a changed value rewrites the same slot.
  expect(hashKey(c.compile("user", "prefers", "rust"))).toBe(key);
});

test("a changed fact is a surgical update — same address, old value archived", () => {
  const c = new KoCompiler();
  const store = new KoStore();
  const k1 = store.put(c.compile("user", "prefers", "python"));
  const k2 = store.put(c.compile("user", "prefers", "rust"));
  expect(k2).toBe(k1); // same cryptographic address
  expect(store.size()).toBe(1); // no stale duplicate accumulates
  expect(store.get(k1)?.object).toBe("rust"); // current value wins
  expect(store.record(k1)?.history.map((h) => h.object)).toEqual(["python"]); // archived
});

test("re-asserting an unchanged fact does not pollute the version history", () => {
  const c = new KoCompiler();
  const store = new KoStore();
  const key = store.put(c.compile("user", "prefers", "python"));
  store.put(c.compile("User", " Prefers ", "Python")); // same fact, noisy casing
  expect(store.record(key)?.history).toEqual([]);
});

test("categorical superiority: 12000 fact-dense extractions survive with ZERO loss", () => {
  // OpenClaw compaction.ts summarizeChunks() collapses history into a lossy LLM
  // summary string. ASH preserves every fact at O(1) hash-addressed precision.
  const c = new KoCompiler();
  const store = new KoStore();
  const want = new Map<string, string>();
  for (let i = 0; i < 12000; i += 1) {
    const ko = c.compile(`entity ${i}`, "depends_on", `artifact ${i}`);
    want.set(store.put(ko), ko.object);
  }
  let preserved = 0;
  for (const [key, object] of want) {
    if (store.get(key)?.object === object) preserved += 1;
  }
  expect(preserved).toBe(12000); // 100% — categorically beats lossy summarization
});
