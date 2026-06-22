/**
 * Daily + per-minute free-model quota tracker — clean-room of openrouter-mcp
 * free/quota.py (QuotaTracker). Defaults grounded against OpenRouter ":free"
 * tiers (20/min, 50/day; dailyLimit is a constructor param so a credit tier can
 * raise it to 1000). Atomic reserve: the check->increment critical section is
 * synchronous (no internal await), so the event loop runs each call to completion
 * — no mutex needed (proven by the concurrent-reserve test). If a future await is
 * introduced into that section (e.g. v2 server reconcile), add a Promise-mutex then.
 */

export class QuotaExceededError extends Error {
  readonly resetTime: Date;
  constructor(message: string, resetTime: Date) {
    super(message);
    this.name = "QuotaExceededError";
    this.resetTime = resetTime;
  }
}

export interface QuotaStatus {
  dailyUsed: number;
  dailyLimit: number;
  dailyRemaining: number;
  minuteUsed: number;
  minuteLimit: number;
  minuteRemaining: number;
}

export interface QuotaTrackerOptions {
  dailyLimit?: number;
  minuteLimit?: number;
  now?: () => Date;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MS_PER_MINUTE = 60 * 1000;

function utcDayStart(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
}

function utcMinuteStart(d: Date): Date {
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), 0, 0),
  );
}

export class QuotaTracker {
  private readonly dailyLimit: number;
  private readonly minuteLimit: number;
  private readonly now: () => Date;
  private dailyCount = 0;
  private minuteCount = 0;
  private dayStart: Date;
  private minuteStart: Date;

  constructor(opts: QuotaTrackerOptions = {}) {
    this.dailyLimit = opts.dailyLimit ?? 50;
    this.minuteLimit = opts.minuteLimit ?? 20;
    this.now = opts.now ?? (() => new Date());
    const n = this.now();
    this.dayStart = utcDayStart(n);
    this.minuteStart = utcMinuteStart(n);
  }

  private maybeReset(): void {
    const n = this.now();
    const ds = utcDayStart(n);
    if (ds.getTime() > this.dayStart.getTime()) {
      this.dailyCount = 0;
      this.dayStart = ds;
    }
    const ms = utcMinuteStart(n);
    if (ms.getTime() > this.minuteStart.getTime()) {
      this.minuteCount = 0;
      this.minuteStart = ms;
    }
  }

  async reserveAndRecord(): Promise<void> {
    this.maybeReset();
    if (this.dailyCount >= this.dailyLimit) {
      throw new QuotaExceededError(
        `daily free-model limit (${this.dailyLimit}) reached`,
        new Date(this.dayStart.getTime() + MS_PER_DAY),
      );
    }
    if (this.minuteCount >= this.minuteLimit) {
      throw new QuotaExceededError(
        `per-minute free-model limit (${this.minuteLimit}) reached`,
        new Date(this.minuteStart.getTime() + MS_PER_MINUTE),
      );
    }
    this.dailyCount += 1;
    this.minuteCount += 1;
  }

  getQuotaStatus(): QuotaStatus {
    return {
      dailyUsed: this.dailyCount,
      dailyLimit: this.dailyLimit,
      dailyRemaining: Math.max(0, this.dailyLimit - this.dailyCount),
      minuteUsed: this.minuteCount,
      minuteLimit: this.minuteLimit,
      minuteRemaining: Math.max(0, this.minuteLimit - this.minuteCount),
    };
  }
}
