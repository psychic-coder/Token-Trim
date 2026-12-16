import { Resend } from "resend";
import { NextResponse, type NextRequest } from "next/server";
import { optimizeWorkloads } from "@/lib/cost-engine";
import { prisma } from "@/lib/prisma";
import { checkReportRateLimit } from "@/lib/report-rate-limit";
import { createReportSchema } from "@/lib/report-schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 128 * 1024;

function money(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function redactEmail(email: string): string {
  const [name, domain] = email.split("@");
  return `${name?.slice(0, 1) ?? ""}***@${domain ?? ""}`;
}

function jsonResponseError(error: string, message: string, status: number) {
  return NextResponse.json({ error, message }, { status });
}

async function readJsonBody(
  request: NextRequest,
): Promise<{ ok: true; value: unknown } | { ok: false; tooLarge: boolean }> {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return { ok: false, tooLarge: true };
  }

  const reader = request.body?.getReader();
  if (!reader) {
    return { ok: false, tooLarge: false };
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
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return { ok: false, tooLarge: true };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, tooLarge: false };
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
    return { ok: false, tooLarge: false };
  }
}

export async function POST(request: NextRequest) {
  const bodyResult = await readJsonBody(request);
  if (!bodyResult.ok && bodyResult.tooLarge) {
    return jsonResponseError(
      "REQUEST_TOO_LARGE",
      "Request body exceeds the allowed size.",
      413,
    );
  }
  if (!bodyResult.ok) {
    return jsonResponseError(
      "INVALID_REQUEST",
      "Request body must be valid JSON.",
      400,
    );
  }

  const parsedPayload = createReportSchema.safeParse(bodyResult.value);
  if (!parsedPayload.success) {
    return jsonResponseError(
      "INVALID_REPORT",
      "Provide a valid email address, workload, and matching optimization results.",
      400,
    );
  }

  let rateLimit;
  try {
    rateLimit = await checkReportRateLimit(request.headers);
  } catch {
    return jsonResponseError(
      "RATE_LIMIT_UNAVAILABLE",
      "Could not verify the submission limit. Try again shortly.",
      503,
    );
  }
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: "RATE_LIMITED",
        message: `Hourly report limit reached. Try again in ${rateLimit.retryAfterSeconds} seconds.`,
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  const payload = parsedPayload.data;
  let results;
  try {
    results = optimizeWorkloads(payload.workload);
  } catch {
    return jsonResponseError(
      "INVALID_WORKLOAD",
      "One or more workload model selections are invalid.",
      400,
    );
  }

  const providedTotals = payload.results;
  const totalsMatch =
    Math.abs(providedTotals.currentMonthlySpend - results.currentMonthlySpend) <
      0.01 &&
    Math.abs(
      providedTotals.optimizedMonthlySpend - results.optimizedMonthlySpend,
    ) < 0.01 &&
    Math.abs(providedTotals.annualSavings - results.annualSavings) < 0.01;
  if (!totalsMatch) {
    return jsonResponseError(
      "RESULTS_MISMATCH",
      "Optimization results do not match the submitted workload.",
      400,
    );
  }

  let report;
  try {
    report = await prisma.report.create({
      data: {
        email: payload.email,
        companyName: payload.companyName || null,
        role: payload.role || null,
        spendBand: payload.spendBand || null,
        isPriceAlertOnly: payload.isPriceAlertOnly ?? false,
        workloadJson: JSON.parse(JSON.stringify(payload.workload)),
        resultsJson: JSON.parse(JSON.stringify(results)),
        currentMonthlySpend: results.currentMonthlySpend,
        optimizedMonthlySpend: results.optimizedMonthlySpend,
        annualSavings: results.annualSavings,
      },
      select: { id: true },
    });
  } catch (error) {
    console.error("Could not save TokenTrim report.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return jsonResponseError(
      "REPORT_STORAGE_UNAVAILABLE",
      "We could not save your report. Please try again later.",
      503,
    );
  }

  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin
  ).replace(/\/+$/, "");
  const reportUrl = `${baseUrl}/r/${report.id}`;
  const topRecommendation = [...results.lines].sort(
    (left, right) =>
      right.currentMonthlySpend -
      right.optimizedMonthlySpend -
      (left.currentMonthlySpend - left.optimizedMonthlySpend),
  )[0];
  const apiKey = process.env.RESEND_API_KEY;
  const sender = process.env.RESEND_FROM_EMAIL;
  let emailSent = false;
  let emailMessage: string;

  if (!apiKey) {
    emailMessage = "Report saved. Email delivery is not configured.";
    if (process.env.NODE_ENV === "development") {
      console.info(
        "TokenTrim email delivery skipped (Resend is not configured).",
        {
          recipient: redactEmail(payload.email),
          reportUrl,
          currentMonthlySpend: results.currentMonthlySpend,
          optimizedMonthlySpend: results.optimizedMonthlySpend,
          annualSavings: results.annualSavings,
        },
      );
    }
  } else if (!sender) {
    emailMessage =
      "Report saved. Email delivery needs a verified RESEND_FROM_EMAIL address.";
  } else {
    const resend = new Resend(apiKey);
    const modelSwitch = topRecommendation
      ? `${topRecommendation.currentModelId} → ${topRecommendation.targetModelName}`
      : "No model recommendation available";
    const annualSavingsSummary =
      results.annualSavings < 0
        ? `${money(Math.abs(results.annualSavings))} estimated annual spend increase`
        : `${money(results.annualSavings)} estimated annual savings`;
    const subject = `Your TokenTrim report: ${annualSavingsSummary}`;
    const text = [
      "Your TokenTrim LLM cost estimate is ready.",
      "",
      `Current monthly spend: ${money(results.currentMonthlySpend)}`,
      `Optimized monthly spend: ${money(results.optimizedMonthlySpend)}`,
      `Estimated annual savings: ${money(results.annualSavings)}`,
      `Top model switch: ${modelSwitch}`,
      "",
      `View your shareable report: ${reportUrl}`,
    ].join("\n");
    const html = `
      <div style="background:#f6f8f6;padding:32px;font-family:Arial,sans-serif;color:#17241f">
        <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e3eae4;border-radius:16px;padding:32px">
          <p style="margin:0 0 8px;color:#287c56;font-size:12px;font-weight:700;letter-spacing:2px">TOKENTRIM</p>
          <h1 style="margin:0 0 24px;font-size:24px">Your LLM savings estimate is ready</h1>
          <p style="margin:8px 0">Current monthly spend: <strong>${money(results.currentMonthlySpend)}</strong></p>
          <p style="margin:8px 0">Optimized monthly spend: <strong>${money(results.optimizedMonthlySpend)}</strong></p>
          <p style="margin:8px 0">Estimated annual savings: <strong style="color:#17684d">${money(results.annualSavings)}</strong></p>
          <p style="margin:18px 0 24px">Top model switch: <strong>${escapeHtml(modelSwitch)}</strong></p>
          <a href="${escapeHtml(reportUrl)}" style="display:inline-block;background:#17684d;border-radius:8px;padding:13px 18px;color:#fff;text-decoration:none;font-weight:700">View your shareable report</a>
          <p style="margin:24px 0 0;color:#6b786f;font-size:12px">Estimates are based on the workload and public list prices you provided.</p>
        </div>
      </div>
    `;

    try {
      const { error } = await resend.emails.send({
        from: sender,
        to: payload.email,
        subject,
        text,
        html,
      });
      if (error) {
        throw new Error("Resend rejected the email request");
      }
      emailSent = true;
      emailMessage = "Report saved and emailed successfully.";
    } catch (error) {
      console.error("TokenTrim report email delivery failed.", {
        reportId: report.id,
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
      emailMessage =
        "Report saved, but we could not send the email. You can still open and copy the report link.";
    }
  }

  return NextResponse.json(
    {
      id: report.id,
      url: reportUrl,
      emailSent,
      message: emailMessage,
    },
    { status: 201 },
  );
}
