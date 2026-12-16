import { randomUUID } from "node:crypto";
import { getClientIp, type RateLimitDecision } from "@/lib/intake-guard";

export const REPORT_RATE_LIMIT = 5;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1_000;

const requestsByIp = new Map<string, number[]>();
let checks = 0;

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

export async function checkReportRateLimit(
  headers: Headers,
  nowMs = Date.now(),
): Promise<RateLimitDecision> {
  const ip = getClientIp(headers) || "unknown";
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url || token) {
    if (!url || !token) {
      throw new Error("Both Upstash REST environment variables are required");
    }

    const key = `tokentrim:reports:rate:${encodeURIComponent(ip)}`;
    const response = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        [
          "EVAL",
          RATE_LIMIT_SCRIPT,
          "1",
          key,
          String(nowMs),
          String(RATE_LIMIT_WINDOW_MS),
          String(REPORT_RATE_LIMIT),
          `${nowMs}:${randomUUID()}`,
        ],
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
      throw new Error("Unexpected Upstash rate-limit response");
    }
    const result = payload[0].result;
    if (!Array.isArray(result) || result.length < 2) {
      throw new Error("Unexpected Upstash rate-limit decision");
    }
    const allowed = Number(result[0]) === 1;
    const oldestRequestAt = Number(result[1]);
    return {
      allowed,
      retryAfterSeconds: allowed
        ? 0
        : Math.max(
            1,
            Math.ceil((oldestRequestAt + RATE_LIMIT_WINDOW_MS - nowMs) / 1_000),
          ),
    };
  }

  const cutoff = nowMs - RATE_LIMIT_WINDOW_MS;
  const recentRequests = (requestsByIp.get(ip) ?? []).filter(
    (timestamp) => timestamp > cutoff,
  );
  if (recentRequests.length >= REPORT_RATE_LIMIT) {
    requestsByIp.set(ip, recentRequests);
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((recentRequests[0]! + RATE_LIMIT_WINDOW_MS - nowMs) / 1_000),
      ),
    };
  }

  recentRequests.push(nowMs);
  requestsByIp.set(ip, recentRequests);
  checks += 1;
  if (checks % 100 === 0 || requestsByIp.size > 10_000) {
    for (const [trackedIp, timestamps] of requestsByIp) {
      const recent = timestamps.filter((timestamp) => timestamp > cutoff);
      if (recent.length === 0) {
        requestsByIp.delete(trackedIp);
      } else {
        requestsByIp.set(trackedIp, recent);
      }
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}
