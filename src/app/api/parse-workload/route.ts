import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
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
  OPENAI_WORKLOAD_RESPONSE_SCHEMA,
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

const openAIResponseSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullable(),
        }),
      }),
    )
    .min(1),
  usage: z.object({
    prompt_tokens: z.number().int().nonnegative(),
    completion_tokens: z.number().int().nonnegative(),
  }),
});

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

  const apiKey = process.env.OPENAI_API_KEY;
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

  const openAIRequest = {
    model: "gpt-4o-mini",
    temperature: 0,
    max_completion_tokens: MAX_COMPLETION_TOKENS,
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "workload_extraction",
        strict: true,
        schema: OPENAI_WORKLOAD_RESPONSE_SCHEMA,
      },
      store: false,
    },
    messages: [
      { role: "system", content: WORKLOAD_INTAKE_SYSTEM_PROMPT },
      {
        role: "user",
        content: `Parse this workload description:\n<workload_description>\n${parsedBody.data.description}\n</workload_description>`,
      },
    ],
  };
  const dayKey = getUtcDayKey();
  const reservationNanoUsd = estimateRequestReservationNanoUsd(
    JSON.stringify(openAIRequest),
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

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  let openAIResponse: Response;
  let openAIResponseText: string;
  try {
    openAIResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(openAIRequest),
      signal: controller.signal,
    });
    openAIResponseText = await openAIResponse.text();
  } catch {
    return NextResponse.json(
      { error: "AI_PARSER_UNAVAILABLE" },
      { status: 422 },
    );
  } finally {
    clearTimeout(timeout);
  }

  if (!openAIResponse.ok) {
    if (openAIResponse.status < 500) {
      try {
        await guardStore.releaseDailySpend(dayKey, reservationNanoUsd);
      } catch {
        return unavailable("Could not update the daily AI spend ledger.");
      }
    }
    return NextResponse.json(
      { error: "AI_PARSER_UNAVAILABLE" },
      { status: 422 },
    );
  }

  let rawCompletion: unknown;
  try {
    rawCompletion = JSON.parse(openAIResponseText);
  } catch {
    return NextResponse.json(
      { error: "AI_PARSER_UNAVAILABLE" },
      { status: 422 },
    );
  }

  const parsedCompletion = openAIResponseSchema.safeParse(rawCompletion);
  if (!parsedCompletion.success) {
    return NextResponse.json(
      { error: "AI_PARSER_UNAVAILABLE" },
      { status: 422 },
    );
  }

  const actualSpendNanoUsd = calculateUsageCostNanoUsd(
    parsedCompletion.data.usage.prompt_tokens,
    parsedCompletion.data.usage.completion_tokens,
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

  const content = parsedCompletion.data.choices[0]?.message.content;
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
