import { z } from "zod";
import {
  MODEL_CATALOG,
  PROVIDERS,
  TASK_TYPES,
  getModelById,
  type Model,
  type Provider,
  type QualityRequirement,
  type QualityTier,
  type TaskType,
} from "@/lib/models";

const shareSchema = z.number().finite().min(0).max(1);

export const workloadLineSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  provider: z.enum(PROVIDERS),
  modelId: z.string().min(1),
  requestsPerMonth: z.number().finite().nonnegative(),
  avgInputTokens: z.number().finite().nonnegative(),
  avgOutputTokens: z.number().finite().nonnegative(),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(["frontier", "good_enough", "cheapest"]),
  cachedPrefixShare: shareSchema,
  batchShare: shareSchema,
});

export type WorkloadLine = z.infer<typeof workloadLineSchema>;

export interface ModelAlternative {
  modelId: string;
  modelName: string;
  provider: Provider;
  inputPerMillion: number;
  outputPerMillion: number;
  monthlyCost: number;
  qualityTier: QualityTier;
  tradeOff: string;
}

export interface LineBreakdown {
  id: string;
  name: string;
  currentModelId: string;
  targetModelId: string;
  targetModelName: string;
  targetProvider: Provider;
  targetQualityTier: QualityTier;
  currentMonthlySpend: number;
  targetMonthlySpend: number;
  downgradeSavings: number;
  cachingSavings: number;
  batchSavings: number;
  routingSavings: number;
  meterlineSavings: number;
  optimizedMonthlySpend: number;
  alternatives: ModelAlternative[];
}

export interface OptimizationResult {
  lines: LineBreakdown[];
  currentMonthlySpend: number;
  optimizedMonthlySpend: number;
  annualSavings: number;
  leverTotals: {
    modelDowngrade: number;
    promptCaching: number;
    batchPricing: number;
    smartRouting: number;
    meterlineCommittedCapacity: number;
  };
}

const MAX_TIER_BY_REQUIREMENT: Record<QualityRequirement, QualityTier> = {
  frontier: 1,
  good_enough: 2,
  cheapest: 3,
};

// Model 35% of eligible easy traffic as routed and 65% as staying on target.
export const ROUTING_EASY_TRAFFIC_SHARE = 0.35;
export const METERLINE_COMMITTED_DISCOUNT_PCT = 20;

function rawMonthlySpend(model: Model, line: WorkloadLine): number {
  return (
    (line.requestsPerMonth * line.avgInputTokens * model.inputPerMillion) /
      1_000_000 +
    (line.requestsPerMonth * line.avgOutputTokens * model.outputPerMillion) /
      1_000_000
  );
}

function modelMeetsQuality(
  model: Model,
  taskType: TaskType,
  requirement: QualityRequirement,
): boolean {
  return model.qualityTier[taskType] <= MAX_TIER_BY_REQUIREMENT[requirement];
}

function selectCheapestModel(
  line: WorkloadLine,
  predicate: (model: Model) => boolean,
  requireRequestedQuality = true,
): Model {
  const candidates = MODEL_CATALOG.filter(
    (model) =>
      (!requireRequestedQuality ||
        modelMeetsQuality(model, line.taskType, line.qualityRequirement)) &&
      predicate(model),
  );
  const cheapest = candidates.reduce<Model | undefined>(
    (current, candidate) =>
      !current ||
      rawMonthlySpend(candidate, line) < rawMonthlySpend(current, line) ||
      (rawMonthlySpend(candidate, line) === rawMonthlySpend(current, line) &&
        candidate.id.localeCompare(current.id) < 0)
        ? candidate
        : current,
    undefined,
  );
  if (!cheapest) {
    throw new Error(
      `No catalog model satisfies ${line.qualityRequirement} quality for ${line.taskType}`,
    );
  }
  return cheapest;
}

function cachedInputSavings(model: Model, line: WorkloadLine): number {
  if (model.cacheReadPerMillion === null || line.cachedPrefixShare === 0) {
    return 0;
  }
  return (
    (line.requestsPerMonth *
      line.avgInputTokens *
      line.cachedPrefixShare *
      (model.inputPerMillion - model.cacheReadPerMillion)) /
    1_000_000
  );
}

function cacheAdjustedSpendPerRequest(
  model: Model,
  line: WorkloadLine,
): number {
  const effectiveInputRate =
    model.cacheReadPerMillion === null
      ? model.inputPerMillion
      : model.inputPerMillion * (1 - line.cachedPrefixShare) +
        model.cacheReadPerMillion * line.cachedPrefixShare;
  return (
    (line.avgInputTokens * effectiveInputRate +
      line.avgOutputTokens * model.outputPerMillion) /
    1_000_000
  );
}

