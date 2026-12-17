import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { optimizationResultSchema } from "@/lib/report-schema";
import { workloadLineSchema } from "@/lib/cost-engine";

const publicWorkloadsSchema = z.array(workloadLineSchema).max(50);

export async function getPublicReport(id: string) {
  const report = await prisma.report.findUnique({
    where: { id },
    select: {
      id: true,
      workloadJson: true,
      resultsJson: true,
      currentMonthlySpend: true,
      optimizedMonthlySpend: true,
      annualSavings: true,
    },
  });
  if (!report) {
    return null;
  }

  const workload = publicWorkloadsSchema.parse(report.workloadJson);
  const results = optimizationResultSchema.parse(report.resultsJson);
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
    id: report.id,
    workload,
    results,
    currentMonthlySpend: report.currentMonthlySpend,
    optimizedMonthlySpend: report.optimizedMonthlySpend,
    annualSavings: report.annualSavings,
  };
}
