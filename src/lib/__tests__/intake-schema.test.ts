import { describe, expect, it } from "vitest";
import {
  DESCRIPTION_REQUEST_SCHEMA,
  MAX_DESCRIPTION_LENGTH,
  parseWorkloadCompletion,
} from "@/lib/intake-schema";
import {
  calculateUsageCostNanoUsd,
  DAILY_SPEND_CAP_NANO_USD,
  GEMINI_INPUT_NANO_USD_PER_TOKEN,
  GEMINI_OUTPUT_NANO_USD_PER_TOKEN,
  InMemoryIntakeGuardStore,
  MAX_REQUESTS_PER_IP_PER_HOUR,
} from "@/lib/intake-guard";

const validCompletion = {
  workloads: [
    {
      id: "support-chat",
      name: "Support chat",
      provider: "OpenAI",
      modelId: "gpt-4.1",
      requestsPerMonth: 40_000,
      avgInputTokens: 1_200,
      avgOutputTokens: 350,
      taskType: "chat",
      qualityRequirement: "good_enough",
      cachedPrefixShare: 0.4,
      batchShare: 0.15,
      inferredFields: ["avgInputTokens", "cachedPrefixShare"],
    },
  ],
};

describe("workload intake schema and guards", () => {
  it("tracks Gemini 2.5 Flash usage at the configured reference rates", () => {
    expect(calculateUsageCostNanoUsd(1_000_000, 1_000_000)).toBe(
      1_000_000 *
        (GEMINI_INPUT_NANO_USD_PER_TOKEN + GEMINI_OUTPUT_NANO_USD_PER_TOKEN),
    );
  });

  it("parses a valid structured workload response", () => {
    expect(parseWorkloadCompletion(JSON.stringify(validCompletion))).toEqual(
      validCompletion,
    );
  });

  it("rejects malformed, out-of-range, and mismatched model payloads", () => {
    expect(() =>
      parseWorkloadCompletion(
        JSON.stringify({
          workloads: [
            { ...validCompletion.workloads[0], cachedPrefixShare: 1.1 },
          ],
        }),
      ),
    ).toThrow();
    expect(() =>
      parseWorkloadCompletion(
        JSON.stringify({
          workloads: [{ ...validCompletion.workloads[0], provider: "Google" }],
        }),
      ),
    ).toThrow();
    expect(() => parseWorkloadCompletion("not-json")).toThrow();
  });

  it("enforces description size, hourly IP limits, and the daily spend cap", async () => {
    expect(
      DESCRIPTION_REQUEST_SCHEMA.safeParse({
        description: "x".repeat(MAX_DESCRIPTION_LENGTH + 1),
      }).success,
    ).toBe(false);

    const store = new InMemoryIntakeGuardStore();
    const now = Date.UTC(2026, 11, 15, 12);
    for (
      let request = 0;
      request < MAX_REQUESTS_PER_IP_PER_HOUR;
      request += 1
    ) {
      expect((await store.checkRateLimit("192.0.2.1", now)).allowed).toBe(true);
    }
    const limited = await store.checkRateLimit("192.0.2.1", now);
    expect(limited.allowed).toBe(false);
    expect(limited.retryAfterSeconds).toBe(3_600);

    const dayKey = "2026-12-15";
    expect(
      await store.reserveDailySpend(dayKey, DAILY_SPEND_CAP_NANO_USD),
    ).toBe(true);
    expect(await store.reserveDailySpend(dayKey, 1)).toBe(false);
  });
});
