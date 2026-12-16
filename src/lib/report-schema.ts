import { z } from "zod";
import { PROVIDERS } from "@/lib/models";
import { workloadLineSchema } from "@/lib/cost-engine";

const qualityTierSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);

const modelAlternativeSchema = z.object({
  modelId: z.string().min(1),
  modelName: z.string().min(1),
  provider: z.enum(PROVIDERS),
  inputPerMillion: z.number().finite().nonnegative(),
  outputPerMillion: z.number().finite().nonnegative(),
  monthlyCost: z.number().finite().nonnegative(),
  qualityTier: qualityTierSchema,
  tradeOff: z.string().max(500),
});

const lineBreakdownSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  currentModelId: z.string().min(1),
  targetModelId: z.string().min(1),
  targetModelName: z.string().min(1).max(160),
  targetProvider: z.enum(PROVIDERS),
  targetQualityTier: qualityTierSchema,
  currentMonthlySpend: z.number().finite().nonnegative(),
  targetMonthlySpend: z.number().finite().nonnegative(),
  downgradeSavings: z.number().finite(),
  cachingSavings: z.number().finite(),
  batchSavings: z.number().finite(),
  routingSavings: z.number().finite(),
  meterlineSavings: z.number().finite(),
  optimizedMonthlySpend: z.number().finite().nonnegative(),
  alternatives: z.array(modelAlternativeSchema).max(3),
});

export const optimizationResultSchema = z.object({
  lines: z.array(lineBreakdownSchema).max(50),
  currentMonthlySpend: z.number().finite().nonnegative(),
  optimizedMonthlySpend: z.number().finite().nonnegative(),
  annualSavings: z.number().finite(),
  leverTotals: z.object({
    modelDowngrade: z.number().finite(),
    promptCaching: z.number().finite(),
    batchPricing: z.number().finite(),
    smartRouting: z.number().finite(),
    meterlineCommittedCapacity: z.number().finite(),
  }),
});

export const createReportSchema = z
  .object({
    email: z.string().trim().email().max(254),
    companyName: z.string().trim().max(160).optional(),
    role: z.string().trim().max(120).optional(),
    spendBand: z.string().trim().max(80).optional(),
    isPriceAlertOnly: z.boolean().optional(),
    workload: z.array(workloadLineSchema).min(1).max(50),
    results: optimizationResultSchema,
  })
  .superRefine((payload, context) => {
    const workloadIds = new Set(payload.workload.map((line) => line.id));
    if (workloadIds.size !== payload.workload.length) {
      context.addIssue({
        code: "custom",
        message: "Workload IDs must be unique.",
        path: ["workload"],
      });
    }

    if (
      payload.results.lines.length !== payload.workload.length ||
      payload.results.lines.some((line) => !workloadIds.has(line.id))
    ) {
      context.addIssue({
        code: "custom",
        message: "Results must correspond to the submitted workload lines.",
        path: ["results"],
      });
    }
  });

export type CreateReportPayload = z.infer<typeof createReportSchema>;