function alternativesFor(
  line: WorkloadLine,
  target: Model,
): ModelAlternative[] {
  return MODEL_CATALOG.filter(
    (model) =>
      model.id !== target.id &&
      modelMeetsQuality(model, line.taskType, line.qualityRequirement),
  )
    .map((model) => ({
      model,
      monthlyCost: rawMonthlySpend(model, line),
    }))
    .sort(
      (a, b) =>
        a.monthlyCost - b.monthlyCost || a.model.id.localeCompare(b.model.id),
    )
    .slice(0, 3)
    .map(({ model, monthlyCost }) => ({
      modelId: model.id,
      modelName: model.name,
      provider: model.provider,
      inputPerMillion: model.inputPerMillion,
      outputPerMillion: model.outputPerMillion,
      monthlyCost,
      qualityTier: model.qualityTier[line.taskType],
      tradeOff:
        model.qualityTier[line.taskType] < target.qualityTier[line.taskType]
          ? `Stronger task-quality tier than ${target.name}; compare its price and latency.`
          : model.qualityTier[line.taskType] > target.qualityTier[line.taskType]
            ? `Lighter task-quality tier than ${target.name}, while meeting your selected quality floor.`
            : `Same task-quality tier; compare its price, latency, and response style with ${target.name}.`,
    }));
}

function optimizeLine(input: WorkloadLine): LineBreakdown {
  const line = workloadLineSchema.parse(input);
  const currentModel = getModelById(line.modelId);
  if (currentModel.provider !== line.provider) {
    throw new Error(
      `Provider ${line.provider} does not match model ${currentModel.id} (${currentModel.provider})`,
    );
  }

  const target = selectCheapestModel(line, () => true);
  const currentMonthlySpend = rawMonthlySpend(currentModel, line);
  const targetMonthlySpend = rawMonthlySpend(target, line);
  const downgradeSavings = currentMonthlySpend - targetMonthlySpend;

  const cachingSavings = cachedInputSavings(target, line);
  const postCachingSpend = targetMonthlySpend - cachingSavings;

  const targetInputCost =
    (line.requestsPerMonth * line.avgInputTokens * target.inputPerMillion) /
    1_000_000;
  const targetOutputCost =
    (line.requestsPerMonth * line.avgOutputTokens * target.outputPerMillion) /
    1_000_000;
  const nonCachedCost =
    targetInputCost * (1 - line.cachedPrefixShare) + targetOutputCost;
  const batchSavings =
    nonCachedCost * line.batchShare * (target.batchDiscountPct / 100);
  const postBatchSpend = postCachingSpend - batchSavings;

  const canRouteTasks: readonly TaskType[] = ["chat", "rag", "classification"];
  let routingSavings = 0;
  if (
    target.qualityTier[line.taskType] <= 2 &&
    canRouteTasks.includes(line.taskType)
  ) {
    const cheapestTierThree = selectCheapestModel(
      line,
      (model) => model.qualityTier[line.taskType] === 3,
      false,
    );
    const routedRequests =
      line.requestsPerMonth *
      (1 - line.batchShare) *
      ROUTING_EASY_TRAFFIC_SHARE;
    routingSavings =
      routedRequests *
      (cacheAdjustedSpendPerRequest(target, line) -
        cacheAdjustedSpendPerRequest(cheapestTierThree, line));
  }
  const postRoutingSpend = postBatchSpend - routingSavings;
  const meterlineSavings =
    postRoutingSpend * (METERLINE_COMMITTED_DISCOUNT_PCT / 100);
  const optimizedMonthlySpend = postRoutingSpend - meterlineSavings;

  return {
    id: line.id,
    name: line.name,
    currentModelId: currentModel.id,
    targetModelId: target.id,
    targetModelName: target.name,
    targetProvider: target.provider,
    targetQualityTier: target.qualityTier[line.taskType],
    currentMonthlySpend,
    targetMonthlySpend,
    downgradeSavings,
    cachingSavings,
    batchSavings,
    routingSavings,
    meterlineSavings,
    optimizedMonthlySpend,
    alternatives: alternativesFor(line, target),
  };
}

export function optimizeWorkloads(
  workloads: readonly WorkloadLine[],
): OptimizationResult {
  const lines = workloads.map(optimizeLine);
  const sum = (pick: (line: LineBreakdown) => number) =>
    lines.reduce((total, line) => total + pick(line), 0);
  const currentMonthlySpend = sum((line) => line.currentMonthlySpend);
  const optimizedMonthlySpend = sum((line) => line.optimizedMonthlySpend);
  const leverTotals = {
    modelDowngrade: sum((line) => line.downgradeSavings),
    promptCaching: sum((line) => line.cachingSavings),
    batchPricing: sum((line) => line.batchSavings),
    smartRouting: sum((line) => line.routingSavings),
    meterlineCommittedCapacity: sum((line) => line.meterlineSavings),
  };

  return {
    lines,
    currentMonthlySpend,
    optimizedMonthlySpend,
    annualSavings: (currentMonthlySpend - optimizedMonthlySpend) * 12,
    leverTotals,
  };
}
