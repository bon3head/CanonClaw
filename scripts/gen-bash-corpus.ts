/**
 * Dev-only golden-corpus generator.
 *
 * Loads tree-sitter-bash via WASM, parses every CORPUS_INPUTS entry, converts
 * each tree to the TsNode shape, and writes golden-corpus.json. web-tree-sitter
 * + tree-sitter-wasms are devDependencies ONLY — this script runs once and the
 * committed JSON becomes the runtime-free oracle for the verbatim bashParser
 * port. Never shipped, never run in CI. Run with Node, not Bun (the old
 * emscripten WASM glue in web-tree-sitter is unstable under Bun).
 *
 * Grammar-package note: the plan named `tree-sitter-wasms`, but its only
 * published version (0.1.13) ships ABI-20-era grammars whose external
 * scanner is incompatible with every modern, Bun/Node-26-loadable
 * web-tree-sitter (verified: `case`/heredoc constructs crash with
 * "resolved is not a function"). The canonical grammar package
 * `tree-sitter-bash@0.25.1` ships a current-ABI (15) prebuilt
 * `tree-sitter-bash.wasm` that loads cleanly under web-tree-sitter@0.25.x
 * and parses the entire corpus with zero failures. It is the correct
 * ABI-matched dev-only oracle source; `meta.grammar` records it honestly.
 *
 * API note: web-tree-sitter@0.25.x exposes named exports `Parser` /
 * `Language` with `Parser.init()`, `Language.load()`,
 * `parser.setLanguage()`, `parser.parse()`.
 *
 * Byte-offset note (CRITICAL): web-tree-sitter@0.25.x reports startIndex /
 * endIndex as UTF-16 code-unit offsets, but Claude Code's bashParser.ts
 * documents — and emits — UTF-8 BYTE offsets. The committed corpus is the
 * oracle for that verbatim parser, so this generator converts every offset
 * to a UTF-8 byte offset. The generated JSON shape ({ meta, entries:[{input,
 * expected:{type,text,startIndex,endIndex,children}}] }) is unchanged; only
 * the offset *values* are corrected to the documented byte-offset contract.
 */
import { Parser, Language } from "web-tree-sitter";
import { writeFileSync, readFileSync } from "node:fs";
import { CORPUS_INPUTS } from "../tests/ash/safety/bash-parser/corpus/inputs.ts";

type TsNode = {
  type: string;
  text: string;
  startIndex: number;
  endIndex: number;
  children: TsNode[];
};

/**
 * Build a lookup from UTF-16 code-unit index -> UTF-8 byte index for `input`.
 * Index `i` (0..input.length) maps to the byte offset of that boundary.
 */
function buildCodeUnitToByte(input: string): number[] {
  const map: number[] = new Array(input.length + 1);
  let byte = 0;
  for (let i = 0; i < input.length; i++) {
    map[i] = byte;
    const code = input.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < input.length) {
      // High surrogate: the surrogate pair is one 4-byte UTF-8 sequence.
      map[i + 1] = byte; // low surrogate boundary collapses onto the same byte
      byte += 4;
      i++;
    } else if (code < 0x80) {
      byte += 1;
    } else if (code < 0x800) {
      byte += 2;
    } else {
      byte += 3;
    }
  }
  map[input.length] = byte;
  return map;
}

function toTsNode(n: any, cuToByte: number[]): TsNode {
  return {
    type: n.type,
    text: n.text,
    startIndex: cuToByte[n.startIndex],
    endIndex: cuToByte[n.endIndex],
    children: n.children.map((c: any) => toTsNode(c, cuToByte)),
  };
}

async function main(): Promise<void> {
  await Parser.init();
  const wasmPath = "node_modules/tree-sitter-bash/tree-sitter-bash.wasm";
  const Bash = await Language.load(readFileSync(wasmPath));
  const parser = new Parser();
  parser.setLanguage(Bash);

  const grammarVersion = JSON.parse(
    readFileSync("node_modules/tree-sitter-bash/package.json", "utf8"),
  ).version;

  const entries = CORPUS_INPUTS.map((input) => {
    const tree = parser.parse(input);
    if (tree === null) {
      throw new Error(`tree-sitter returned null for input: ${JSON.stringify(input)}`);
    }
    const cuToByte = buildCodeUnitToByte(input);
    return { input, expected: toTsNode(tree.rootNode, cuToByte) };
  });

  const corpus = {
    meta: {
      generated: new Date().toISOString(),
      grammar: `tree-sitter-bash@${grammarVersion}`,
      count: entries.length,
    },
    entries,
  };
  writeFileSync(
    "tests/ash/safety/bash-parser/corpus/golden-corpus.json",
    JSON.stringify(corpus, null, 1),
  );
  console.log(`wrote ${entries.length} corpus entries`);
}

main();
