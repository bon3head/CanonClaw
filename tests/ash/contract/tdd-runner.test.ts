import { describe, it, expect } from 'bun:test';
import { runTdd } from '../../../src/ash-core/contract/tdd-runner';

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
    process.env.ASH_SECRET_PROBE = 'leaked';
    try {
      const result = runTdd('node -e "console.log(process.env.ASH_SECRET_PROBE)"');
      expect(result.stdout.trim()).toBe('undefined');
    } finally {
      delete process.env.ASH_SECRET_PROBE;
    }
  });
});
