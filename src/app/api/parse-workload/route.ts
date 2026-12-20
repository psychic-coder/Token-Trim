import { GoogleGenAI } from "@google/genai";
import { NextResponse, type NextRequest } from "next/server";
import {
  DESCRIPTION_REQUEST_SCHEMA,
  MAX_DESCRIPTION_LENGTH,
  parseWorkloadCompletion,
} from "@/lib/intake-schema";
import {
  calculateUsageCostNanoUsd,
  estimateRequestReservationNanoUsd,
  getClientIp,
  getIntakeGuardStore,
  getUtcDayKey,
  MAX_COMPLETION_TOKENS,
} from "@/lib/intake-guard";
import {
  WORKLOAD_RESPONSE_JSON_SCHEMA,
  WORKLOAD_INTAKE_SYSTEM_PROMPT,
} from "@/lib/workload-intake-prompt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const MAX_REQUEST_BODY_BYTES = 16_384;
const GROQ_CHAT_COMPLETIONS_URL =
  "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";
const PROVIDER_TIMEOUT_MS = 10_000;

type JsonBodyResult =
  { ok: true; value: unknown } | { ok: false; reason: "too-large" | "invalid" };

type ProviderResult =
  | {
      ok: true;
      content: string;
      inputTokens: number;
      outputTokens: number;
    }
  | { ok: false };

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function aiUnavailable() {
  return NextResponse.json(
    { error: "AI_PARSER_UNAVAILABLE" },
    { status: 422 },
  );
}

async function callGroq(
  apiKey: string,
  payload: Record<string, unknown>,
): Promise<ProviderResult> {
  let response: Response;
  try {
    response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
  } catch {
    return { ok: false };
  }

  if (!response.ok) {
    return { ok: false };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false };
  }

  if (typeof body !== "object" || body === null) {
    return { ok: false };
  }

  const record = body as {
    choices?: unknown;
    usage?: {
      prompt_tokens?: unknown;
      completion_tokens?: unknown;
    };
  };
  const usage = record.usage;
  if (
    !usage ||
    !isNonNegativeSafeInteger(usage.prompt_tokens) ||
    !isNonNegativeSafeInteger(usage.completion_tokens)
  ) {
    return { ok: false };
  }

  const firstChoice = Array.isArray(record.choices)
    ? (record.choices[0] as { message?: { content?: unknown } } | undefined)
    : undefined;
  const content = firstChoice?.message?.content;
  if (typeof content !== "string") {
    return { ok: false };
  }

  return {
    ok: true,
    content,
    inputTokens: usage.prompt_tokens,
    outputTokens: usage.completion_tokens,
  };
}

async function callGemini(
  apiKey: string,
  userPrompt: string,
  generationConfig: {
    temperature: number;
    maxOutputTokens: number;
    responseMimeType: string;
    responseJsonSchema: typeof WORKLOAD_RESPONSE_JSON_SCHEMA;
    systemInstruction: string;
  },
): Promise<ProviderResult> {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: PROVIDER_TIMEOUT_MS,
      retryOptions: { attempts: 1 },
    },
  });
  let response;
  try {
    response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: userPrompt,
      config: generationConfig,
    });
  } catch {
    return { ok: false };
  }

  const usage = response.usageMetadata;
  const thoughtsTokenCount = usage?.thoughtsTokenCount ?? 0;
  if (
    !isNonNegativeSafeInteger(usage?.promptTokenCount) ||
    !isNonNegativeSafeInteger(usage?.candidatesTokenCount) ||
    !isNonNegativeSafeInteger(thoughtsTokenCount)
  ) {
    return { ok: false };
  }

  return {
    ok: true,
    content: response.text ?? "",
    inputTokens: usage.promptTokenCount,
    outputTokens: usage.candidatesTokenCount + thoughtsTokenCount,
  };
}

async function readJsonBody(request: NextRequest): Promise<JsonBodyResult> {
  const contentLength = Number(request.headers.get("content-length"));
  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_REQUEST_BODY_BYTES
  ) {
    return { ok: false, reason: "too-large" };
  }

  const reader = request.body?.getReader();
  if (!reader) {
    return { ok: false, reason: "invalid" };
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      totalBytes += value.byteLength;
      if (totalBytes > MAX_REQUEST_BODY_BYTES) {
        await reader.cancel();
        return { ok: false, reason: "too-large" };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, reason: "invalid" };
  } finally {
    reader.releaseLock();
  }

  const bodyBytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bodyBytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return {
      ok: true,
      value: JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(bodyBytes),
      ),
    };
  } catch {
    return { ok: false, reason: "invalid" };
  }
}

