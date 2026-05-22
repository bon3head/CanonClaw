import { describe, it, expect } from 'vitest';
import {
  withInstrumentation,
  computeTreeMetrics,
  buildLabMetrics,
} from '../src/workers/lab-instrumentation.ts';

describe('lab-instrumentation', () => {
  it('counts byteRead and regexExec for charCodeAt/slice/startsWith/.exec on the source', () => {
    const code = 'echo hello world';
    const re = /hello/;
    const instr = withInstrumentation(code, () => {
      // 3 charCodeAt calls
      code.charCodeAt(0);
      code.charCodeAt(5);
      code.charCodeAt(10);
      // slice of 5 bytes
      code.slice(0, 5);
      // startsWith — reads 4 bytes
      code.startsWith('echo');
      // regex exec
      re.exec(code);
      return null;
    });
    expect(instr.metrics.regexExecCount).toBe(1);
    // byteReadCount = 3 (charCodeAt) + 5 (slice) + 4 (startsWith) = 12
    expect(instr.metrics.byteReadCount).toBe(12);
    expect(instr.metrics.byteReadHeatmap[0]).toBeGreaterThan(0);
  });

  it('does NOT count reads against unrelated strings', () => {
    const code = 'echo hello world';
    const other = 'something else entirely';
    const instr = withInstrumentation(code, () => {
      other.charCodeAt(0);
      other.slice(0, 5);
      other.startsWith('some');
      return null;
    });
    expect(instr.metrics.byteReadCount).toBe(0);
  });

  it('restores String/RegExp prototypes even when the inner function throws', () => {
    const code = 'abcdef';
    const origCharCodeAt = String.prototype.charCodeAt;
    const origSlice = String.prototype.slice;
    const origStartsWith = String.prototype.startsWith;
    const origExec = RegExp.prototype.exec;

    expect(() =>
      withInstrumentation(code, () => {
        throw new Error('boom');
      }),
    ).toThrow('boom');

    expect(String.prototype.charCodeAt).toBe(origCharCodeAt);
    expect(String.prototype.slice).toBe(origSlice);
    expect(String.prototype.startsWith).toBe(origStartsWith);
    expect(RegExp.prototype.exec).toBe(origExec);
  });

  it('returns identical results between instrumented and non-instrumented runs', () => {
    const code = 'echo hello';
    const re = /hello/;
    const direct = re.exec(code);
    const instr = withInstrumentation(code, () => re.exec(code));
    expect(instr.result?.[0]).toBe(direct?.[0]);
  });

  it('computeTreeMetrics produces correct histogram, depth, and fanout', () => {
    // Synthetic tree:
    //   program (start 0 end 10)
    //   ├── command (start 0 end 4)
    //   │   ├── word (start 0 end 4)
    //   └── command (start 5 end 10)
    //       ├── word (start 5 end 9)
    //       ├── word (start 9 end 10)
    const root = {
      type: 'program',
      startIndex: 0,
      endIndex: 10,
      children: [
        {
          type: 'command',
          startIndex: 0,
          endIndex: 4,
          children: [{ type: 'word', startIndex: 0, endIndex: 4, children: [] }],
        },
        {
          type: 'command',
          startIndex: 5,
          endIndex: 10,
          children: [
            { type: 'word', startIndex: 5, endIndex: 9, children: [] },
            { type: 'word', startIndex: 9, endIndex: 10, children: [] },
          ],
        },
      ],
    };
    const m = computeTreeMetrics(root, 10);
    expect(m.totalNodes).toBe(6);
    expect(m.maxDepth).toBe(2);
    // non-leaf nodes: program (2 children), command#1 (1), command#2 (2) -> avg = 5/3 = 1.67
    expect(m.avgFanout).toBeCloseTo(1.67, 1);
    expect(m.nodeTypeHistogram).toEqual({ program: 1, command: 2, word: 3 });
    // byte 0: program + command#1 + word = depth 3
    expect(m.astNestingDepth[0]).toBe(3);
    // byte 4: only program (command#1 ends at 4, exclusive) = depth 1
    expect(m.astNestingDepth[4]).toBe(1);
    // byte 5: program + command#2 + word = depth 3
    expect(m.astNestingDepth[5]).toBe(3);
  });

  it('computeTreeMetrics handles null root cleanly', () => {
    const m = computeTreeMetrics(null, 10);
    expect(m.totalNodes).toBe(0);
    expect(m.maxDepth).toBe(0);
    expect(m.avgFanout).toBe(0);
    expect(m.nodeTypeHistogram).toEqual({});
    expect(m.astNestingDepth.length).toBe(10);
    expect(m.astNestingDepth[0]).toBe(0);
  });

  it('buildLabMetrics composes instrumentation + tree-walk into one record', () => {
    const code = 'abc';
    const root = { type: 'program', startIndex: 0, endIndex: 3, children: [] };
    const instr = withInstrumentation(code, () => {
      code.charCodeAt(0);
      return null;
    });
    const m = buildLabMetrics(instr, root, code.length);
    expect(m.totalNodes).toBe(1);
    expect(m.byteReadCount).toBe(1);
    expect(m.nodeTypeHistogram).toEqual({ program: 1 });
  });
});
