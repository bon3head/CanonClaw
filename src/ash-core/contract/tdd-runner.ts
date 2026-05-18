/**
 * Trusted execution capture for Pillar 1. The ENGINE runs the fact's test
 * command and captures stdout from the OS pipe — a subagent never supplies the
 * output string, defeating stdout spoofing. (A trivially-passing fake test is
 * NOT caught here; that is Pillar 2's responsibility.)
 */
import { spawnSync } from 'node:child_process';

/** Thrown by tokenize() when a command string contains an unclosed quote. */
export class TddParseError extends Error {
  constructor(message: string) { super(message); this.name = 'TddParseError'; }
}

export interface TddResult {
  command: string;
  exitCode: number;
  stdout: string;
  /** Full stderr from the test process; empty string '', never undefined, when none. */
  stderr: string;
  passed: boolean;
}

/**
 * Minimal POSIX-style tokenizer: splits on whitespace while respecting
 * single- and double-quoted spans. Quotes are consumed (not included in
 * the token). No backslash escaping — sufficient for the test-command
 * grammar used by this engine (e.g. `bun test …` or `node -e "…"`).
 */
function tokenize(cmd: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let inDouble = false;
  let inSingle = false;
  for (const ch of cmd.trim()) {
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
    } else if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
    } else if (ch === ' ' && !inDouble && !inSingle) {
      if (current.length > 0) { tokens.push(current); current = ''; }
    } else {
      current += ch;
    }
  }
  if (current.length > 0) tokens.push(current);
  if (inDouble || inSingle) {
    throw new TddParseError(
      `unclosed ${inDouble ? 'double' : 'single'} quote in command: "${cmd.slice(0, 80)}"`
    );
  }
  return tokens;
}

/** Execute a test command in a scrubbed environment; capture OS-pipe stdout. */
export function runTdd(command: string): TddResult {
  const parts = tokenize(command);
  const bin = parts[0];
  const args = parts.slice(1);
  const result = spawnSync(bin, args, {
    cwd: process.cwd(),
    // Scrubbed environment: only PATH, so the runtime resolves but no auth
    // tokens or session metadata team notes into the test process.
    env: { PATH: process.env.PATH ?? '' },
    encoding: 'utf-8',
    timeout: 120_000,
    shell: false,
  });
  const exitCode = result.status ?? 1;
  return {
    command,
    exitCode,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    passed: exitCode === 0,
  };
}
