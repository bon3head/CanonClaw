import { join } from "node:path";
import { searchSqlite } from "../tools/sde-corpus-mcp/src/search-sqlite";

async function run() {
  const dbPath = join(process.cwd(), "docs/corpus/bm25.sqlite");

  const res1 = searchSqlite(dbPath, { query: "verbal reinforcement learning actor critic" });
  if (res1.passages.length > 0) {
    const hit = res1.passages[0];
    console.log(`- Top hit for query "verbal reinforcement learning actor critic":`);
    console.log(`  - book: ${hit.book}`);
    console.log(`  - sourceuri: ${hit.sourceuri}`);
  } else {
    console.log(`- Top hit for query "verbal reinforcement learning actor critic": [NONE]`);
  }

  const res2 = searchSqlite(dbPath, {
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
