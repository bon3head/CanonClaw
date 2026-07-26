import { join } from "node:path";
import { searchSqlite } from "./tools/sde-corpus-mcp/src/search-sqlite";

const res = searchSqlite(join(process.cwd(), "docs/corpus/bm25.sqlite"), {
  query: "synergizing reasoning acting language models",
  domain: "agent-systems",
});
console.log("Rank 1:", res.passages[0]?.book);
console.log("Passage:\n" + res.passages[0]?.passage);
