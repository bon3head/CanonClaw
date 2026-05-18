import { describe, it, expect } from 'bun:test';
import { runTdd, TddParseError } from '../../../src/ash-core/contract/tdd-runner';

describe('runTdd', () => {
  it('captures stdout and reports a passing command', () => {
    const result = runTdd('node -e "console.log(\'hello-pipe\')"');
    expect(result.passed).toBe(true);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('hello-pipe');
  });

  it('reports a non-zero exit as not passed', () => {
    const result = runTdd('node -e "process.exit(1)"');
    expect(result.passed).toBe(false);
    expect(result.exitCode).toBe(1);
  });

  it('spawns with a scrubbed environment (no inherited secrets)', () => {
    process.env.ASH_SECRET_PROBE = 'internal';
    try {
      const result = runTdd('node -e "console.log(process.env.ASH_SECRET_PROBE)"');
      expect(result.stdout.trim()).toBe('undefined');
    } finally {
      delete process.env.ASH_SECRET_PROBE;
    }
  });

  // I-1: unclosed quote must throw TddParseError (not silently truncate)
  it('throws TddParseError when command has an unclosed double quote', () => {
    expect(() => runTdd('node -e "console.log(hello')).toThrow(TddParseError);
  });

  it('throws TddParseError when command has an unclosed single quote', () => {
    expect(() => runTdd("node -e 'console.log(hello")).toThrow(TddParseError);
  });

  // I-2: stderr must be captured into TddResult
  it('captures stderr content when the subprocess writes to stderr', () => {
    const result = runTdd('node -e "process.stderr.write(\'boom\')"');
    expect(result.stderr).toContain('boom');
  });

  it('sets stderr to empty string (not undefined) when no stderr is emitted', () => {
    const result = runTdd('node -e "console.log(\'quiet\')"');
    expect(result.stderr).toBe('');
  });
});
