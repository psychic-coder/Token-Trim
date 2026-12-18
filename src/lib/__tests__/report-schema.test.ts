import { describe, expect, it } from "vitest";
import { optimizeWorkloads, type WorkloadLine } from "@/lib/cost-engine";
import { createReportSchema } from "@/lib/report-schema";

const workload: WorkloadLine = {
  id: "support",
  name: "Support assistant",
  provider: "OpenAI",
  modelId: "gpt-4.1",
  requestsPerMonth: 20_000,
  avgInputTokens: 1_000,
  avgOutputTokens: 200,
  taskType: "chat",
  qualityRequirement: "good_enough",
  cachedPrefixShare: 0.2,
  batchShare: 0.1,
};

describe("createReportSchema", () => {
  it("accepts valid lead details and matching workload results", () => {
    const results = optimizeWorkloads([workload]);
    const parsed = createReportSchema.safeParse({
      email: "engineer@example.com",
      companyName: "Example",
      role: "Engineer",
      spendBand: "1k-10k",
      workload: [workload],
      results,
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects invalid emails and results that do not match the workload", () => {
    const results = optimizeWorkloads([workload]);

    expect(
      createReportSchema.safeParse({
        email: "not-an-email",
        workload: [workload],
        results,
      }).success,
    ).toBe(false);
    expect(
      createReportSchema.safeParse({
        email: "engineer@example.com",
        workload: [workload],
        results: {
          ...results,
          lines: results.lines.map((line) => ({ ...line, id: "different-id" })),
        },
      }).success,
    ).toBe(false);
  });
});
