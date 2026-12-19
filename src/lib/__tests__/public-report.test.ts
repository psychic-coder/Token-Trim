import { beforeEach, describe, expect, it, vi } from "vitest";
import { optimizeWorkloads, type WorkloadLine } from "@/lib/cost-engine";
import { getPublicReport } from "@/lib/public-report";

const { findOne } = vi.hoisted(() => ({ findOne: vi.fn() }));

vi.mock("@/lib/mongodb", () => ({
  connectToDatabase: vi.fn(),
}));

vi.mock("@/models/Report", () => ({
  Report: { findOne },
}));

const workload: WorkloadLine = {
  id: "shared-workload",
  name: "Support assistant",
  provider: "OpenAI",
  modelId: "gpt-4.1",
  requestsPerMonth: 12_000,
  avgInputTokens: 1_000,
  avgOutputTokens: 250,
  taskType: "chat",
  qualityRequirement: "good_enough",
  cachedPrefixShare: 0.2,
  batchShare: 0.1,
};

describe("public report loader", () => {
  beforeEach(() => {
    findOne.mockReset();
  });

  it("selects only public data and never returns lead fields", async () => {
    const results = optimizeWorkloads([workload]);
    const query = {
      select: vi.fn(),
      lean: vi.fn(),
      exec: vi.fn().mockResolvedValue({
        slug: "publicslug1",
        workload: [workload],
        results,
        currentMonthlySpend: results.currentMonthlySpend,
        optimizedMonthlySpend: results.optimizedMonthlySpend,
        annualSavings: results.annualSavings,
        email: "private@example.com",
        companyName: "Private Co",
        role: "CTO",
        spendBand: "10k-50k",
      }),
    };
    query.select.mockReturnValue(query);
    query.lean.mockReturnValue(query);
    findOne.mockReturnValue(query);

    const report = await getPublicReport("publicslug1");

    expect(query.select).toHaveBeenCalledWith(
      "slug workload results currentMonthlySpend optimizedMonthlySpend annualSavings",
    );
    expect(report).toMatchObject({
      id: "publicslug1",
      workload: [workload],
      results,
    });
    expect(report).not.toHaveProperty("email");
    expect(report).not.toHaveProperty("companyName");
    expect(report).not.toHaveProperty("role");
    expect(report).not.toHaveProperty("spendBand");
  });
});
