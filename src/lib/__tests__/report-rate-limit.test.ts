import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkReportRateLimit,
  REPORT_RATE_LIMIT,
} from "@/lib/report-rate-limit";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("report submission rate limit", () => {
  it("allows five submissions per IP per hour and then returns a retry delay", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    const headers = new Headers({ "x-real-ip": "198.51.100.207" });
    const now = Date.now() + 10_000_000_000;

    for (let attempt = 0; attempt < REPORT_RATE_LIMIT; attempt += 1) {
      expect((await checkReportRateLimit(headers, now)).allowed).toBe(true);
    }

    const limited = await checkReportRateLimit(headers, now);
    expect(limited.allowed).toBe(false);
    expect(limited.retryAfterSeconds).toBe(3_600);

    expect((await checkReportRateLimit(headers, now + 3_600_001)).allowed).toBe(
      true,
    );
  });
});
