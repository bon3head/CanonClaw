import { join } from "node:path";
import { loadCorpus } from "../tools/sde-corpus-mcp/src/corpus";
import { searchBooks } from "../tools/sde-corpus-mcp/src/search";

async function run() {
  const corpus = await loadCorpus(join(process.cwd(), "docs/corpus"));

  console.log(`- Total chunks in 4-book corpus: ${corpus.chunks.length}`);

  const res1 = searchBooks(corpus, { query: "verbal reinforcement learning actor critic" });
  if (res1.passages.length > 0) {
    const hit = res1.passages[0];
    console.log(`- Top hit for query "verbal reinforcement learning actor critic":`);
    console.log(`  - book: ${hit.book}`);
    console.log(`  - sourceuri: ${hit.sourceuri}`);
  } else {
    console.log(`- Top hit for query "verbal reinforcement learning actor critic": [NONE]`);
  }

  const res2 = searchBooks(corpus, {
    query: "verbal reinforcement learning actor critic",
    domain: "agent-systems",
  });
  console.log(
    `- Domain filter check: \`agent-systems\` domain query returned ${res2.passages.length} results`,
  );
  if (res2.passages.length > 0) {
    console.log(
      `  Unexpected books: ${Array.from(new Set(res2.passages.map((p) => p.book))).join(", ")}`,
    );
  }
}
run();
