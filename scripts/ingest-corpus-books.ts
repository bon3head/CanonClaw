#!/usr/bin/env bun
/**
 * Build docs/corpus/ and its manifest from every available source.
 *
 * PDFs are NOT converted here — marker runs out-of-band on the GPU:
 *   marker_single "<book>.pdf" --output_dir <dir> --disable_image_extraction --output_format markdown
 * then point MARKER_DIR at <dir> and re-run this script to fold the books in.
 */
import { join } from "node:path";
import { buildBm25Db } from "../tools/sde-corpus-mcp/src/bm25-db";
import { buildCorpus } from "../tools/sde-corpus-mcp/src/build-corpus";
import { loadCorpus } from "../tools/sde-corpus-mcp/src/corpus";

const corpusDir = process.env.SDE_CORPUS_DIR ?? "docs/corpus";
const books = await buildCorpus({
  corpusDir,
  gentlemanSrc: `${process.env.HOME}/dev/gentleman-programming-book/src/data/book/en`,
  roadmapSrc: "docs/claw-research/tmp/SDE-Interview-and-Prep-Roadmap",
  markerDir: process.env.MARKER_DIR ?? "",
});

for (const book of books) {
  console.log(`${book.id.padEnd(18)} ${String(book.chapterCount).padStart(3)} chapters`);
}
console.log(`\n${books.length} books -> manifest written`);

const corpus = await loadCorpus(corpusDir);
buildBm25Db(corpus.chunks, join(corpusDir, "bm25.sqlite"));
console.log(`BM25 index: ${corpus.chunks.length} chunks -> bm25.sqlite`);
