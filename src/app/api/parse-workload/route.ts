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

type JsonBodyResult =
  { ok: true; value: unknown } | { ok: false; reason: "too-large" | "invalid" };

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

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "AI_PARSER_UNAVAILABLE" },
      { status: 422 },
    );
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
  const generationConfig = {
    temperature: 0,
    maxOutputTokens: MAX_COMPLETION_TOKENS,
    responseMimeType: "application/json",
    responseJsonSchema: WORKLOAD_RESPONSE_JSON_SCHEMA,
    systemInstruction: WORKLOAD_INTAKE_SYSTEM_PROMPT,
  };
  const dayKey = getUtcDayKey();
  const reservationNanoUsd = estimateRequestReservationNanoUsd(
    JSON.stringify({ model: "gemini-2.5-flash", generationConfig, userPrompt }),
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

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 10_000,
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
    try {
      await guardStore.settleDailySpend(
        dayKey,
        reservationNanoUsd,
        reservationNanoUsd,
      );
    } catch {
      return unavailable("Could not settle the daily AI spend reservation.");
    }
    return NextResponse.json(
      { error: "AI_PARSER_UNAVAILABLE" },
      { status: 422 },
    );
  }

  const usage = response.usageMetadata;
  if (
    typeof usage?.promptTokenCount !== "number" ||
    !Number.isSafeInteger(usage.promptTokenCount) ||
    usage.promptTokenCount < 0 ||
    typeof usage.candidatesTokenCount !== "number" ||
    !Number.isSafeInteger(usage.candidatesTokenCount) ||
    usage.candidatesTokenCount < 0 ||
    !Number.isSafeInteger(usage.thoughtsTokenCount ?? 0) ||
    (usage?.thoughtsTokenCount ?? 0) < 0
  ) {
    try {
      await guardStore.settleDailySpend(
        dayKey,
        reservationNanoUsd,
        reservationNanoUsd,
      );
    } catch {
      return unavailable("Could not settle the daily AI spend reservation.");
    }
    return NextResponse.json(
      { error: "AI_PARSER_UNAVAILABLE" },
      { status: 422 },
    );
  }

  const actualSpendNanoUsd = calculateUsageCostNanoUsd(
    usage.promptTokenCount,
    usage.candidatesTokenCount + (usage.thoughtsTokenCount ?? 0),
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

  const content = response.text;
  if (!content) {
    return NextResponse.json(
      { error: "AI_PARSER_UNAVAILABLE" },
      { status: 422 },
    );
  }

  try {
    return NextResponse.json(parseWorkloadCompletion(content));
  } catch {
    return NextResponse.json(
      { error: "AI_PARSER_UNAVAILABLE" },
      { status: 422 },
    );
  }
}
