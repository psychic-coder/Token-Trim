export const PROVIDERS = [
  "OpenAI",
  "Anthropic",
  "Google",
  "Mistral",
  "DeepSeek",
  "Groq",
] as const;

export type Provider = (typeof PROVIDERS)[number];

export const TASK_TYPES = [
  "chat",
  "classification",
  "summarisation",
  "code",
  "rag",
  "agentic",
] as const;

export type TaskType = (typeof TASK_TYPES)[number];
export type QualityTier = 1 | 2 | 3;
export type QualityRequirement = "frontier" | "good_enough" | "cheapest";

export interface Model {
  id: string;
  name: string;
  provider: Provider;
  inputPerMillion: number;
  outputPerMillion: number;
  cacheWritePerMillion: number | null;
  cacheReadPerMillion: number | null;
  batchDiscountPct: number;
  qualityTier: Record<TaskType, QualityTier>;
}

export const MODEL_CATALOG = [
  {
    id: "gpt-4.1",
    name: "GPT-4.1",
    provider: "OpenAI",
    inputPerMillion: 2,
    outputPerMillion: 8,
    cacheWritePerMillion: null,
    cacheReadPerMillion: 0.5,
    batchDiscountPct: 50,
    qualityTier: {
      chat: 1,
      classification: 1,
      summarisation: 1,
      code: 1,
      rag: 1,
      agentic: 1,
    },
  },
  {
    id: "gpt-4.1-mini",
    name: "GPT-4.1 mini",
    provider: "OpenAI",
    inputPerMillion: 0.4,
    outputPerMillion: 1.6,
    cacheWritePerMillion: null,
    cacheReadPerMillion: 0.1,
    batchDiscountPct: 50,
    qualityTier: {
      chat: 2,
      classification: 1,
      summarisation: 2,
      code: 2,
      rag: 2,
      agentic: 2,
    },
  },
  {
    id: "gpt-4.1-nano",
    name: "GPT-4.1 nano",
    provider: "OpenAI",
    inputPerMillion: 0.1,
    outputPerMillion: 0.4,
    cacheWritePerMillion: null,
    cacheReadPerMillion: 0.025,
    batchDiscountPct: 50,
    qualityTier: {
      chat: 3,
      classification: 2,
      summarisation: 3,
      code: 3,
      rag: 3,
      agentic: 3,
    },
  },
  {
    id: "claude-opus-4-1",
    name: "Claude Opus 4.1",
    provider: "Anthropic",
    inputPerMillion: 15,
    outputPerMillion: 75,
    cacheWritePerMillion: 18.75,
    cacheReadPerMillion: 1.5,
    batchDiscountPct: 50,
    qualityTier: {
      chat: 1,
      classification: 1,
      summarisation: 1,
      code: 1,
      rag: 1,
      agentic: 1,
    },
  },
  {
    id: "claude-sonnet-4-5",
    name: "Claude Sonnet 4.5",
    provider: "Anthropic",
    inputPerMillion: 3,
    outputPerMillion: 15,
    cacheWritePerMillion: 3.75,
    cacheReadPerMillion: 0.3,
    batchDiscountPct: 50,
    qualityTier: {
      chat: 1,
      classification: 1,
      summarisation: 1,
      code: 1,
      rag: 1,
      agentic: 1,
    },
  },
  {
    id: "claude-haiku-4-5",
    name: "Claude Haiku 4.5",
    provider: "Anthropic",
    inputPerMillion: 1,
    outputPerMillion: 5,
    cacheWritePerMillion: 1.25,
    cacheReadPerMillion: 0.1,
    batchDiscountPct: 50,
    qualityTier: {
      chat: 2,
      classification: 2,
      summarisation: 2,
      code: 2,
      rag: 2,
      agentic: 2,
    },
  },
  {
    id: "gemini-2.5-pro",
    name: "Gemini 2.5 Pro",
    provider: "Google",
    inputPerMillion: 1.25,
    outputPerMillion: 10,
    cacheWritePerMillion: 1.25,
    cacheReadPerMillion: 0.125,
    batchDiscountPct: 50,
    qualityTier: {
      chat: 1,
      classification: 1,
      summarisation: 1,
      code: 1,
      rag: 1,
      agentic: 1,
    },
  },
  {
    id: "gemini-2.5-flash",
    name: "Gemini 2.5 Flash",
    provider: "Google",
    inputPerMillion: 0.3,
    outputPerMillion: 2.5,
    cacheWritePerMillion: 0.3,
    cacheReadPerMillion: 0.03,
    batchDiscountPct: 50,
    qualityTier: {
      chat: 2,
      classification: 2,
      summarisation: 2,
      code: 2,
      rag: 2,
      agentic: 2,
    },
  },
  {
    id: "gemini-2.5-flash-lite",
    name: "Gemini 2.5 Flash-Lite",
    provider: "Google",
    inputPerMillion: 0.1,
    outputPerMillion: 0.4,
    cacheWritePerMillion: 0.1,
    cacheReadPerMillion: 0.01,
    batchDiscountPct: 50,
    qualityTier: {
      chat: 3,
      classification: 2,
      summarisation: 3,
      code: 3,
      rag: 3,
      agentic: 3,
    },
  },
  {
    id: "mistral-large-2",
    name: "Mistral Large 2",
    provider: "Mistral",
    inputPerMillion: 2,
    outputPerMillion: 6,
    cacheWritePerMillion: null,
    cacheReadPerMillion: null,
    batchDiscountPct: 50,
    qualityTier: {
      chat: 1,
      classification: 1,
      summarisation: 1,
      code: 1,
      rag: 1,
      agentic: 1,
    },
  },
  {
    id: "mistral-small-3-1",
    name: "Mistral Small 3.1",
    provider: "Mistral",
    inputPerMillion: 0.1,
    outputPerMillion: 0.3,
    cacheWritePerMillion: null,
    cacheReadPerMillion: null,
    batchDiscountPct: 50,
    qualityTier: {
      chat: 2,
      classification: 2,
      summarisation: 2,
      code: 2,
      rag: 2,
      agentic: 2,
    },
  },
  {
    id: "ministral-3b",
    name: "Ministral 3B",
    provider: "Mistral",
    inputPerMillion: 0.04,
    outputPerMillion: 0.04,
    cacheWritePerMillion: null,
    cacheReadPerMillion: null,
    batchDiscountPct: 50,
    qualityTier: {
      chat: 3,
      classification: 3,
      summarisation: 3,
      code: 3,
      rag: 3,
      agentic: 3,
    },
  },
  {
    id: "deepseek-r1",
    name: "DeepSeek R1",
    provider: "DeepSeek",
    inputPerMillion: 0.55,
    outputPerMillion: 2.19,
    cacheWritePerMillion: null,
    cacheReadPerMillion: 0.14,
    batchDiscountPct: 0,
    qualityTier: {
      chat: 1,
      classification: 2,
      summarisation: 1,
      code: 1,
      rag: 1,
      agentic: 1,
    },
  },
  {
    id: "deepseek-v3",
    name: "DeepSeek V3",
    provider: "DeepSeek",
    inputPerMillion: 0.27,
    outputPerMillion: 1.1,
    cacheWritePerMillion: null,
    cacheReadPerMillion: 0.07,
    batchDiscountPct: 0,
    qualityTier: {
      chat: 2,
      classification: 2,
      summarisation: 2,
      code: 2,
      rag: 2,
      agentic: 2,
    },
  },
  {
    id: "deepseek-v3-lite",
    name: "DeepSeek V3 Lite",
    provider: "DeepSeek",
    inputPerMillion: 0.14,
    outputPerMillion: 0.28,
    cacheWritePerMillion: null,
    cacheReadPerMillion: 0.035,
    batchDiscountPct: 0,
    qualityTier: {
      chat: 3,
      classification: 3,
      summarisation: 3,
      code: 3,
      rag: 3,
      agentic: 3,
    },
  },
  {
    id: "llama-3.3-70b-versatile",
    name: "Llama 3.3 70B Versatile",
    provider: "Groq",
    inputPerMillion: 0.59,
    outputPerMillion: 0.79,
    cacheWritePerMillion: null,
    cacheReadPerMillion: null,
    batchDiscountPct: 0,
    qualityTier: {
      chat: 2,
      classification: 2,
      summarisation: 2,
      code: 2,
      rag: 2,
      agentic: 2,
    },
  },
  {
    id: "llama-3.1-8b-instant",
    name: "Llama 3.1 8B Instant",
    provider: "Groq",
    inputPerMillion: 0.05,
    outputPerMillion: 0.08,
    cacheWritePerMillion: null,
    cacheReadPerMillion: null,
    batchDiscountPct: 0,
    qualityTier: {
      chat: 3,
      classification: 3,
      summarisation: 3,
      code: 3,
      rag: 3,
      agentic: 3,
    },
  },
  {
    id: "llama-3.2-3b",
    name: "Llama 3.2 3B",
    provider: "Groq",
    inputPerMillion: 0.06,
    outputPerMillion: 0.06,
    cacheWritePerMillion: null,
    cacheReadPerMillion: null,
    batchDiscountPct: 0,
    qualityTier: {
      chat: 3,
      classification: 3,
      summarisation: 3,
      code: 3,
      rag: 3,
      agentic: 3,
    },
  },
] as const satisfies readonly Model[];

export function getModelById(modelId: string): Model {
  const model = MODEL_CATALOG.find((candidate) => candidate.id === modelId);
  if (!model) {
    throw new Error(`Unknown model id: ${modelId}`);
  }
  return model;
}

export function qualityTierLabel(tier: QualityTier): string {
  return {
    1: "Frontier",
    2: "Strong mid-tier",
    3: "Fast / lightweight",
  }[tier];
}
