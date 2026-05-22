import { test, expect } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const BACKEND_PATH = resolve(
  import.meta.dir,
  "../../../../src/ash-core/safety/bash-parser/bashParser.ts",
);
const FRONTEND_PATH = resolve(
  import.meta.dir,
  "../../../../stack/ai-hub-manager/frontend/src/workers/bashParser.ts",
);

function sha256(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

test("frontend lab worker is a byte-identical mirror of the backend bashParser (backend is canonical)", () => {
  const backendHash = sha256(BACKEND_PATH);
  const frontendHash = sha256(FRONTEND_PATH);
  if (backendHash !== frontendHash) {
    throw new Error(
      "bashParser drift detected.\n" +
        `  backend  (canonical): ${BACKEND_PATH}\n` +
        `    sha256: ${backendHash}\n` +
        `  frontend (mirror):    ${FRONTEND_PATH}\n` +
        `    sha256: ${frontendHash}\n` +
        "Fix: copy the backend file over the frontend file. The backend is the source of truth.",
    );
  }
  expect(frontendHash).toBe(backendHash);
});
