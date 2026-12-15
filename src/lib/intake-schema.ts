import { z } from "zod";
import {
  MODEL_CATALOG,
  PROVIDERS,
  type QualityRequirement,
} from "@/lib/models";
import { workloadLineSchema } from "@/lib/cost-engine";

export const MAX_DESCRIPTION_LENGTH = 1_500;

export const DESCRIPTION_REQUEST_SCHEMA = z
  .object({
    description: z.string().max(MAX_DESCRIPTION_LENGTH),
  })
  .strict()
  .refine(({ description }) => description.trim().length > 0, {
    path: ["description"],
    message: "Description is required",
  });

export const INFERABLE_WORKLOAD_FIELDS = [
  "name",
  "provider",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "cachedPrefixShare",
  "batchShare",
] as const;

export type InferableWorkloadField = (typeof INFERABLE_WORKLOAD_FIELDS)[number];

const modelIds = MODEL_CATALOG.map((model) => model.id) as [
  string,
  ...string[],
];

export const extractedWorkloadLineSchema = workloadLineSchema
  .extend({
    provider: z.enum(PROVIDERS),
    modelId: z.enum(modelIds),
    cachedPrefixShare: z.number().finite().min(0).max(0.95),
    qualityRequirement: z.enum([
      "frontier",
      "good_enough",
      "cheapest",
    ] satisfies QualityRequirement[]),
    inferredFields: z.array(z.enum(INFERABLE_WORKLOAD_FIELDS)),
  })
  .strict()
  .superRefine((line, context) => {
    const model = MODEL_CATALOG.find(
      (candidate) => candidate.id === line.modelId,
    );
    if (model && model.provider !== line.provider) {
      context.addIssue({
        code: "custom",
        path: ["provider"],
        message: "Provider must match the selected model",
      });
    }
  });

export const workloadExtractionResponseSchema = z
  .object({
    workloads: z.array(extractedWorkloadLineSchema).min(1),
  })
  .strict()
  .superRefine(({ workloads }, context) => {
    const ids = new Set<string>();
    workloads.forEach((workload, index) => {
      if (ids.has(workload.id)) {
        context.addIssue({
          code: "custom",
          path: ["workloads", index, "id"],
          message: "Workload ids must be unique",
        });
      }
      ids.add(workload.id);
    });
  });

export type ExtractedWorkload = z.infer<typeof extractedWorkloadLineSchema>;
export type WorkloadExtractionResponse = z.infer<
  typeof workloadExtractionResponseSchema
>;

export const persistedWorkloadStateSchema = z
  .object({
    version: z.literal(1),
    workloads: z.array(workloadLineSchema),
    aiExtracted: z.boolean(),
    inferredFieldsById: z.record(
      z.string(),
      z.array(z.enum(INFERABLE_WORKLOAD_FIELDS)),
    ),
  })
  .strict()
  .superRefine(({ workloads, inferredFieldsById }, context) => {
    const ids = new Set<string>();
    workloads.forEach((workload, index) => {
      if (ids.has(workload.id)) {
        context.addIssue({
          code: "custom",
          path: ["workloads", index, "id"],
          message: "Workload ids must be unique",
        });
      }
      ids.add(workload.id);

      const model = MODEL_CATALOG.find(
        (candidate) => candidate.id === workload.modelId,
      );
      if (!model || model.provider !== workload.provider) {
        context.addIssue({
          code: "custom",
          path: ["workloads", index, "modelId"],
          message: "Model must exist in the catalog and match its provider",
        });
      }
      if (workload.cachedPrefixShare > 0.95) {
        context.addIssue({
          code: "custom",
          path: ["workloads", index, "cachedPrefixShare"],
          message: "Cached prefix share cannot exceed 0.95",
        });
      }
    });

    for (const id of Object.keys(inferredFieldsById)) {
      if (!ids.has(id)) {
        context.addIssue({
          code: "custom",
          path: ["inferredFieldsById", id],
          message: "Inferred fields must belong to a saved workload",
        });
      }
    }
  });

export function parseWorkloadCompletion(
  content: string,
): WorkloadExtractionResponse {
  const parsedJson: unknown = JSON.parse(content);
  return workloadExtractionResponseSchema.parse(parsedJson);
}
