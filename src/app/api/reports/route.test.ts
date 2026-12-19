import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { optimizeWorkloads, type WorkloadLine } from "@/lib/cost-engine";

const { connectToDatabase, create, checkReportRateLimit } = vi.hoisted(() => ({
  connectToDatabase: vi.fn(),
  create: vi.fn(),
  checkReportRateLimit: vi.fn(),
}));

vi.mock("@/lib/mongodb", () => ({ connectToDatabase }));
vi.mock("@/models/Report", () => ({ Report: { create } }));
vi.mock("@/lib/report-rate-limit", () => ({ checkReportRateLimit }));

import { POST } from "@/app/api/reports/route";

const workload: WorkloadLine = {
  id: "route-test",
  name: "Report API test",
  provider: "OpenAI",
  modelId: "gpt-4.1",
  requestsPerMonth: 10_000,
  avgInputTokens: 800,
  avgOutputTokens: 200,
  taskType: "chat",
  qualityRequirement: "good_enough",
  cachedPrefixShare: 0.1,
  batchShare: 0,
};

describe("POST /api/reports", () => {
  beforeEach(() => {
    connectToDatabase.mockReset();
    create.mockReset().mockResolvedValue({ slug: "shortslug1" });
    checkReportRateLimit
      .mockReset()
      .mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("RESEND_FROM_EMAIL", "");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("saves a report and returns HTTP 200 when email is unconfigured", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const results = optimizeWorkloads([workload]);
    const request = new NextRequest("https://tokentrim.example/api/reports", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "private@example.com",
        workload: [workload],
        results,
      }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      id: "shortslug1",
      url: "https://tokentrim.example/r/shortslug1",
      emailSent: false,
    });
    expect(connectToDatabase).toHaveBeenCalledOnce();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "private@example.com",
        workload: [workload],
        currentMonthlySpend: results.currentMonthlySpend,
      }),
    );
    expect(info).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ recipient: "p***@example.com" }),
    );
  });
});
