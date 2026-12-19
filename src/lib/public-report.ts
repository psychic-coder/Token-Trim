import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import { optimizationResultSchema } from "@/lib/report-schema";
import { workloadLineSchema } from "@/lib/cost-engine";
import { Report } from "@/models/Report";

const publicWorkloadsSchema = z.array(workloadLineSchema).max(50);

export async function getPublicReport(id: string) {
  await connectToDatabase();
  const report = await Report.findOne({ slug: id })
    .select(
      "slug workload results currentMonthlySpend optimizedMonthlySpend annualSavings",
    )
    .lean()
    .exec();
  if (!report) {
    return null;
  }

  const workload = publicWorkloadsSchema.parse(report.workload);
  const results = optimizationResultSchema.parse(report.results);
  if (
    Math.abs(results.currentMonthlySpend - report.currentMonthlySpend) >=
      0.01 ||
    Math.abs(results.optimizedMonthlySpend - report.optimizedMonthlySpend) >=
      0.01 ||
    Math.abs(results.annualSavings - report.annualSavings) >= 0.01
  ) {
    throw new Error("Stored report totals do not match its saved results.");
  }

  return {
    id: report.slug,
    workload,
    results,
    currentMonthlySpend: report.currentMonthlySpend,
    optimizedMonthlySpend: report.optimizedMonthlySpend,
    annualSavings: report.annualSavings,
  };
}
