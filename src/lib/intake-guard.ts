import { randomUUID } from "node:crypto";
import { isIP } from "node:net";

export const MAX_REQUESTS_PER_IP_PER_HOUR = 10;
export const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1_000;
export const DAILY_SPEND_CAP_NANO_USD = 5_000_000_000;
export const OPENAI_INPUT_NANO_USD_PER_TOKEN = 150;
export const OPENAI_OUTPUT_NANO_USD_PER_TOKEN = 600;
export const MAX_COMPLETION_TOKENS = 1_200;
const INPUT_TOKEN_SAFETY_MARGIN = 1_024;
const DAILY_KEY_TTL_SECONDS = 2 * 24 * 60 * 60;

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

export interface IntakeGuardStore {
  checkRateLimit(ip: string, nowMs?: number): Promise<RateLimitDecision>;
  reserveDailySpend(dayKey: string, amountNanoUsd: number): Promise<boolean>;
  settleDailySpend(
    dayKey: string,
    reservedNanoUsd: number,
    actualNanoUsd: number,
  ): Promise<void>;
  releaseDailySpend(dayKey: string, reservedNanoUsd: number): Promise<void>;
}

function assertNanoUsd(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer`);
  }
}

export function calculateUsageCostNanoUsd(
  inputTokens: number,
  outputTokens: number,
): number {
  assertNanoUsd(inputTokens, "Input token count");
  assertNanoUsd(outputTokens, "Output token count");
  const cost =
    inputTokens * OPENAI_INPUT_NANO_USD_PER_TOKEN +
    outputTokens * OPENAI_OUTPUT_NANO_USD_PER_TOKEN;
  assertNanoUsd(cost, "Usage cost");
  return cost;
}

export function estimateRequestReservationNanoUsd(
  serializedOpenAIRequest: string,
): number {
  const estimatedInputTokens =
    new TextEncoder().encode(serializedOpenAIRequest).length +
    INPUT_TOKEN_SAFETY_MARGIN;
  return calculateUsageCostNanoUsd(estimatedInputTokens, MAX_COMPLETION_TOKENS);
}

export function getUtcDayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getClientIp(headers: Headers): string {
  const forwardedIp = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const directIp = headers.get("x-real-ip")?.trim();
  for (const candidate of [directIp, forwardedIp]) {
    if (candidate && isIP(candidate)) {
      return candidate;
    }
  }
  return "unknown";
}

export class InMemoryIntakeGuardStore implements IntakeGuardStore {
  private readonly requestsByIp = new Map<string, number[]>();
  private readonly spendByDay = new Map<string, number>();
  private rateLimitChecks = 0;

  async checkRateLimit(
    ip: string,
    nowMs = Date.now(),
  ): Promise<RateLimitDecision> {
    const key = ip || "unknown";
    const cutoff = nowMs - RATE_LIMIT_WINDOW_MS;
    const recentRequests = (this.requestsByIp.get(key) ?? []).filter(
      (timestamp) => timestamp > cutoff,
    );

    if (recentRequests.length >= MAX_REQUESTS_PER_IP_PER_HOUR) {
      this.requestsByIp.set(key, recentRequests);
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil(
            (recentRequests[0]! + RATE_LIMIT_WINDOW_MS - nowMs) / 1_000,
          ),
        ),
      };
    }

    recentRequests.push(nowMs);
    this.requestsByIp.set(key, recentRequests);
    this.rateLimitChecks += 1;
    if (this.rateLimitChecks % 100 === 0 || this.requestsByIp.size > 10_000) {
      for (const [trackedIp, timestamps] of this.requestsByIp) {
        const remaining = timestamps.filter((timestamp) => timestamp > cutoff);
        if (remaining.length === 0) {
          this.requestsByIp.delete(trackedIp);
        } else {
          this.requestsByIp.set(trackedIp, remaining);
        }
      }
    }

    return { allowed: true, retryAfterSeconds: 0 };
  }

  async reserveDailySpend(
    dayKey: string,
    amountNanoUsd: number,
  ): Promise<boolean> {
    assertNanoUsd(amountNanoUsd, "Spend reservation");
    const currentSpend = this.spendByDay.get(dayKey) ?? 0;
    if (currentSpend + amountNanoUsd > DAILY_SPEND_CAP_NANO_USD) {
      return false;
    }
    this.spendByDay.set(dayKey, currentSpend + amountNanoUsd);
    this.removeExpiredDays(dayKey);
    return true;
  }

  async settleDailySpend(
    dayKey: string,
    reservedNanoUsd: number,
    actualNanoUsd: number,
  ): Promise<void> {
    assertNanoUsd(reservedNanoUsd, "Spend reservation");
    assertNanoUsd(actualNanoUsd, "Actual spend");
    if (actualNanoUsd > reservedNanoUsd) {
      throw new RangeError("Actual spend exceeded the reserved request budget");
    }
    const currentSpend = this.spendByDay.get(dayKey) ?? 0;
    if (currentSpend < reservedNanoUsd) {
      throw new Error("Spend reservation is missing from the daily ledger");
    }
    this.spendByDay.set(dayKey, currentSpend - reservedNanoUsd + actualNanoUsd);
  }

  async releaseDailySpend(
    dayKey: string,
    reservedNanoUsd: number,
  ): Promise<void> {
    await this.settleDailySpend(dayKey, reservedNanoUsd, 0);
  }

  private removeExpiredDays(currentDay: string): void {
    const oldestRetainedDay = new Date(`${currentDay}T00:00:00.000Z`);
    oldestRetainedDay.setUTCDate(oldestRetainedDay.getUTCDate() - 2);
    const cutoff = oldestRetainedDay.toISOString().slice(0, 10);
    for (const dayKey of this.spendByDay.keys()) {
      if (dayKey < cutoff) {
        this.spendByDay.delete(dayKey);
      }
    }
  }
}

const RATE_LIMIT_SCRIPT = `
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local cutoff = now - window
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', cutoff)
local count = redis.call('ZCARD', KEYS[1])
if count >= limit then
  local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
  return {0, tonumber(oldest[2])}
end
redis.call('ZADD', KEYS[1], now, ARGV[4])
redis.call('PEXPIRE', KEYS[1], window)
return {1, count + 1}
`;

const RESERVE_SPEND_SCRIPT = `
local current = tonumber(redis.call('GET', KEYS[1]) or '0')
local amount = tonumber(ARGV[1])
local cap = tonumber(ARGV[2])
if current + amount > cap then
  return 0
end
redis.call('INCRBY', KEYS[1], amount)
redis.call('EXPIRE', KEYS[1], ARGV[3])
return 1
`;

const SETTLE_SPEND_SCRIPT = `
local current = tonumber(redis.call('GET', KEYS[1]) or '0')
local reserved = tonumber(ARGV[1])
local actual = tonumber(ARGV[2])
if current < reserved or actual > reserved then
  return redis.error_reply('Invalid spend reservation settlement')
end
redis.call('INCRBY', KEYS[1], actual - reserved)
redis.call('EXPIRE', KEYS[1], ARGV[3])
return 1
`;

class UpstashIntakeGuardStore implements IntakeGuardStore {
  constructor(
    private readonly url: string,
    private readonly token: string,
  ) {}

  async checkRateLimit(
    ip: string,
    nowMs = Date.now(),
  ): Promise<RateLimitDecision> {
    const key = `tokentrim:intake:rate:${encodeURIComponent(ip || "unknown")}`;
    const result = await this.eval(
      RATE_LIMIT_SCRIPT,
      [key],
      [
        String(nowMs),
        String(RATE_LIMIT_WINDOW_MS),
        String(MAX_REQUESTS_PER_IP_PER_HOUR),
        `${nowMs}:${randomUUID()}`,
      ],
    );
    if (!Array.isArray(result) || result.length < 2) {
      throw new Error("Unexpected Upstash rate-limit response");
    }
    const allowed = Number(result[0]) === 1;
    const firstRequestAt = Number(result[1]);
    return {
      allowed,
      retryAfterSeconds: allowed
        ? 0
        : Math.max(
            1,
            Math.ceil((firstRequestAt + RATE_LIMIT_WINDOW_MS - nowMs) / 1_000),
          ),
    };
  }

  async reserveDailySpend(
    dayKey: string,
    amountNanoUsd: number,
  ): Promise<boolean> {
    assertNanoUsd(amountNanoUsd, "Spend reservation");
    const result = await this.eval(
      RESERVE_SPEND_SCRIPT,
      [`tokentrim:intake:spend:${dayKey}`],
      [
        String(amountNanoUsd),
        String(DAILY_SPEND_CAP_NANO_USD),
        String(DAILY_KEY_TTL_SECONDS),
      ],
    );
    return Number(result) === 1;
  }

  async settleDailySpend(
    dayKey: string,
    reservedNanoUsd: number,
    actualNanoUsd: number,
  ): Promise<void> {
    assertNanoUsd(reservedNanoUsd, "Spend reservation");
    assertNanoUsd(actualNanoUsd, "Actual spend");
    const result = await this.eval(
      SETTLE_SPEND_SCRIPT,
      [`tokentrim:intake:spend:${dayKey}`],
      [
        String(reservedNanoUsd),
        String(actualNanoUsd),
        String(DAILY_KEY_TTL_SECONDS),
      ],
    );
    if (Number(result) !== 1) {
      throw new Error("Upstash could not settle the spend reservation");
    }
  }

  async releaseDailySpend(
    dayKey: string,
    reservedNanoUsd: number,
  ): Promise<void> {
    await this.settleDailySpend(dayKey, reservedNanoUsd, 0);
  }

  private async eval(
    script: string,
    keys: string[],
    args: string[],
  ): Promise<unknown> {
    const response = await fetch(`${this.url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["EVAL", script, String(keys.length), ...keys, ...args],
      ]),
      signal: AbortSignal.timeout(2_000),
    });
    if (!response.ok) {
      throw new Error(`Upstash returned HTTP ${response.status}`);
    }
    const payload: unknown = await response.json();
    if (
      !Array.isArray(payload) ||
      typeof payload[0] !== "object" ||
      payload[0] === null ||
      !("result" in payload[0])
    ) {
      throw new Error("Unexpected Upstash REST response");
    }
    const entry = payload[0] as { result: unknown; error?: string };
    if (entry.error) {
      throw new Error(`Upstash command failed: ${entry.error}`);
    }
    return entry.result;
  }
}

const inMemoryStore = new InMemoryIntakeGuardStore();
let sharedStore: IntakeGuardStore | undefined;

export function getIntakeGuardStore(): IntakeGuardStore {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url && !token) {
    return inMemoryStore;
  }
  if (!url || !token) {
    throw new Error("Both Upstash REST environment variables are required");
  }
  sharedStore ??= new UpstashIntakeGuardStore(url, token);
  return sharedStore;
}
