/** A controllable monotonic clock for time-dependent ASH tests. */
export function mutableClock(start = 0) {
  let t = start;
  return {
    now: (): number => t,
    advance: (ms: number): void => {
      t += ms;
    },
  };
}
