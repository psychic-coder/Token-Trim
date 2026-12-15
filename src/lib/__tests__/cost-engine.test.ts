import { describe, expect, it } from "vitest";
import {
  METERLINE_COMMITTED_DISCOUNT_PCT,
  ROUTING_EASY_TRAFFIC_SHARE,
  optimizeWorkloads,
  type WorkloadLine,
} from "@/lib/cost-engine";
import { getModelById, MODEL_CATALOG, PROVIDERS } from "@/lib/models";

function workload(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "support-chat",
    name: "Support chat",
    provider: "OpenAI",
    modelId: "gpt-4.1",
    requestsPerMonth: 100_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 500,
    taskType: "chat",
    qualityRequirement: "frontier",
    cachedPrefixShare: 0,
    batchShare: 0,
    ...overrides,
  };
}

describe("optimizeWorkloads", () => {
  it("includes three models for each of the six providers", () => {
    expect(MODEL_CATALOG).toHaveLength(18);
    for (const provider of PROVIDERS) {
      expect(
        MODEL_CATALOG.filter((model) => model.provider === provider),
      ).toHaveLength(3);
    }
  });

  it("calculates baseline monthly spend from current model rates", () => {
    const line = workload();
    const result = optimizeWorkloads([line]);
    const model = getModelById(line.modelId);
    const expected =
      (line.requestsPerMonth * line.avgInputTokens * model.inputPerMillion) /
        1_000_000 +
      (line.requestsPerMonth * line.avgOutputTokens * model.outputPerMillion) /
        1_000_000;

    expect(result.currentMonthlySpend).toBe(expected);
    expect(result.lines[0]?.currentMonthlySpend).toBe(expected);
  });

  it("filters downgrade candidates by task-specific quality requirements", () => {
    const frontier = optimizeWorkloads([
      workload({ qualityRequirement: "frontier" }),
    ]).lines[0];
    const goodEnough = optimizeWorkloads([
      workload({ qualityRequirement: "good_enough" }),
    ]).lines[0];
    const cheapest = optimizeWorkloads([
      workload({ qualityRequirement: "cheapest" }),
    ]).lines[0];

    expect(frontier?.targetQualityTier).toBe(1);
    expect(goodEnough?.targetQualityTier).toBeLessThanOrEqual(2);
    expect(cheapest?.targetQualityTier).toBeLessThanOrEqual(3);

    const classificationFrontier = optimizeWorkloads([
      workload({
        taskType: "classification",
        qualityRequirement: "frontier",
      }),
    ]).lines[0];
    expect(classificationFrontier?.targetModelId).toBe("gpt-4.1-mini");
  });

  it("prices cached prefixes with the downgraded target model's cache rate", () => {
    const line = workload({
      provider: "Anthropic",
      modelId: "claude-opus-4-1",
      taskType: "code",
      requestsPerMonth: 20_000,
      avgInputTokens: 10_000,
      avgOutputTokens: 100,
      qualityRequirement: "frontier",
      cachedPrefixShare: 0.5,
    });
    const result = optimizeWorkloads([line]);
    const breakdown = result.lines[0];
    const target = getModelById(breakdown!.targetModelId);
    const expected =
      (line.requestsPerMonth *
        line.avgInputTokens *
        line.cachedPrefixShare *
        (target.inputPerMillion - target.cacheReadPerMillion!)) /
      1_000_000;
    const oldModelBasedSavings =
      (line.requestsPerMonth *
        line.avgInputTokens *
        line.cachedPrefixShare *
        (getModelById(line.modelId).inputPerMillion -
          getModelById(line.modelId).cacheReadPerMillion!)) /
      1_000_000;

    expect(breakdown?.targetModelId).not.toBe(line.modelId);
    expect(target.cacheReadPerMillion).not.toBeNull();
    expect(breakdown?.cachingSavings).toBe(expected);
    expect(breakdown?.cachingSavings).not.toBe(oldModelBasedSavings);
  });

  it("has no downgrade, cache, batch, or routing savings when the current model is optimal", () => {
    const model = MODEL_CATALOG.find(
      (candidate) =>
        candidate.id === "ministral-3b" && candidate.qualityTier.code === 3,
    )!;
    const result = optimizeWorkloads([
      workload({
        provider: model.provider,
        modelId: model.id,
        taskType: "code",
        qualityRequirement: "cheapest",
      }),
    ]);
    const breakdown = result.lines[0]!;

    expect(breakdown.targetModelId).toBe(model.id);
    expect(breakdown.downgradeSavings).toBe(0);
    expect(breakdown.cachingSavings).toBe(0);
    expect(breakdown.batchSavings).toBe(0);
    expect(breakdown.routingSavings).toBe(0);
    expect(breakdown.meterlineSavings).toBe(
      breakdown.targetMonthlySpend * (METERLINE_COMMITTED_DISCOUNT_PCT / 100),
    );
  });

  it("applies batch discounts and routes only the remaining non-batched traffic", () => {
    const line = workload({
      taskType: "classification",
      qualityRequirement: "good_enough",
      requestsPerMonth: 100_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 100,
      batchShare: 0.4,
    });
    const withBatch = optimizeWorkloads([line]).lines[0]!;
    const withoutBatch = optimizeWorkloads([{ ...line, batchShare: 0 }])
      .lines[0]!;
    const routedShareWithBatch =
      ROUTING_EASY_TRAFFIC_SHARE * (1 - line.batchShare);
    const routedShareWithoutBatch = ROUTING_EASY_TRAFFIC_SHARE;

    expect(withBatch.targetQualityTier).toBe(2);
    expect(withBatch.batchSavings).toBeGreaterThan(0);
    expect(withBatch.routingSavings / withoutBatch.routingSavings).toBeCloseTo(
      routedShareWithBatch / routedShareWithoutBatch,
    );
  });

  it("applies Meterline's 20% discount to the post-optimization subtotal", () => {
    const result = optimizeWorkloads([
      workload({ batchShare: 0.25, cachedPrefixShare: 0.3 }),
    ]);
    const breakdown = result.lines[0]!;
    const subtotalBeforeMeterline =
      breakdown.targetMonthlySpend -
      breakdown.cachingSavings -
      breakdown.batchSavings -
      breakdown.routingSavings;

    expect(breakdown.meterlineSavings).toBeCloseTo(
      subtotalBeforeMeterline * 0.2,
    );
    expect(breakdown.optimizedMonthlySpend).toBeCloseTo(
      subtotalBeforeMeterline * 0.8,
    );
    expect(METERLINE_COMMITTED_DISCOUNT_PCT).toBe(20);
  });

  it("aggregates line savings and annualizes the baseline-to-optimized delta", () => {
    const result = optimizeWorkloads([
      workload(),
      workload({
        id: "another-workload",
        provider: "Google",
        modelId: "gemini-2.5-pro",
        taskType: "summarisation",
        qualityRequirement: "good_enough",
      }),
    ]);

    expect(result.currentMonthlySpend).toBe(
      result.lines.reduce((sum, line) => sum + line.currentMonthlySpend, 0),
    );
    expect(result.optimizedMonthlySpend).toBeCloseTo(
      result.lines.reduce((sum, line) => sum + line.optimizedMonthlySpend, 0),
    );
    expect(result.annualSavings).toBeCloseTo(
      (result.currentMonthlySpend - result.optimizedMonthlySpend) * 12,
    );
    expect(result.leverTotals.modelDowngrade).toBeCloseTo(
      result.lines.reduce((sum, line) => sum + line.downgradeSavings, 0),
    );
  });

  it("rejects invalid share values and provider/model mismatches", () => {
    expect(() =>
      optimizeWorkloads([workload({ cachedPrefixShare: 1.1 })]),
    ).toThrow();
    expect(() => optimizeWorkloads([workload({ provider: "Google" })])).toThrow(
      /does not match model/,
    );
  });
});
