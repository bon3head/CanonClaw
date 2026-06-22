import { test, expect } from "bun:test";
import { QuotaTracker, QuotaExceededError } from "../../../src/ash-core/inference/quotaTracker";

test("reserveAndRecord increments daily and minute counters", async () => {
  const q = new QuotaTracker({ dailyLimit: 50, minuteLimit: 20 });
  await q.reserveAndRecord();
  const s = q.getQuotaStatus();
  expect(s.dailyUsed).toBe(1);
  expect(s.minuteUsed).toBe(1);
  expect(s.dailyRemaining).toBe(49);
  expect(s.minuteRemaining).toBe(19);
});

test("daily limit throws QuotaExceededError with reset at next UTC midnight", async () => {
  const now = () => new Date("2026-06-22T10:30:00Z");
  const q = new QuotaTracker({ dailyLimit: 2, minuteLimit: 100, now });
  await q.reserveAndRecord();
  await q.reserveAndRecord();
  let caught: unknown;
  try {
    await q.reserveAndRecord();
  } catch (e) {
    caught = e;
  }
  expect(caught).toBeInstanceOf(QuotaExceededError);
  expect((caught as QuotaExceededError).resetTime.toISOString()).toBe("2026-06-23T00:00:00.000Z");
});

test("minute limit throws with reset at next minute boundary", async () => {
  const now = () => new Date("2026-06-22T10:30:45Z");
  const q = new QuotaTracker({ dailyLimit: 100, minuteLimit: 2, now });
  await q.reserveAndRecord();
  await q.reserveAndRecord();
  let caught: unknown;
  try {
    await q.reserveAndRecord();
  } catch (e) {
    caught = e;
  }
  expect(caught).toBeInstanceOf(QuotaExceededError);
  expect((caught as QuotaExceededError).resetTime.toISOString()).toBe("2026-06-22T10:31:00.000Z");
});

test("counters reset when the UTC minute window rolls over", async () => {
  let t = new Date("2026-06-22T10:30:30Z");
  const q = new QuotaTracker({ dailyLimit: 100, minuteLimit: 2, now: () => t });
  await q.reserveAndRecord();
  await q.reserveAndRecord();
  expect(q.getQuotaStatus().minuteUsed).toBe(2);
  t = new Date("2026-06-22T10:31:05Z");
  await q.reserveAndRecord();
  expect(q.getQuotaStatus().minuteUsed).toBe(1);
});

test("concurrent reserves are atomic: 6 against a limit of 5 yields exactly one rejection", async () => {
  const q = new QuotaTracker({ dailyLimit: 5, minuteLimit: 1000 });
  const results = await Promise.allSettled(Array.from({ length: 6 }, () => q.reserveAndRecord()));
  expect(results.filter((r) => r.status === "rejected").length).toBe(1);
  expect(q.getQuotaStatus().dailyUsed).toBe(5);
});
