import { describe, expect, it } from "vitest";
import { Report } from "@/models/Report";

describe("MongoDB report model", () => {
  it("generates a short unique public slug and defaults optional fields", () => {
    const report = new Report({
      workload: [],
      results: {},
      currentMonthlySpend: 0,
      optimizedMonthlySpend: 0,
      annualSavings: 0,
    });

    expect(report.slug).toHaveLength(10);
    expect(Report.schema.path("slug").options.unique).toBe(true);
    expect(report.isPriceAlertOnly).toBe(false);
    expect(report.createdAt).toBeInstanceOf(Date);
  });
});
