import { test, expect } from "bun:test";
import { KoCompiler, KoStore } from "@ash/ko/ko-compiler";
import type { KnowledgeObject } from "@ash/ko/types";

test("hash-based retrieval accuracy stays at 100% beyond 10000 extractions", () => {
  const compiler = new KoCompiler();
  const store = new KoStore();
  const kos: KnowledgeObject[] = [];
  const keys: string[] = [];

  for (let i = 0; i < 12000; i += 1) {
    const ko = compiler.compile(`subject ${i}`, "uses", `object ${i}`);
    kos.push(ko);
    keys.push(store.put(ko));
  }
  expect(store.size()).toBe(12000);
  expect(new Set(keys).size).toBe(12000); // every extraction has a distinct key

  let hits = 0;
  for (let i = 0; i < 12000; i += 1) {
    const got = store.get(keys[i] as string);
    const want = kos[i] as KnowledgeObject;
    if (
      got &&
      got.subject === want.subject &&
      got.predicate === want.predicate &&
      got.object === want.object
    ) {
      hits += 1;
    }
  }
  expect(hits).toBe(12000);
});