function badRequest(message: string, error: string) {
  return NextResponse.json({ error, message }, { status: 400 });
}

function unavailable(message: string) {
  return NextResponse.json(
    { error: "INTAKE_GUARD_UNAVAILABLE", message },
    { status: 503 },
  );
}

export async function POST(request: NextRequest) {
  const bodyResult = await readJsonBody(request);
  if (!bodyResult.ok && bodyResult.reason === "too-large") {
    return badRequest(
      "Request body exceeds the allowed size.",
      "REQUEST_TOO_LARGE",
    );
  }
  if (!bodyResult.ok) {
    return badRequest("Request body must be valid JSON.", "INVALID_REQUEST");
  }
  const rawBody = bodyResult.value;

  if (
    typeof rawBody === "object" &&
    rawBody !== null &&
    "description" in rawBody &&
    typeof rawBody.description === "string" &&
    rawBody.description.length > MAX_DESCRIPTION_LENGTH
  ) {
    return badRequest(
      `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.`,
      "DESCRIPTION_TOO_LONG",
    );
  }

  const parsedBody = DESCRIPTION_REQUEST_SCHEMA.safeParse(rawBody);
  if (!parsedBody.success) {
    return badRequest(
      "Provide a non-empty workload description.",
      "INVALID_REQUEST",
    );
  }

  const groqApiKey = process.env.GROQ_API_KEY?.trim() || undefined;
  const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || undefined;
  if (!groqApiKey && !geminiApiKey) {
    return aiUnavailable();
  }

  let guardStore;
  try {
    guardStore = getIntakeGuardStore();
  } catch {
    return unavailable("Intake protection is misconfigured.");
  }

  let rateLimit;
  try {
    rateLimit = await guardStore.checkRateLimit(getClientIp(request.headers));
  } catch {
    return unavailable(
      "Could not verify the request limit. Try again shortly.",
    );
  }
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: "RATE_LIMITED",
        message: `Hourly limit reached. Try again in ${rateLimit.retryAfterSeconds} seconds.`,
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  const userPrompt = `Parse this workload description:\n<workload_description>\n${parsedBody.data.description}\n</workload_description>`;
  const groqPayload = groqApiKey
    ? {
        model: process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL,
        temperature: 0,
        max_tokens: MAX_COMPLETION_TOKENS,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `${WORKLOAD_INTAKE_SYSTEM_PROMPT}\n\nJSON Schema:\n${JSON.stringify(WORKLOAD_RESPONSE_JSON_SCHEMA)}`,
          },
          {
            role: "user",
            content: userPrompt,
          },
        ],
      }
    : undefined;
  const geminiGenerationConfig = {
    temperature: 0,
    maxOutputTokens: MAX_COMPLETION_TOKENS,
    responseMimeType: "application/json",
    responseJsonSchema: WORKLOAD_RESPONSE_JSON_SCHEMA,
    systemInstruction: WORKLOAD_INTAKE_SYSTEM_PROMPT,
  };
  const dayKey = getUtcDayKey();
  const reservationNanoUsd = estimateRequestReservationNanoUsd(
    JSON.stringify(
      groqPayload ?? {
        model: "gemini-2.5-flash",
        generationConfig: geminiGenerationConfig,
        userPrompt,
      },
    ),
  );
  let reserved: boolean;
  try {
    reserved = await guardStore.reserveDailySpend(dayKey, reservationNanoUsd);
  } catch {
    return unavailable("Could not verify the daily AI spend limit.");
  }
  if (!reserved) {
    return NextResponse.json({ error: "DAILY_CAP_REACHED" }, { status: 503 });
  }

  const result = groqApiKey
    ? await callGroq(groqApiKey, groqPayload!)
    : await callGemini(geminiApiKey!, userPrompt, geminiGenerationConfig);

  if (!result.ok) {
    try {
      await guardStore.settleDailySpend(
        dayKey,
        reservationNanoUsd,
        reservationNanoUsd,
      );
    } catch {
      return unavailable("Could not settle the daily AI spend reservation.");
    }
    return aiUnavailable();
  }

  const actualSpendNanoUsd = calculateUsageCostNanoUsd(
    result.inputTokens,
    result.outputTokens,
  );
  try {
    await guardStore.settleDailySpend(
      dayKey,
      reservationNanoUsd,
      actualSpendNanoUsd,
    );
  } catch {
    return unavailable("Could not settle the daily AI spend reservation.");
  }

  if (!result.content) {
    return aiUnavailable();
  }

  try {
    return NextResponse.json(parseWorkloadCompletion(result.content));
  } catch {
    return aiUnavailable();
  }
}
